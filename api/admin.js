/**
 * Serverless Backend API: Trusted Admin Management & RBAC Handler
 *
 * Uses native Node `crypto` for both:
 * 1. Firebase ID Token RSA-SHA256 verification against Google public x509 keys
 *    (avoiding `firebase-admin` -> `jwks-rsa` -> `jose` ERR_REQUIRE_ESM in Vercel runtime).
 * 2. Service Account OAuth2 JWT token exchange (when `FIREBASE_SERVICE_ACCOUNT_KEY`,
 *    `GOOGLE_APPLICATION_CREDENTIALS`, or `serviceAccountKey.json` is configured),
 *    with authenticated Super Admin ID-token Firestore REST fallback otherwise.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || 'tailoringhome-3cd89';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const IDENTITY_BASE = `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}`;

const VALID_DEPARTMENT_ROLES = [
  'tailoring_admin',
  'fabric_admin',
  'operations_admin',
];

let cachedCerts = null;
let cachedCertsExpiresAt = 0;
let cachedSaToken = null;
let cachedSaTokenExpiresAt = 0;

function getClaimsForRole(role) {
  switch (role) {
    case 'super_admin':
      return { role: 'super_admin', admin: true, tailoring: true, fabric: true, super: true };
    case 'operations_admin':
      return { role: 'operations_admin', admin: true, tailoring: true, fabric: true };
    case 'tailoring_admin':
      return { role: 'tailoring_admin', admin: true, tailoring: true, fabric: false };
    case 'fabric_admin':
      return { role: 'fabric_admin', admin: true, tailoring: false, fabric: true };
    default:
      return null;
  }
}

function base64UrlEncode(input) {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlToBuffer(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(str.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

// =============================================================================
// 1. NATIVE FIREBASE ID TOKEN VERIFICATION
// =============================================================================

async function getFirebasePublicCerts() {
  if (cachedCerts && Date.now() < cachedCertsExpiresAt) {
    return cachedCerts;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase public certificates (${resp.status}).`);
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = await resp.json();
  cachedCertsExpiresAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

export async function verifyFirebaseIdToken(idToken) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) {
    throw { status: 401, message: 'Malformed authentication token.' };
  }

  let header;
  let payload;
  try {
    header = JSON.parse(base64UrlToBuffer(parts[0]).toString('utf8'));
    payload = JSON.parse(base64UrlToBuffer(parts[1]).toString('utf8'));
  } catch {
    throw { status: 401, message: 'Unable to parse authentication token.' };
  }

  if (header?.alg !== 'RS256' || !header?.kid) {
    throw { status: 401, message: 'Unsupported authentication token signature algorithm.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload?.aud !== PROJECT_ID ||
    payload?.iss !== `https://securetoken.google.com/${PROJECT_ID}` ||
    typeof payload?.sub !== 'string' ||
    !payload.sub ||
    typeof payload?.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload?.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    throw { status: 401, message: 'Authentication token expired or belongs to another project.' };
  }

  const certs = await getFirebasePublicCerts();
  let certPem = certs?.[header.kid];
  if (!certPem) {
    cachedCerts = null;
    const fresh = await getFirebasePublicCerts();
    certPem = fresh?.[header.kid];
    if (!certPem) {
      throw { status: 401, message: 'Invalid authentication signing key.' };
    }
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  if (!verifier.verify(certPem, base64UrlToBuffer(parts[2]))) {
    throw { status: 401, message: 'Invalid authentication token signature.' };
  }

  return {
    uid: payload.sub,
    email: (payload.email || '').toLowerCase().trim(),
    email_verified: Boolean(payload.email_verified),
    name: payload.name || '',
    role: payload.role || '',
  };
}

// =============================================================================
// 2. SERVICE ACCOUNT CREDENTIAL RESOLUTION (OPTIONAL FOR PRIVILEGED ADMIN OPS)
// =============================================================================

function loadServiceAccountCredentials() {
  const inlineRaw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (inlineRaw) {
    try {
      const trimmed = inlineRaw.trim();
      const jsonStr = trimmed.startsWith('{')
        ? trimmed
        : Buffer.from(trimmed, 'base64').toString('utf8');
      const parsed = JSON.parse(jsonStr);
      if (parsed?.client_email && parsed?.private_key) return parsed;
    } catch (err) {
      console.warn('[api/admin] Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY:', err.message);
    }
  }

  const candidatePaths = [
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    path.join(process.cwd(), 'serviceAccountKey.json'),
    path.join(process.cwd(), 'serviceAccountKey.local.json'),
  ].filter(Boolean);

  for (const p of candidatePaths) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (parsed?.client_email && parsed?.private_key) return parsed;
      }
    } catch {
      // Ignore unreadable candidate file
    }
  }

  return null;
}

async function getServiceAccountAccessToken() {
  if (cachedSaToken && Date.now() < cachedSaTokenExpiresAt) {
    return cachedSaToken;
  }

  const sa = loadServiceAccountCredentials();
  if (!sa) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const jwtHeader = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const jwtClaim = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      sub: sa.client_email,
      aud: OAUTH_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
      scope: [
        'https://www.googleapis.com/auth/datastore',
        'https://www.googleapis.com/auth/identitytoolkit',
        'https://www.googleapis.com/auth/userinfo.email',
      ].join(' '),
    })
  );

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${jwtHeader}.${jwtClaim}`);
  const signature = base64UrlEncode(signer.sign(sa.private_key));
  const assertion = `${jwtHeader}.${jwtClaim}.${signature}`;

  const tokenResp = await fetch(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${encodeURIComponent(assertion)}`,
  });

  if (!tokenResp.ok) {
    const errText = await tokenResp.text().catch(() => '');
    throw new Error(`Service Account token exchange failed (${tokenResp.status}): ${errText}`);
  }

  const tokenJson = await tokenResp.json();
  cachedSaToken = tokenJson.access_token;
  cachedSaTokenExpiresAt = Date.now() + Math.max(60, Number(tokenJson.expires_in || 3600) - 120) * 1000;
  return cachedSaToken;
}

// =============================================================================
// 3. FIRESTORE REST & IDENTITY TOOLKIT HELPERS
// =============================================================================

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return { fields };
}

function fromFirestoreValue(valObj) {
  if (!valObj || typeof valObj !== 'object') return null;
  if ('nullValue' in valObj) return null;
  if ('booleanValue' in valObj) return valObj.booleanValue;
  if ('integerValue' in valObj) return Number(valObj.integerValue);
  if ('doubleValue' in valObj) return Number(valObj.doubleValue);
  if ('timestampValue' in valObj) return valObj.timestampValue;
  if ('stringValue' in valObj) return valObj.stringValue;
  if ('arrayValue' in valObj) {
    return (valObj.arrayValue?.values || []).map(fromFirestoreValue);
  }
  if ('mapValue' in valObj) {
    const out = {};
    const fields = valObj.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function fromFirestoreDoc(docJson) {
  if (!docJson?.name) return null;
  const id = docJson.name.split('/').pop();
  const data = {};
  const fields = docJson.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    data[k] = fromFirestoreValue(v);
  }
  return { id, ...data };
}

async function firestoreRequest(url, options, authContext) {
  const token = authContext.saToken || authContext.idToken;
  const resp = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options?.headers || {}),
    },
  });

  if (resp.status === 404) {
    return { ok: false, status: 404, data: null };
  }

  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const errMsg = json?.error?.message || `Firestore error (${resp.status})`;
    if (resp.status === 403) {
      const hint = !authContext.saToken
        ? 'Live Firestore security rules denied this request. Deploy updated firestore.rules or add FIREBASE_SERVICE_ACCOUNT_KEY to Vercel environment variables for privileged backend administration.'
        : errMsg;
      throw { status: 403, message: `Missing or insufficient permissions: ${hint}` };
    }
    throw { status: resp.status, message: errMsg };
  }

  return { ok: true, status: resp.status, data: json };
}

async function firestoreGetDoc(collectionName, docId, authContext) {
  const res = await firestoreRequest(
    `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`,
    { method: 'GET' },
    authContext
  );
  return res.ok ? fromFirestoreDoc(res.data) : null;
}

async function firestoreListCollection(collectionName, authContext, pageSize = 100) {
  const res = await firestoreRequest(
    `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}?pageSize=${pageSize}`,
    { method: 'GET' },
    authContext
  );
  return (res.data?.documents || []).map(fromFirestoreDoc).filter(Boolean);
}

async function firestoreSetDoc(collectionName, docId, payload, authContext) {
  const res = await firestoreRequest(
    `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(toFirestoreFields(payload)),
    },
    authContext
  );
  return fromFirestoreDoc(res.data);
}

async function firestoreUpdateDoc(collectionName, docId, fieldsPayload, authContext) {
  const keys = Object.keys(fieldsPayload);
  const maskParams = keys.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const res = await firestoreRequest(
    `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}?${maskParams}`,
    {
      method: 'PATCH',
      body: JSON.stringify(toFirestoreFields(fieldsPayload)),
    },
    authContext
  );
  return fromFirestoreDoc(res.data);
}

async function firestoreDeleteDoc(collectionName, docId, authContext) {
  await firestoreRequest(
    `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`,
    { method: 'DELETE' },
    authContext
  );
}

async function firestoreAddAuditLog(entry, authContext) {
  try {
    const logId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await firestoreSetDoc('admin_audit_logs', logId, entry, authContext);
  } catch (err) {
    console.warn('[api/admin] Non-critical audit log failure:', err?.message || err);
  }
}

async function lookupAuthUserByEmail(email, saToken) {
  if (!saToken || !email) return null;
  try {
    const resp = await fetch(`${IDENTITY_BASE}/accounts:lookup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${saToken}`,
      },
      body: JSON.stringify({ email: [email] }),
    });
    if (!resp.ok) return null;
    const json = await resp.json().catch(() => ({}));
    return json?.users?.[0] || null;
  } catch {
    return null;
  }
}

async function lookupAuthUserByUid(uid, saToken) {
  if (!saToken || !uid) return null;
  try {
    const resp = await fetch(`${IDENTITY_BASE}/accounts:lookup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${saToken}`,
      },
      body: JSON.stringify({ localId: [uid] }),
    });
    if (!resp.ok) return null;
    const json = await resp.json().catch(() => ({}));
    return json?.users?.[0] || null;
  } catch {
    return null;
  }
}

async function setAuthCustomClaims(uid, claims, saToken) {
  if (!saToken || !uid) return false;
  try {
    const resp = await fetch(`${IDENTITY_BASE}/accounts:update`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${saToken}`,
      },
      body: JSON.stringify({
        localId: uid,
        customAttributes: claims ? JSON.stringify(claims) : '{}',
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

// =============================================================================
// 4. AUTHORIZATION GUARDS
// =============================================================================

async function verifySuperAdminCaller(req, authContext) {
  const callerDoc = await firestoreGetDoc('admins', authContext.caller.uid, authContext);
  if (!callerDoc || callerDoc.active !== true || callerDoc.role !== 'super_admin') {
    throw { status: 403, message: 'Forbidden: Super Administrator privileges required.' };
  }
  return callerDoc;
}

// =============================================================================
// 5. MAIN SERVERLESS HANDLER
// =============================================================================

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. No Bearer token provided.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  body = body || {};

  const action = req.query?.action || body.action || '';

  try {
    const idToken = authHeader.slice(7).trim();
    const caller = await verifyFirebaseIdToken(idToken);
    const saToken = await getServiceAccountAccessToken().catch((err) => {
      console.warn('[api/admin] Service Account init warning:', err.message);
      return null;
    });

    const authContext = { idToken, saToken, caller };

    // -------------------------------------------------------------------------
    // Action 1: Claim Invitation (Invited User First Google Login)
    // -------------------------------------------------------------------------
    if (action === 'claim-invitation') {
      if (!caller.email_verified) {
        return res.status(400).json({ error: 'Google account email must be verified.' });
      }
      const normalizedEmail = caller.email;
      const invitation = await firestoreGetDoc('admin_invitations', normalizedEmail, authContext);
      if (!invitation || invitation.status !== 'pending') {
        return res.status(404).json({ error: 'No pending invitation found for this Google account.' });
      }
      if (!VALID_DEPARTMENT_ROLES.includes(invitation.role)) {
        return res.status(400).json({ error: 'Invalid invitation role.' });
      }

      const now = new Date().toISOString();
      const adminPayload = {
        displayName: invitation.displayName || caller.name || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        role: invitation.role,
        active: true,
        createdAt: now,
        updatedAt: now,
        invitedBy: invitation.invitedBy || 'super_admin',
        invitationClaimedAt: now,
        invitationId: normalizedEmail,
      };

      await firestoreSetDoc('admins', caller.uid, adminPayload, authContext);
      await setAuthCustomClaims(caller.uid, getClaimsForRole(invitation.role), saToken);
      await firestoreUpdateDoc(
        'admin_invitations',
        normalizedEmail,
        { status: 'claimed', claimedByUid: caller.uid, claimedAt: now, updatedAt: now },
        authContext
      );

      await firestoreAddAuditLog(
        {
          timestamp: now,
          action: 'ADMIN_INVITATION_CLAIMED',
          actorUid: caller.uid,
          actorEmail: normalizedEmail,
          targetUid: caller.uid,
          targetEmail: normalizedEmail,
          details: { role: invitation.role, invitedBy: invitation.invitedBy || 'super_admin' },
          createdAt: now,
        },
        authContext
      );

      return res.status(200).json({ success: true, adminProfile: adminPayload });
    }

    // -------------------------------------------------------------------------
    // All Administrative Governance Actions Require Verified Active Super Admin
    // -------------------------------------------------------------------------
    await verifySuperAdminCaller(req, authContext);

    switch (action) {
      case 'list': {
        const [admins, rawInvitations] = await Promise.all([
          firestoreListCollection('admins', authContext, 200),
          firestoreListCollection('admin_invitations', authContext, 200),
        ]);

        const invitations = rawInvitations
          .filter((inv) => inv.status === 'pending')
          .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

        admins.sort((a, b) => {
          if (a.role === 'super_admin' && b.role !== 'super_admin') return -1;
          if (a.role !== 'super_admin' && b.role === 'super_admin') return 1;
          return (a.displayName || a.email || '').localeCompare(b.displayName || b.email || '');
        });

        return res.status(200).json({ success: true, admins, invitations });
      }

      case 'audit-logs': {
        const allLogs = await firestoreListCollection('admin_audit_logs', authContext, 200);
        allLogs.sort((a, b) => {
          const tA = new Date(a.createdAt || a.timestamp || 0).getTime();
          const tB = new Date(b.createdAt || b.timestamp || 0).getTime();
          return tB - tA;
        });
        return res.status(200).json({ success: true, logs: allLogs.slice(0, 50) });
      }

      case 'invite': {
        const normalizedEmail = (body.email || '').toLowerCase().trim();
        const displayName = (body.displayName || '').trim() || normalizedEmail.split('@')[0];
        const role = body.role;
        const providedUid = typeof body.uid === 'string' ? body.uid.trim() : '';

        if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
          return res.status(400).json({ error: 'A valid Google account email is required.' });
        }
        if (role === 'super_admin' || !VALID_DEPARTMENT_ROLES.includes(role)) {
          return res.status(400).json({
            error: `Disallowed role "${role}". Only Department Administrators (operations_admin, tailoring_admin, fabric_admin) can be registered.`,
          });
        }

        const existingAdmins = await firestoreListCollection('admins', authContext, 200);
        const duplicate = existingAdmins.find(
          (a) => (a.email || '').toLowerCase().trim() === normalizedEmail
        );
        if (duplicate) {
          return res.status(409).json({
            error: `Administrator ${normalizedEmail} is already registered (UID: ${duplicate.id}). Use account management to adjust their role or status.`,
          });
        }

        // Resolve genuine Firebase UID: from optional Super-Admin-supplied UID or Auth lookup (when Service Account is present)
        let verifiedUid = '';
        if (providedUid) {
          if (!/^[a-zA-Z0-9_-]{20,128}$/.test(providedUid)) {
            return res.status(400).json({
              error: 'Provided Firebase UID format is invalid. Leave blank to send a Google invitation instead.',
            });
          }
          if (saToken) {
            const authUser = await lookupAuthUserByUid(providedUid, saToken);
            if (!authUser) {
              return res.status(404).json({
                error: `Firebase Auth account for UID "${providedUid}" does not exist. Do not invent UIDs; leave UID blank to send a Google invitation.`,
              });
            }
            if ((authUser.email || '').toLowerCase().trim() !== normalizedEmail) {
              return res.status(400).json({
                error: `UID "${providedUid}" belongs to ${authUser.email}, which does not match ${normalizedEmail}.`,
              });
            }
          }
          verifiedUid = providedUid;
        } else if (saToken) {
          const existingAuthUser = await lookupAuthUserByEmail(normalizedEmail, saToken);
          if (existingAuthUser?.localId && existingAuthUser?.emailVerified) {
            verifiedUid = existingAuthUser.localId;
          }
        }

        const now = new Date().toISOString();

        // Mode A: Genuine UID is already verified -> create /admins/{uid} immediately
        if (verifiedUid) {
          const existingByUid = await firestoreGetDoc('admins', verifiedUid, authContext);
          if (existingByUid) {
            return res.status(409).json({
              error: `Administrator record already exists for UID ${verifiedUid}.`,
            });
          }

          const adminPayload = {
            displayName,
            email: normalizedEmail,
            role,
            active: true,
            createdAt: now,
            updatedAt: now,
            createdBy: caller.email,
            verifiedAt: now,
          };

          await firestoreSetDoc('admins', verifiedUid, adminPayload, authContext);
          await setAuthCustomClaims(verifiedUid, getClaimsForRole(role), saToken);

          // Mark any pending invitation as claimed cleanly
          const existingInv = await firestoreGetDoc('admin_invitations', normalizedEmail, authContext);
          if (existingInv && existingInv.status === 'pending') {
            await firestoreUpdateDoc(
              'admin_invitations',
              normalizedEmail,
              { status: 'claimed', claimedByUid: verifiedUid, claimedAt: now, updatedAt: now },
              authContext
            );
          }

          await firestoreAddAuditLog(
            {
              timestamp: now,
              action: 'ADMIN_REGISTERED',
              actorUid: caller.uid,
              actorEmail: caller.email,
              targetUid: verifiedUid,
              targetEmail: normalizedEmail,
              details: { role, displayName, method: providedUid ? 'uid_binding' : 'auth_lookup' },
              createdAt: now,
            },
            authContext
          );

          return res.status(200).json({
            success: true,
            mode: 'registered',
            adminProfile: { id: verifiedUid, ...adminPayload },
          });
        }

        // Mode B: User has not signed in yet -> create pending invitation
        const invitationPayload = {
          email: normalizedEmail,
          displayName,
          role,
          status: 'pending',
          invitedBy: caller.email,
          createdAt: now,
          updatedAt: now,
        };

        await firestoreSetDoc('admin_invitations', normalizedEmail, invitationPayload, authContext);

        await firestoreAddAuditLog(
          {
            timestamp: now,
            action: 'ADMIN_INVITED',
            actorUid: caller.uid,
            actorEmail: caller.email,
            targetUid: 'pending',
            targetEmail: normalizedEmail,
            details: { role, displayName },
            createdAt: now,
          },
          authContext
        );

        return res.status(200).json({
          success: true,
          mode: 'invited',
          invitation: { id: normalizedEmail, ...invitationPayload },
        });
      }

      case 'toggle-status': {
        const targetUid = body.targetUid;
        if (!targetUid) return res.status(400).json({ error: 'targetUid is required.' });
        if (targetUid === caller.uid) {
          return res.status(400).json({
            error: 'Security Policy: You cannot deactivate your own active Super Administrator session.',
          });
        }

        const targetData = await firestoreGetDoc('admins', targetUid, authContext);
        if (!targetData) return res.status(404).json({ error: 'Target administrator not found.' });

        if (targetData.role === 'super_admin' && targetData.active === true) {
          const allAdmins = await firestoreListCollection('admins', authContext, 200);
          const activeSuperCount = allAdmins.filter(
            (a) => a.role === 'super_admin' && a.active === true
          ).length;
          if (activeSuperCount <= 1) {
            return res.status(400).json({
              error: 'Security Policy: Cannot deactivate the last remaining active Super Administrator.',
            });
          }
        }

        const newStatus = !targetData.active;
        const now = new Date().toISOString();
        await firestoreUpdateDoc('admins', targetUid, { active: newStatus, updatedAt: now }, authContext);

        await firestoreAddAuditLog(
          {
            timestamp: now,
            action: newStatus ? 'ADMIN_ACTIVATED' : 'ADMIN_DEACTIVATED',
            actorUid: caller.uid,
            actorEmail: caller.email,
            targetUid,
            targetEmail: targetData.email,
            details: { previousStatus: targetData.active, newStatus },
            createdAt: now,
          },
          authContext
        );

        return res.status(200).json({ success: true, newStatus });
      }

      case 'change-role': {
        const { targetUid, newRole } = body;
        if (!targetUid || !newRole) {
          return res.status(400).json({ error: 'targetUid and newRole are required.' });
        }
        if (targetUid === caller.uid) {
          return res.status(400).json({
            error: 'Security Policy: You cannot modify your own administrative role.',
          });
        }
        if (!VALID_DEPARTMENT_ROLES.includes(newRole)) {
          return res.status(400).json({
            error: `Disallowed role assignment "${newRole}". Only departmental roles may be assigned.`,
          });
        }

        const targetData = await firestoreGetDoc('admins', targetUid, authContext);
        if (!targetData) return res.status(404).json({ error: 'Target administrator not found.' });

        if (targetData.role === 'super_admin') {
          const allAdmins = await firestoreListCollection('admins', authContext, 200);
          const activeSuperCount = allAdmins.filter(
            (a) => a.role === 'super_admin' && a.active === true
          ).length;
          if (activeSuperCount <= 1) {
            return res.status(400).json({
              error: 'Security Policy: Cannot reassign the last remaining active Super Administrator.',
            });
          }
        }

        const now = new Date().toISOString();
        await firestoreUpdateDoc('admins', targetUid, { role: newRole, updatedAt: now }, authContext);
        await setAuthCustomClaims(targetUid, getClaimsForRole(newRole), saToken);

        await firestoreAddAuditLog(
          {
            timestamp: now,
            action: 'ADMIN_ROLE_CHANGED',
            actorUid: caller.uid,
            actorEmail: caller.email,
            targetUid,
            targetEmail: targetData.email,
            details: { previousRole: targetData.role, newRole },
            createdAt: now,
          },
          authContext
        );

        return res.status(200).json({ success: true, newRole });
      }

      case 'delete': {
        const targetUid = body.targetUid;
        if (!targetUid) return res.status(400).json({ error: 'targetUid is required.' });
        if (targetUid === caller.uid) {
          return res.status(400).json({
            error: 'Security Policy: You cannot delete your own Super Administrator record.',
          });
        }

        const targetData = await firestoreGetDoc('admins', targetUid, authContext);
        if (!targetData) return res.status(404).json({ error: 'Target administrator not found.' });

        if (targetData.role === 'super_admin') {
          const allAdmins = await firestoreListCollection('admins', authContext, 200);
          const activeSuperCount = allAdmins.filter(
            (a) => a.role === 'super_admin' && a.active === true
          ).length;
          if (activeSuperCount <= 1) {
            return res.status(400).json({
              error: 'Security Policy: Cannot delete the last remaining active Super Administrator.',
            });
          }
        }

        const now = new Date().toISOString();
        await firestoreDeleteDoc('admins', targetUid, authContext);
        await setAuthCustomClaims(targetUid, null, saToken);

        await firestoreAddAuditLog(
          {
            timestamp: now,
            action: 'ADMIN_DELETED',
            actorUid: caller.uid,
            actorEmail: caller.email,
            targetUid,
            targetEmail: targetData.email,
            details: { deletedRole: targetData.role, displayName: targetData.displayName },
            createdAt: now,
          },
          authContext
        );

        return res.status(200).json({ success: true });
      }

      case 'revoke-invitation': {
        const invitationId = (body.invitationId || '').toLowerCase().trim();
        if (!invitationId) return res.status(400).json({ error: 'invitationId is required.' });

        const invData = await firestoreGetDoc('admin_invitations', invitationId, authContext);
        await firestoreDeleteDoc('admin_invitations', invitationId, authContext);

        const now = new Date().toISOString();
        await firestoreAddAuditLog(
          {
            timestamp: now,
            action: 'INVITATION_REVOKED',
            actorUid: caller.uid,
            actorEmail: caller.email,
            targetUid: 'invitation',
            targetEmail: invData?.email || invitationId,
            details: { revokedRole: invData?.role || 'unknown' },
            createdAt: now,
          },
          authContext
        );

        return res.status(200).json({ success: true });
      }

      default:
        return res.status(400).json({
          error: `Unknown action: "${action}"`,
          validActions: [
            'list',
            'invite',
            'toggle-status',
            'change-role',
            'delete',
            'revoke-invitation',
            'audit-logs',
            'claim-invitation',
          ],
        });
    }
  } catch (error) {
    const status = error?.status || 500;
    const message = error?.message || 'Internal server error occurred.';
    return res.status(status).json({ error: message });
  }
}
