/**
 * Firebase Site Settings Service
 * Tailoring Home & Fabric Home
 *
 * Implements:
 * 1. Persistent Firestore configuration storage for boutique contact details,
 *    operating hours, addresses, WhatsApp links, and companion shop CTAs.
 * 2. Super Administrator exclusive write enforcement (per firestore.rules).
 * 3. Graceful fallback to BRAND_INFO baseline when unconfigured or offline.
 * 4. Real-time subscription helper (onSnapshot) for live public website synchronization.
 * 5. Immutable security audit logging for all configuration changes.
 */

import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';

import { db, isConfigured } from '../../config/firebase.config.js';
import { COLLECTIONS } from './firestore.service.js';
import { ROLES, hasRoleAccess } from '../../constants/roles.js';
import { BRAND_INFO } from '../../constants/navigation.js';
import { recordAuditLog } from './adminManagement.service.js';

// Document ID for boutique and atelier settings
export const SETTINGS_DOC_ID = 'business_info';

/**
 * Baseline default settings derived from BRAND_INFO constants.
 */
export const DEFAULT_SITE_SETTINGS = {
  tailoringShop: {
    name: BRAND_INFO.tailoringShop.name || 'Tailoring Home',
    owner: BRAND_INFO.tailoringShop.owner || 'Mohammed Taalwala',
    specialty: BRAND_INFO.tailoringShop.specialty || 'Custom bespoke stitching, suits, traditional wear & alterations',
    phone: BRAND_INFO.tailoringShop.phone || '+918878645253',
    phoneDisplay: BRAND_INFO.tailoringShop.phoneDisplay || '+91 8878645253',
    whatsapp: BRAND_INFO.tailoringShop.whatsapp || '+918878645253',
    location: BRAND_INFO.tailoringShop.location,
  },
  fabricShop: {
    name: BRAND_INFO.fabricShop.name || 'Fabric Home',
    owner: BRAND_INFO.fabricShop.owner || 'Maryam Taalwala',
    specialty: BRAND_INFO.fabricShop.specialty || 'Pure silks, fine linens, cottons, brocades & designer textiles',
    phone: BRAND_INFO.fabricShop.phone || '+919753978052',
    phoneDisplay: BRAND_INFO.fabricShop.phoneDisplay || '+91 9753978052',
    whatsapp: BRAND_INFO.fabricShop.whatsapp || '+919753978052',
    location: BRAND_INFO.fabricShop.location,
  },
  workingHours: BRAND_INFO.workingHours || 'By direct phone inquiry',
  fullHours: BRAND_INFO.fullHours || 'Both shops operate from Shop No 07, Khatiwala Tank Main Rd, Saifee Nagar, Indore.',
  companionShop: {
    tailoringToFabricCta:
      'Explore our companion boutique Fabric Home for genuine Bohra fabrics, pure silks, and premium school uniform textiles.',
    fabricToTailoringCta:
      'Visit our companion atelier Tailoring Home for master bespoke stitching, traditional Kurta-Saya, and custom fitting.',
  },
  system: {
    maintenanceMode: false,
    allowPublicInquiries: true,
  },
};

/**
 * Validates that the active admin has Super Administrator authority.
 * Settings updates are restricted exclusively to Super Admin to protect brand integrity.
 *
 * @param {string} role
 * @throws {Error} if not super_admin
 */
export const validateSettingsRoleAccess = (role) => {
  if (!role || !hasRoleAccess(role, ROLES.SUPER_ADMIN)) {
    throw new Error('Unauthorized: Only Super Administrators have permission to modify boutique and atelier settings.');
  }
  return true;
};

/**
 * Filters out legacy placeholder values so verified BRAND_INFO details always remain authoritative.
 */
const pickNonPlaceholder = (val, fallback) => {
  const clean = typeof val === 'string' ? val.trim() : '';
  if (!clean) return fallback;
  if (/to be announced|tbd|placeholder|under preparation/i.test(clean)) {
    return fallback;
  }
  return clean;
};

/**
 * Deep merge helper to ensure fallback values are preserved for missing subfields.
 */
const mergeWithDefaults = (stored = {}) => {
  const storedTailoring = stored.tailoringShop || {};
  const storedFabric = stored.fabricShop || {};
  return {
    tailoringShop: {
      ...DEFAULT_SITE_SETTINGS.tailoringShop,
      ...storedTailoring,
      owner: pickNonPlaceholder(storedTailoring.owner, DEFAULT_SITE_SETTINGS.tailoringShop.owner),
      phone: pickNonPlaceholder(storedTailoring.phone, DEFAULT_SITE_SETTINGS.tailoringShop.phone),
      phoneDisplay: pickNonPlaceholder(storedTailoring.phoneDisplay, DEFAULT_SITE_SETTINGS.tailoringShop.phoneDisplay),
      location: pickNonPlaceholder(storedTailoring.location, DEFAULT_SITE_SETTINGS.tailoringShop.location),
    },
    fabricShop: {
      ...DEFAULT_SITE_SETTINGS.fabricShop,
      ...storedFabric,
      owner: pickNonPlaceholder(storedFabric.owner, DEFAULT_SITE_SETTINGS.fabricShop.owner),
      phone: pickNonPlaceholder(storedFabric.phone, DEFAULT_SITE_SETTINGS.fabricShop.phone),
      phoneDisplay: pickNonPlaceholder(storedFabric.phoneDisplay, DEFAULT_SITE_SETTINGS.fabricShop.phoneDisplay),
      location: pickNonPlaceholder(storedFabric.location, DEFAULT_SITE_SETTINGS.fabricShop.location),
    },
    workingHours: pickNonPlaceholder(stored.workingHours, DEFAULT_SITE_SETTINGS.workingHours),
    fullHours: pickNonPlaceholder(stored.fullHours, DEFAULT_SITE_SETTINGS.fullHours),
    companionShop: {
      ...DEFAULT_SITE_SETTINGS.companionShop,
      ...(stored.companionShop || {}),
    },
    system: {
      ...DEFAULT_SITE_SETTINGS.system,
      ...(stored.system || {}),
    },
    updatedAt: stored.updatedAt || null,
    updatedBy: stored.updatedBy || null,
  };
};

/**
 * Fetches current site settings from Firestore.
 * Falls back to DEFAULT_SITE_SETTINGS if document does not exist or Firestore is unconfigured.
 *
 * @returns {Promise<object>} Resolved settings object
 */
export const fetchSiteSettings = async () => {
  if (!isConfigured || !db) {
    console.warn('[Settings] Firebase not configured. Returning default brand baseline.');
    return DEFAULT_SITE_SETTINGS;
  }

  try {
    const docRef = doc(db, COLLECTIONS.SETTINGS, SETTINGS_DOC_ID);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      return DEFAULT_SITE_SETTINGS;
    }

    const data = docSnap.data();
    return mergeWithDefaults(data);
  } catch (error) {
    console.warn('[Settings] Failed to fetch settings from Firestore, returning baseline:', error);
    return DEFAULT_SITE_SETTINGS;
  }
};

/**
 * Updates site settings in Firestore with Super Admin validation.
 *
 * @param {object} params
 * @param {object} params.settingsData - Modified settings payload
 * @param {object} params.user - Current administrator
 * @param {string} params.role - Administrator role (must be super_admin)
 * @returns {Promise<object>} Updated settings
 */
export const updateSiteSettings = async ({ settingsData, user, role }) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot save site settings.');
  }

  // 1. Role clearance
  validateSettingsRoleAccess(role);

  // 2. Data sanitation and normalization
  const cleanTailoring = {
    name: (settingsData?.tailoringShop?.name || DEFAULT_SITE_SETTINGS.tailoringShop.name).trim(),
    owner: (settingsData?.tailoringShop?.owner || DEFAULT_SITE_SETTINGS.tailoringShop.owner).trim(),
    specialty: (settingsData?.tailoringShop?.specialty || DEFAULT_SITE_SETTINGS.tailoringShop.specialty).trim(),
    phone: (settingsData?.tailoringShop?.phone || DEFAULT_SITE_SETTINGS.tailoringShop.phone).trim(),
    phoneDisplay: (settingsData?.tailoringShop?.phoneDisplay || '').trim() || DEFAULT_SITE_SETTINGS.tailoringShop.phoneDisplay,
    whatsapp: (settingsData?.tailoringShop?.whatsapp || '').trim(),
    location: (settingsData?.tailoringShop?.location || '').trim() || DEFAULT_SITE_SETTINGS.tailoringShop.location,
  };

  const cleanFabric = {
    name: (settingsData?.fabricShop?.name || DEFAULT_SITE_SETTINGS.fabricShop.name).trim(),
    owner: (settingsData?.fabricShop?.owner || DEFAULT_SITE_SETTINGS.fabricShop.owner).trim(),
    specialty: (settingsData?.fabricShop?.specialty || DEFAULT_SITE_SETTINGS.fabricShop.specialty).trim(),
    phone: (settingsData?.fabricShop?.phone || DEFAULT_SITE_SETTINGS.fabricShop.phone).trim(),
    phoneDisplay: (settingsData?.fabricShop?.phoneDisplay || '').trim() || DEFAULT_SITE_SETTINGS.fabricShop.phoneDisplay,
    whatsapp: (settingsData?.fabricShop?.whatsapp || '').trim(),
    location: (settingsData?.fabricShop?.location || '').trim() || DEFAULT_SITE_SETTINGS.fabricShop.location,
  };

  const cleanHours = (settingsData?.workingHours || '').trim() || DEFAULT_SITE_SETTINGS.workingHours;
  const cleanFullHours = (settingsData?.fullHours || '').trim() || DEFAULT_SITE_SETTINGS.fullHours;

  const cleanCompanion = {
    tailoringToFabricCta:
      (settingsData?.companionShop?.tailoringToFabricCta || '').trim() ||
      DEFAULT_SITE_SETTINGS.companionShop.tailoringToFabricCta,
    fabricToTailoringCta:
      (settingsData?.companionShop?.fabricToTailoringCta || '').trim() ||
      DEFAULT_SITE_SETTINGS.companionShop.fabricToTailoringCta,
  };

  const cleanSystem = {
    maintenanceMode: Boolean(settingsData?.system?.maintenanceMode),
    allowPublicInquiries:
      settingsData?.system?.allowPublicInquiries !== undefined
        ? Boolean(settingsData.system.allowPublicInquiries)
        : true,
  };

  const payload = {
    tailoringShop: cleanTailoring,
    fabricShop: cleanFabric,
    workingHours: cleanHours,
    fullHours: cleanFullHours,
    companionShop: cleanCompanion,
    system: cleanSystem,
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'super_admin',
  };

  const docRef = doc(db, COLLECTIONS.SETTINGS, SETTINGS_DOC_ID);
  await setDoc(docRef, payload, { merge: true });

  // 3. Record Audit Log
  await recordAuditLog({
    action: 'UPDATE_SITE_SETTINGS',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: SETTINGS_DOC_ID,
    targetEmail: 'site_settings',
    details: {
      tailoringPhone: cleanTailoring.phoneDisplay,
      fabricPhone: cleanFabric.phoneDisplay,
      workingHours: cleanHours,
      maintenanceMode: cleanSystem.maintenanceMode,
    },
  });

  return mergeWithDefaults(payload);
};

/**
 * Subscribes to real-time site settings updates.
 *
 * @param {Function} callback - Invoked whenever settings document changes
 * @returns {Function} Unsubscribe cleanup function
 */
export const subscribeToSiteSettings = (callback) => {
  if (!isConfigured || !db) {
    callback(DEFAULT_SITE_SETTINGS);
    return () => {};
  }

  try {
    const docRef = doc(db, COLLECTIONS.SETTINGS, SETTINGS_DOC_ID);
    return onSnapshot(
      docRef,
      (docSnap) => {
        if (docSnap.exists()) {
          callback(mergeWithDefaults(docSnap.data()));
        } else {
          callback(DEFAULT_SITE_SETTINGS);
        }
      },
      (error) => {
        console.warn('[Settings] Real-time settings subscription error:', error);
        callback(DEFAULT_SITE_SETTINGS);
      }
    );
  } catch (err) {
    console.warn('[Settings] Failed to set up real-time listener:', err);
    callback(DEFAULT_SITE_SETTINGS);
    return () => {};
  }
};

