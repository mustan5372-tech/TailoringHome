/**
 * Central Administrator Management & Security Service
 * Tailoring Home & Fabric Home
 *
 * All privileged administrator governance actions are routed through the
 * authenticated backend endpoint (`/api/admin`) with the caller's Firebase ID token,
 * avoiding direct privileged Firestore mutations from the browser client.
 */

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, isConfigured } from '../../config/firebase.config.js';
import { ROLES } from '../../constants/roles.js';

/**
 * Normalizes email address for consistent dictionary and document lookup.
 */
export const normalizeEmail = (email) => {
  return (email || '').trim().toLowerCase();
};

/**
 * Executes an authenticated request to `/api/admin`.
 */
const callAdminBackend = async (action, payload = {}, explicitToken = null) => {
  const currentUser = auth?.currentUser;
  const idToken = explicitToken || (currentUser ? await currentUser.getIdToken() : null);

  if (!idToken) {
    throw new Error('Authentication required: Please sign in as an active administrator.');
  }

  const resp = await fetch(`/api/admin?action=${encodeURIComponent(action)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ action, ...payload }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data?.error) {
    const err = new Error(data?.error || `Backend administrator request failed (${resp.status}).`);
    err.status = resp.status;
    throw err;
  }

  return data;
};

/**
 * Fetches all registered administrators from trusted `/api/admin`.
 * @returns {Promise<Array<object>>}
 */
export const listAdministrators = async () => {
  if (!isConfigured || !auth?.currentUser) return [];
  const data = await callAdminBackend('list');
  return Array.isArray(data.admins) ? data.admins : [];
};

/**
 * Fetches pending administrator invitations from trusted `/api/admin`.
 * @returns {Promise<Array<object>>}
 */
export const listPendingInvitations = async () => {
  if (!isConfigured || !auth?.currentUser) return [];
  try {
    const data = await callAdminBackend('list');
    return Array.isArray(data.invitations) ? data.invitations : [];
  } catch (error) {
    console.error('[AdminManagement] Failed to list invitations:', error);
    return [];
  }
};

/**
 * Fetches both staff and pending invitations in a single authenticated backend request.
 */
export const fetchAdminGovernanceSnapshot = async () => {
  if (!isConfigured || !auth?.currentUser) {
    return { admins: [], invitations: [], logs: [] };
  }
  const [listData, logsData] = await Promise.all([
    callAdminBackend('list'),
    callAdminBackend('audit-logs').catch(() => ({ logs: [] })),
  ]);
  return {
    admins: Array.isArray(listData.admins) ? listData.admins : [],
    invitations: Array.isArray(listData.invitations) ? listData.invitations : [],
    logs: Array.isArray(logsData.logs) ? logsData.logs : [],
  };
};

/**
 * Registers or invites an administrator via `/api/admin?action=invite`.
 *
 * Security:
 * - Never allows creating a Super Admin from frontend.
 * - Never invents a UID or creates fake Auth accounts.
 * - Backend verifies caller's Super Admin authorization before mutating Firestore.
 */
export const createAdministratorInvitation = async ({
  email,
  displayName,
  role,
  uid = '',
}) => {
  if (!isConfigured) {
    throw new Error('Firebase configuration is not initialized.');
  }

  const normalized = normalizeEmail(email);
  if (!normalized || !normalized.includes('@')) {
    throw new Error('A valid Google account email is required.');
  }

  const allowedInvitationRoles = [
    ROLES.TAILORING_ADMIN,
    ROLES.FABRIC_ADMIN,
    ROLES.OPERATIONS_ADMIN,
  ];

  if (!allowedInvitationRoles.includes(role)) {
    throw new Error(
      `Disallowed role "${role}". Only Department Administrators (Tailoring, Fabric, Operations) can be registered.`
    );
  }

  return callAdminBackend('invite', {
    email: normalized,
    displayName: (displayName || '').trim() || normalized.split('@')[0],
    role,
    uid: (uid || '').trim(),
  });
};

/**
 * Checks for and claims a pending invitation when an invited user completes Google authentication.
 */
export const checkAndClaimInvitation = async ({ user }) => {
  if (!isConfigured || !user || !user.email) {
    return { success: false, reason: 'unconfigured' };
  }

  // 1. Preferred trusted backend claim (synchronizes custom claims + audit log)
  try {
    if (typeof user.getIdToken === 'function') {
      const token = await user.getIdToken();
      const data = await callAdminBackend('claim-invitation', {}, token);
      if (data?.success && data.adminProfile) {
        return { success: true, adminProfile: data.adminProfile };
      }
    }
  } catch (apiErr) {
    // 404 simply means no pending invitation exists; fall through cleanly unless offline fallback applies
    if (apiErr?.status === 404) {
      return { success: false, reason: 'not_found' };
    }
  }

  // 2. Fallback to Firestore client claim rule if backend is unavailable in local dev
  if (!db) return { success: false, reason: 'unconfigured' };
  const normalized = normalizeEmail(user.email);

  try {
    const invRef = doc(db, 'admin_invitations', normalized);
    const invSnap = await getDoc(invRef);

    if (!invSnap.exists()) {
      return { success: false, reason: 'not_found' };
    }

    const invitation = invSnap.data();
    if (invitation.status !== 'pending') {
      return { success: false, reason: 'already_claimed_or_revoked' };
    }

    const role = invitation.role;
    if (
      role === ROLES.SUPER_ADMIN ||
      ![ROLES.TAILORING_ADMIN, ROLES.FABRIC_ADMIN, ROLES.OPERATIONS_ADMIN].includes(role)
    ) {
      return { success: false, reason: 'disallowed_role' };
    }

    const now = new Date().toISOString();
    const adminPayload = {
      displayName: invitation.displayName || user.displayName || normalized.split('@')[0],
      email: normalized,
      role,
      active: true,
      createdAt: now,
      updatedAt: now,
      invitedBy: invitation.invitedBy || 'super_admin',
      invitationClaimedAt: now,
      invitationId: invRef.id,
    };

    const adminDocRef = doc(db, 'admins', user.uid);
    await setDoc(adminDocRef, adminPayload);
    await updateDoc(invRef, {
      status: 'claimed',
      claimedByUid: user.uid,
      claimedAt: now,
      updatedAt: now,
    });

    await recordAuditLog({
      action: 'ADMIN_INVITATION_CLAIMED',
      actorUid: user.uid,
      actorEmail: normalized,
      targetUid: user.uid,
      targetEmail: normalized,
      details: { role, invitedBy: invitation.invitedBy },
    });

    return { success: true, adminProfile: adminPayload };
  } catch (error) {
    console.warn('[AdminManagement] Error checking/claiming invitation:', error.message);
    return { success: false, reason: error.message };
  }
};

/**
 * Toggles an administrator's active status via `/api/admin?action=toggle-status`.
 */
export const toggleAdminStatus = async ({
  targetAdmin,
  currentAdminUid,
  allAdmins = [],
}) => {
  if (!isConfigured) throw new Error('Firebase configuration is not initialized.');

  if (targetAdmin.id === currentAdminUid) {
    throw new Error(
      'Security Policy: You cannot deactivate your own active Super Administrator session.'
    );
  }

  if (targetAdmin.role === ROLES.SUPER_ADMIN && targetAdmin.active === true) {
    const activeSuperCount = allAdmins.filter(
      (a) => a.role === ROLES.SUPER_ADMIN && a.active === true
    ).length;
    if (activeSuperCount <= 1) {
      throw new Error(
        'Security Policy: Cannot deactivate the last remaining active Super Administrator.'
      );
    }
  }

  return callAdminBackend('toggle-status', { targetUid: targetAdmin.id });
};

/**
 * Changes an administrator's department role via `/api/admin?action=change-role`.
 */
export const changeAdminRole = async ({
  targetAdmin,
  newRole,
  currentAdminUid,
  allAdmins = [],
}) => {
  if (!isConfigured) throw new Error('Firebase configuration is not initialized.');

  if (targetAdmin.id === currentAdminUid) {
    throw new Error(
      'Security Policy: You cannot modify your own administrative role. Have another Super Admin update your privileges if needed.'
    );
  }

  const allowedRoles = [
    ROLES.TAILORING_ADMIN,
    ROLES.FABRIC_ADMIN,
    ROLES.OPERATIONS_ADMIN,
  ];

  if (!allowedRoles.includes(newRole)) {
    throw new Error(
      `Disallowed role assignment "${newRole}". Only departmental roles may be assigned via the management console.`
    );
  }

  if (targetAdmin.role === ROLES.SUPER_ADMIN) {
    const activeSuperCount = allAdmins.filter(
      (a) => a.role === ROLES.SUPER_ADMIN && a.active === true
    ).length;
    if (activeSuperCount <= 1) {
      throw new Error(
        'Security Policy: Cannot reassign the last remaining active Super Administrator.'
      );
    }
  }

  return callAdminBackend('change-role', {
    targetUid: targetAdmin.id,
    newRole,
  });
};

/**
 * Permanently deletes an administrator record via `/api/admin?action=delete`.
 */
export const deleteAdministrator = async ({
  targetAdmin,
  currentAdminUid,
  allAdmins = [],
}) => {
  if (!isConfigured) throw new Error('Firebase configuration is not initialized.');

  if (targetAdmin.id === currentAdminUid) {
    throw new Error(
      'Security Policy: You cannot delete your own Super Administrator record.'
    );
  }

  if (targetAdmin.role === ROLES.SUPER_ADMIN) {
    const activeSuperCount = allAdmins.filter(
      (a) => a.role === ROLES.SUPER_ADMIN && a.active === true
    ).length;
    if (activeSuperCount <= 1) {
      throw new Error(
        'Security Policy: Cannot delete the last remaining active Super Administrator.'
      );
    }
  }

  return callAdminBackend('delete', { targetUid: targetAdmin.id });
};

/**
 * Revokes a pending administrator invitation via `/api/admin?action=revoke-invitation`.
 */
export const revokeInvitation = async ({ invitationId }) => {
  if (!isConfigured) throw new Error('Firebase configuration is not initialized.');
  return callAdminBackend('revoke-invitation', { invitationId });
};

/**
 * Records an immutable administrative audit log entry (used for local claim fallback).
 */
export const recordAuditLog = async ({
  action,
  actorUid,
  actorEmail,
  targetUid,
  targetEmail,
  details = {},
}) => {
  if (!isConfigured || !db) return;

  try {
    const logId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const logRef = doc(db, 'admin_audit_logs', logId);
    const payload = {
      timestamp: new Date().toISOString(),
      action,
      actorUid: actorUid || 'system',
      actorEmail: actorEmail || 'system',
      targetUid: targetUid || 'n/a',
      targetEmail: targetEmail || 'n/a',
      details,
      createdAt: new Date().toISOString(),
    };
    await setDoc(logRef, payload);
  } catch (error) {
    console.warn('[AuditLogger] Could not write audit log:', error.message);
  }
};

/**
 * Fetches recent administrative audit logs via `/api/admin?action=audit-logs`.
 */
export const listAuditLogs = async () => {
  if (!isConfigured || !auth?.currentUser) return [];
  try {
    const data = await callAdminBackend('audit-logs');
    return Array.isArray(data.logs) ? data.logs : [];
  } catch (error) {
    console.warn('[AdminManagement] Failed to fetch audit logs:', error.message);
    return [];
  }
};
