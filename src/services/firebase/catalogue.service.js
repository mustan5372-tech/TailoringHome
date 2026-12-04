/**
 * Catalogue Service Layer (Day 17)
 * Firebase-Powered Catalogue Management for Tailoring Home & Fabric Home
 *
 * Implements:
 * 1. Role-enforced CRUD operations for Tailoring and Fabric catalogues.
 * 2. Strict category taxonomy validation (prevents cross-business contamination).
 * 3. Publication state management (published vs. draft isolation).
 * 4. Immutable administrative audit logging for all mutations.
 * 5. Public catalogue querying with zero mock fallbacks on error.
 */

import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db, isConfigured } from '../../config/firebase.config.js';
import { COLLECTIONS, stripUndefinedFields } from './firestore.service.js';
import { recordAuditLog } from './adminManagement.service.js';
import { deleteFile, isImageReferencedElsewhere } from './storage.service.js';
import { ROLES, hasRoleAccess } from '../../constants/roles.js';
import {
  BUSINESS_TYPES,
  VALIDATION_LIMITS,
  getCategoriesForBusiness,
} from '../../constants/catalogue.js';
import { tailoringContent } from '../../data/tailoringContent.js';
import { fabricContent } from '../../data/fabricContent.js';

/**
 * Standard audit log action constants for catalogue management.
 */
export const CATALOGUE_AUDIT_ACTIONS = {
  CREATE_CATALOGUE_ITEM: 'CREATE_CATALOGUE_ITEM',
  UPDATE_CATALOGUE_ITEM: 'UPDATE_CATALOGUE_ITEM',
  PUBLISH_CATALOGUE_ITEM: 'PUBLISH_CATALOGUE_ITEM',
  UNPUBLISH_CATALOGUE_ITEM: 'UNPUBLISH_CATALOGUE_ITEM',
  DELETE_CATALOGUE_ITEM: 'DELETE_CATALOGUE_ITEM',
  UPLOAD_CATALOGUE_IMAGE: 'UPLOAD_CATALOGUE_IMAGE',
  REPLACE_CATALOGUE_IMAGE: 'REPLACE_CATALOGUE_IMAGE',
  REMOVE_CATALOGUE_IMAGE: 'REMOVE_CATALOGUE_IMAGE',
};

/**
 * Resolves the Firestore collection name for a business scope.
 * @param {string} business - 'tailoring' or 'fabric'
 * @returns {string} Collection name (partition-aware)
 */
export const getCatalogueCollectionName = (business) => {
  if (business === BUSINESS_TYPES.FABRIC) {
    return COLLECTIONS.FABRICS;
  }
  return COLLECTIONS.TAILORING;
};

/**
 * Validates whether an administrator has authority over the target business.
 * @param {string} role - Administrator role
 * @param {string} business - 'tailoring' or 'fabric'
 */
export const validateCatalogueRoleAccess = (role, business) => {
  if (!role) {
    throw new Error('Authentication required: Missing administrator role.');
  }

  const requiredRole =
    business === BUSINESS_TYPES.FABRIC
      ? ROLES.FABRIC_ADMIN
      : ROLES.TAILORING_ADMIN;

  const allowed = hasRoleAccess(role, requiredRole);
  if (!allowed) {
    throw new Error(
      `Permission Denied: Your role (${role}) is not authorized to manage ${business} catalogue items.`
    );
  }
  return true;
};

/**
 * Validates catalogue item input payload against category taxonomy and bounds.
 * @param {string} business - 'tailoring' or 'fabric'
 * @param {object} data - Item payload
 */
export const validateCatalogueItemInput = (business, data) => {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid payload: Expected an item data object.');
  }

  const title = (data.title || data.name || '').trim();
  if (title.length < VALIDATION_LIMITS.TITLE_MIN_LENGTH) {
    throw new Error(
      `Title must be at least ${VALIDATION_LIMITS.TITLE_MIN_LENGTH} characters long.`
    );
  }
  if (title.length > VALIDATION_LIMITS.TITLE_MAX_LENGTH) {
    throw new Error(
      `Title must not exceed ${VALIDATION_LIMITS.TITLE_MAX_LENGTH} characters.`
    );
  }

  const description = (data.description || '').trim();
  if (description.length < VALIDATION_LIMITS.DESCRIPTION_MIN_LENGTH) {
    throw new Error(
      `Description must be at least ${VALIDATION_LIMITS.DESCRIPTION_MIN_LENGTH} characters long.`
    );
  }
  if (description.length > VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH) {
    throw new Error(
      `Description must not exceed ${VALIDATION_LIMITS.DESCRIPTION_MAX_LENGTH} characters.`
    );
  }

  // Validate category strictly within business boundaries
  const validCategories = getCategoriesForBusiness(business);
  const matchedCategory = validCategories.find((c) => c.id === data.category);

  if (!matchedCategory) {
    const validIds = validCategories.map((c) => c.id).join(', ');
    throw new Error(
      `Invalid category "${data.category}" for ${business}. Allowed: ${validIds}`
    );
  }

  const normalized = {
    title,
    description,
    category: matchedCategory.id,
    categoryLabel: matchedCategory.label,
    group: matchedCategory.group,
    subcategory: (data.subcategory || '').trim(),
    badge: (data.badge || matchedCategory.defaultBadge || '').trim(),
    badgeVariant: data.badgeVariant || matchedCategory.badgeVariant || 'chocolate',
    details: Array.isArray(data.details)
      ? data.details.map((d) => String(d).trim()).filter(Boolean).slice(0, VALIDATION_LIMITS.MAX_DETAILS_ITEMS)
      : [],
    tags: Array.isArray(data.tags)
      ? data.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, VALIDATION_LIMITS.MAX_TAGS)
      : [],
    image: data.image || null,
    imageStoragePath: data.imageStoragePath || null,
    images: normalizeCatalogueImages(data),
    isRepresentativeImage: Boolean(data.isRepresentativeImage),
    inquirySubject: (data.inquirySubject || title).trim(),
  };

  if (business === BUSINESS_TYPES.FABRIC) {
    normalized.weave = (data.weave || '').trim();
    normalized.origin = (data.origin || '').trim();
    normalized.idealFor = (data.idealFor || '').trim();
  }

  return normalized;
};

/**
 * Builds a deduplicated ordered array of photograph objects for a catalogue document.
 * @param {object} data
 * @returns {Array<{ url: string, storagePath: string|null, fileName: string|null }>}
 */
export const normalizeCatalogueImages = (data = {}) => {
  const result = [];
  const seenUrls = new Set();

  const pushEntry = (entry) => {
    if (!entry) return;
    const url = typeof entry === 'string' ? entry : entry.url || entry.originalUrl || null;
    if (!url || typeof url !== 'string') return;
    if (seenUrls.has(url)) return;
    seenUrls.add(url);
    result.push({
      url,
      storagePath: typeof entry === 'object' ? entry.storagePath || null : null,
      fileName: typeof entry === 'object' ? entry.fileName || null : null,
    });
  };

  if (data.image) {
    pushEntry({
      url: data.image,
      storagePath: data.imageStoragePath || null,
      fileName: data.fileName || null,
    });
  }

  if (Array.isArray(data.images)) {
    data.images.forEach(pushEntry);
  }

  return result;
};

/**
 * Normalizes a raw Firestore catalogue document into standard format.
 * @param {string} id
 * @param {object} data
 * @returns {object}
 */
export const normalizeCatalogueDocument = (id, data) => {
  const published = data.published === true && data.isDraft !== true;
  const images = normalizeCatalogueImages(data);
  const primaryImage = data.image || images[0]?.url || null;
  const primaryStoragePath = data.imageStoragePath || images[0]?.storagePath || null;

  return {
    id,
    ...data,
    published,
    isDraft: !published,
    status: published ? 'published' : 'draft',
    details: Array.isArray(data.details) ? data.details : [],
    tags: Array.isArray(data.tags) ? data.tags : [],
    image: primaryImage,
    imageStoragePath: primaryStoragePath,
    images,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
};

/**
 * Fetches all catalogue items for an administrator (includes both published and drafts).
 *
 * @param {object} params
 * @param {string} params.business - 'tailoring' or 'fabric'
 * @param {string} [params.category] - Optional category filter
 * @param {string} [params.status] - 'all' | 'published' | 'draft'
 * @returns {Promise<Array<object>>}
 */
export const fetchCatalogueItems = async ({ business, category, status = 'all' }) => {
  if (!isConfigured || !db) return [];

  const collectionName = getCatalogueCollectionName(business);
  const colRef = collection(db, collectionName);

  try {
    let q = colRef;
    if (category && category !== 'all') {
      q = query(colRef, where('category', '==', category));
    }

    const snapshot = await getDocs(q);
    const items = [];

    snapshot.forEach((docSnap) => {
      const item = normalizeCatalogueDocument(docSnap.id, docSnap.data());

      if (status === 'published' && !item.published) return;
      if (status === 'draft' && item.published) return;

      items.push(item);
    });

    // Client-side sort by createdAt descending (newest first)
    return items.sort((a, b) => {
      const timeA = a.updatedAt?.seconds || a.createdAt?.seconds || 0;
      const timeB = b.updatedAt?.seconds || b.createdAt?.seconds || 0;
      return timeB - timeA;
    });
  } catch (error) {
    console.error(`[CatalogueService] Failed to fetch items for ${business}:`, error);
    throw error;
  }
};

/**
 * Fetches published items for public customer-facing catalogue pages.
 * Strictly requests published records only (`published == true`).
 *
 * @param {object} params
 * @param {string} params.business - 'tailoring' or 'fabric'
 * @param {string} [params.category] - Optional category filter
 * @returns {Promise<Array<object>>}
 */
export const fetchPublishedCatalogue = async ({ business, category }) => {
  if (!isConfigured || !db) return [];

  const collectionName = getCatalogueCollectionName(business);
  const colRef = collection(db, collectionName);

  try {
    // Query constraints compliant with firestore.rules isPublishedRecord()
    let q = query(colRef, where('published', '==', true));
    if (category && category !== 'all') {
      q = query(colRef, where('published', '==', true), where('category', '==', category));
    }

    const snapshot = await getDocs(q);
    const items = [];

    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      // Double check client-side in case isDraft flag was present
      if (data.isDraft === true) return;
      items.push(normalizeCatalogueDocument(docSnap.id, data));
    });

    return items;
  } catch (error) {
    console.error(`[CatalogueService] Failed to load published catalogue for ${business}:`, error);
    throw error;
  }
};

/**
 * Fetches a single catalogue item by ID.
 * @param {string} business
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export const fetchCatalogueItemById = async (business, id) => {
  if (!isConfigured || !db || !id) return null;

  const collectionName = getCatalogueCollectionName(business);
  const docRef = doc(db, collectionName, id);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) return null;
  return normalizeCatalogueDocument(docSnap.id, docSnap.data());
};

/**
 * Creates a new catalogue item with strict validation and audit logging.
 *
 * @param {object} params
 * @param {string} params.business - 'tailoring' or 'fabric'
 * @param {object} params.itemData - Raw item payload
 * @param {boolean} [params.publish=true] - Initial publication status
 * @param {object} params.user - Current user object
 * @param {string} params.role - Current user role
 * @returns {Promise<object>} Created item record
 */
export const createCatalogueItem = async ({
  business,
  itemData,
  publish = true,
  user,
  role,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot create catalogue item.');
  }

  // 1. Role Authorization
  validateCatalogueRoleAccess(role, business);

  // 2. Input Validation
  const validated = validateCatalogueItemInput(business, itemData);

  // 3. Prepare Payload with Timestamps & Status (omit any undefined fields for Firestore)
  const isPublished = Boolean(publish);
  const payload = stripUndefinedFields({
    ...validated,
    business,
    published: isPublished,
    isDraft: !isPublished,
    status: isPublished ? 'published' : 'draft',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: user?.email || 'admin',
    updatedBy: user?.email || 'admin',
    creatorUid: user?.uid || null,
  });

  const collectionName = getCatalogueCollectionName(business);
  const colRef = collection(db, collectionName);
  const docRef = await addDoc(colRef, payload);

  // 4. Record Audit Log
  await recordAuditLog({
    action: 'CREATE_CATALOGUE_ITEM',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: docRef.id,
    targetEmail: validated.title,
    details: {
      business,
      category: validated.category,
      title: validated.title,
      published: isPublished,
      status: isPublished ? 'published' : 'draft',
    },
  });

  return { id: docRef.id, ...payload };
};

/**
 * Updates an existing catalogue item.
 *
 * @param {object} params
 * @param {string} params.business
 * @param {string} params.id
 * @param {object} params.itemData
 * @param {object} params.user
 * @param {string} params.role
 * @returns {Promise<object>}
 */
export const updateCatalogueItem = async ({
  business,
  id,
  itemData,
  user,
  role,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot update catalogue item.');
  }

  validateCatalogueRoleAccess(role, business);
  const validated = validateCatalogueItemInput(business, itemData);

  const isPublished =
    itemData.published !== undefined ? Boolean(itemData.published) : undefined;

  const updatePayload = {
    ...validated,
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  };

  if (isPublished !== undefined) {
    updatePayload.published = isPublished;
    updatePayload.isDraft = !isPublished;
    updatePayload.status = isPublished ? 'published' : 'draft';
  }

  const collectionName = getCatalogueCollectionName(business);
  const docRef = doc(db, collectionName, id);
  const cleanUpdatePayload = stripUndefinedFields(updatePayload);
  await updateDoc(docRef, cleanUpdatePayload);

  // Record audit log
  await recordAuditLog({
    action: 'UPDATE_CATALOGUE_ITEM',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: id,
    targetEmail: validated.title,
    details: {
      business,
      category: validated.category,
      title: validated.title,
      published: updatePayload.published,
    },
  });

  return { id, ...updatePayload };
};

/**
 * Toggles the publication state of a catalogue item (publish or unpublish).
 *
 * @param {object} params
 * @param {string} params.business
 * @param {string} params.id
 * @param {boolean} params.currentPublished
 * @param {string} params.itemTitle
 * @param {object} params.user
 * @param {string} params.role
 */
export const toggleItemPublishStatus = async ({
  business,
  id,
  currentPublished,
  itemTitle,
  user,
  role,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }

  validateCatalogueRoleAccess(role, business);

  const nextPublished = !currentPublished;
  const updatePayload = {
    published: nextPublished,
    isDraft: !nextPublished,
    status: nextPublished ? 'published' : 'draft',
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  };

  const collectionName = getCatalogueCollectionName(business);
  const docRef = doc(db, collectionName, id);
  const cleanUpdatePayload = stripUndefinedFields(updatePayload);
  await updateDoc(docRef, cleanUpdatePayload);

  await recordAuditLog({
    action: nextPublished ? 'PUBLISH_CATALOGUE_ITEM' : 'UNPUBLISH_CATALOGUE_ITEM',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: id,
    targetEmail: itemTitle || id,
    details: {
      business,
      title: itemTitle,
      published: nextPublished,
      status: nextPublished ? 'published' : 'draft',
    },
  });

  return updatePayload;
};

/**
 * Deletes a catalogue item after explicit confirmation.
 *
 * @param {object} params
 * @param {string} params.business
 * @param {string} params.id
 * @param {string} params.itemTitle
 * @param {object} params.user
 * @param {string} params.role
 */
export const deleteCatalogueItem = async ({
  business,
  id,
  itemTitle,
  user,
  role,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }

  validateCatalogueRoleAccess(role, business);

  const collectionName = getCatalogueCollectionName(business);
  const docRef = doc(db, collectionName, id);

  // Retrieve current document to identify all storage image references before deletion
  const targetsToDelete = new Set();
  try {
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      if (data.imageStoragePath || data.image) {
        targetsToDelete.add(data.imageStoragePath || data.image);
      }
      if (Array.isArray(data.images)) {
        data.images.forEach((img) => {
          const target = typeof img === 'string' ? img : img?.storagePath || img?.url;
          if (target) targetsToDelete.add(target);
        });
      }
    }
  } catch (err) {
    console.warn('[CatalogueService] Could not pre-fetch item before deletion:', err.message);
  }

  // Delete Firestore document
  await deleteDoc(docRef);

  // Synchronize storage cleanup: delete unshared files
  let storageFileCleaned = false;
  for (const targetImageToDelete of targetsToDelete) {
    try {
      const isShared = await isImageReferencedElsewhere(business, targetImageToDelete, id);
      if (!isShared) {
        const deleted = await deleteFile(targetImageToDelete);
        if (deleted) storageFileCleaned = true;
      }
    } catch (storageErr) {
      console.warn('[CatalogueService] Storage cleanup warning during item deletion:', storageErr.message);
    }
  }

  await recordAuditLog({
    action: 'DELETE_CATALOGUE_ITEM',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: id,
    targetEmail: itemTitle || id,
    details: {
      business,
      title: itemTitle,
      storageFileCleaned,
    },
  });

  return { success: true, storageFileCleaned };
};

/**
 * Seeds baseline staged catalogue offerings into Firestore if collection is empty.
 * Preserves existing catalogue records without overwriting or duplicating.
 *
 * @param {object} params
 * @param {string} params.business - 'tailoring' or 'fabric'
 * @param {object} params.user
 * @param {string} params.role
 * @returns {Promise<{ seededCount: number, message: string }>}
 */
export const seedBaselineCatalogue = async ({ business, user, role }) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot seed baseline catalogue.');
  }

  validateCatalogueRoleAccess(role, business);

  // Check if collection already has documents to prevent duplicate seeding
  const existing = await fetchCatalogueItems({ business, status: 'all' });
  if (existing.length > 0) {
    return {
      seededCount: 0,
      message: `Collection already contains ${existing.length} records. Baseline seeding skipped to prevent duplicates.`,
    };
  }

  const itemsToSeed = [];

  if (business === BUSINESS_TYPES.TAILORING) {
    const {
      bohraMenswear,
      bohraWomenswear,
      schoolUniforms,
      mensWear,
      womensWear,
      childrenAndAlterations,
    } = tailoringContent;

    const sections = [
      { categoryId: 'bohra_menswear', items: bohraMenswear.items, sub: "Bohra Men's Wear" },
      { categoryId: 'bohra_womenswear', items: bohraWomenswear.items, sub: "Bohra Women's Wear" },
      { categoryId: 'school_uniforms', items: schoolUniforms.institutions, sub: 'School Uniforms' },
      { categoryId: 'mens_wear', items: mensWear.items, sub: "Men's Formal" },
      { categoryId: 'womens_wear', items: womensWear.items, sub: "Women's Couture" },
      { categoryId: 'children_alterations', items: childrenAndAlterations.items, sub: 'Youth & Alterations' },
    ];

    sections.forEach(({ categoryId, items, sub }) => {
      if (Array.isArray(items)) {
        items.forEach((item) => {
          itemsToSeed.push({
            title: item.title,
            description: item.description,
            category: categoryId,
            subcategory: sub,
            badge: item.badge || 'Bespoke Offering',
            badgeVariant: item.badgeVariant || 'chocolate',
            details: Array.isArray(item.details) ? item.details : [],
            tags: Array.isArray(item.tags) ? item.tags : [],
            image: item.image || null,
            isRepresentativeImage: Boolean(item.isRepresentativeImage),
            inquirySubject: item.inquirySubject || item.title,
            published: true,
          });
        });
      }
    });
  } else {
    const { bohraFabrics, schoolUniformFabrics, generalFabrics } = fabricContent;

    if (Array.isArray(bohraFabrics?.items)) {
      bohraFabrics.items.forEach((item) => {
        itemsToSeed.push({
          title: item.title,
          description: item.description,
          category: 'bohra_fabrics',
          subcategory: 'Bohra Speciality',
          badge: item.badge || 'Featured Speciality',
          badgeVariant: item.badgeVariant || 'gold',
          weave: item.weave || '',
          origin: item.origin || '',
          idealFor: item.idealFor || '',
          details: Array.isArray(item.details) ? item.details : [],
          tags: Array.isArray(item.tags) ? item.tags : [],
          image: item.image || null,
          isRepresentativeImage: Boolean(item.isRepresentativeImage),
          inquirySubject: item.inquirySubject || item.title,
          published: true,
        });
      });
    }

    if (Array.isArray(schoolUniformFabrics?.institutions)) {
      schoolUniformFabrics.institutions.forEach((item) => {
        itemsToSeed.push({
          title: item.title,
          description: item.description,
          category: 'school_uniform_fabrics',
          subcategory: item.schoolName || 'Uniforms',
          badge: item.badge || 'Official Dress Code',
          badgeVariant: item.badgeVariant || 'maroon',
          weave: item.weave || '',
          origin: item.origin || '',
          idealFor: item.idealFor || '',
          details: Array.isArray(item.details) ? item.details : [],
          tags: Array.isArray(item.tags) ? item.tags : [],
          image: item.image || null,
          isRepresentativeImage: Boolean(item.isRepresentativeImage),
          inquirySubject: item.inquirySubject || item.title,
          published: true,
        });
      });
    }

    if (Array.isArray(generalFabrics?.items)) {
      generalFabrics.items.forEach((item) => {
        itemsToSeed.push({
          title: item.title,
          description: item.description,
          category: item.group || 'cottons',
          subcategory: item.weave || 'Curated Textile',
          badge: item.badge || 'Boutique Collection',
          badgeVariant: item.badgeVariant || 'chocolate',
          weave: item.weave || '',
          origin: item.origin || '',
          idealFor: item.idealFor || '',
          details: Array.isArray(item.details) ? item.details : [],
          tags: Array.isArray(item.tags) ? item.tags : [],
          image: item.image || null,
          isRepresentativeImage: Boolean(item.isRepresentativeImage),
          inquirySubject: item.inquirySubject || item.title,
          published: true,
        });
      });
    }
  }

  // Create documents in Firestore sequentially
  let seededCount = 0;
  for (const item of itemsToSeed) {
    try {
      await createCatalogueItem({
        business,
        itemData: item,
        publish: true,
        user,
        role,
      });
      seededCount += 1;
    } catch (err) {
      console.warn(`[CatalogueService] Seed warning for "${item.title}":`, err.message);
    }
  }

  return {
    seededCount,
    message: `Successfully seeded ${seededCount} baseline ${business} catalogue items into Firestore.`,
  };
};
