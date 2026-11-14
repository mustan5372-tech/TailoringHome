/**
 * Firebase Gallery Service
 * Tailoring Home & Fabric Home
 *
 * Implements:
 * 1. Persistent CRUD operations for Showcase Gallery in Firestore (COLLECTIONS.GALLERY).
 * 2. Dedicated Firebase Storage integration for gallery photography with progress tracking.
 * 3. Atomic replace and remove operations with Storage cleanup.
 * 4. Strict 4-role permissions:
 *    - Super Admin & Operations Admin can manage both Tailoring and Fabric gallery items.
 *    - Tailoring Admin is strictly confined to Tailoring gallery items.
 *    - Fabric Admin is strictly confined to Fabric gallery items.
 * 5. Public vs. Draft visibility (published items queryable publicly, drafts private).
 * 6. Immutable security audit logging for all gallery modifications.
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
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
} from 'firebase/storage';

import { db, storage, isConfigured } from '../../config/firebase.config.js';
import { env } from '../../config/env.config.js';
import { COLLECTIONS } from './firestore.service.js';
import { ROLES, hasRoleAccess, PERMISSIONS, hasPermission } from '../../constants/roles.js';
import {
  validateImageFile,
  extractStoragePathFromUrl,
  deleteFile,
  getStorageBusinessFolder,
} from './storage.service.js';
import { recordAuditLog } from './adminManagement.service.js';
import { galleryContent } from '../../data/galleryContent.js';

// =============================================================================
// 1. ROLE PERMISSION VALIDATOR
// =============================================================================

/**
 * Validates whether the active admin has permission to manage the given gallery category.
 *
 * @param {string} role - Admin's active role
 * @param {string} category - 'tailoring' or 'fabric'
 * @throws {Error} if unauthorized
 */
export const validateGalleryRoleAccess = (role, category) => {
  if (!role) {
    throw new Error('Authentication required: Admin role is undefined.');
  }

  // Super Admin has universal atelier clearance
  if (role === ROLES.SUPER_ADMIN) return true;

  // Operations Admin manages both businesses
  if (role === ROLES.OPERATIONS_ADMIN) return true;

  const normalizedCategory = (category || '').toLowerCase();

  if (normalizedCategory === 'tailoring') {
    if (hasRoleAccess(role, ROLES.TAILORING_ADMIN)) {
      return true;
    }
    throw new Error('Unauthorized: Fabric Administrator cannot manage Tailoring Home gallery.');
  }

  if (normalizedCategory === 'fabric' || normalizedCategory === 'fabrics') {
    if (hasRoleAccess(role, ROLES.FABRIC_ADMIN)) {
      return true;
    }
    throw new Error('Unauthorized: Tailoring Administrator cannot manage Fabric Home gallery.');
  }

  // If category is 'all' or undefined, user must have access to both
  if (hasPermission(role, PERMISSIONS.MANAGE_BOTH_GALLERIES)) {
    return true;
  }

  throw new Error(`Unauthorized: Insufficient permissions for category "${category}".`);
};

// =============================================================================
// 2. STORAGE SYNCHRONIZATION HELPERS
// =============================================================================

/**
 * Checks if a storage path or URL is referenced by another gallery item.
 * Prevents accidental deletion of assets shared across records.
 */
export const isGalleryImageReferencedElsewhere = async (pathOrUrl, excludeDocId = null) => {
  if (!pathOrUrl || !db || !isConfigured) return false;

  try {
    const colRef = collection(db, COLLECTIONS.GALLERY);

    // Check 1: imageStoragePath
    const qStorage = query(colRef, where('imageStoragePath', '==', pathOrUrl));
    const snap1 = await getDocs(qStorage);
    for (const d of snap1.docs) {
      if (d.id !== excludeDocId) return true;
    }

    // Check 2: image download URL
    const qImage = query(colRef, where('image', '==', pathOrUrl));
    const snap2 = await getDocs(qImage);
    for (const d of snap2.docs) {
      if (d.id !== excludeDocId) return true;
    }

    // Check 3: Extracted path
    const extractedPath = extractStoragePathFromUrl(pathOrUrl);
    if (extractedPath && extractedPath !== pathOrUrl) {
      const qExtracted = query(colRef, where('imageStoragePath', '==', extractedPath));
      const snap3 = await getDocs(qExtracted);
      for (const d of snap3.docs) {
        if (d.id !== excludeDocId) return true;
      }
    }

    return false;
  } catch (err) {
    console.warn('[Gallery] Error checking image references, assuming safe:', err);
    return false;
  }
};

/**
 * Uploads a gallery photo to Firebase Storage with progress tracking.
 */
export const uploadGalleryImage = async ({
  category,
  file,
  itemId = null,
  onProgress = null,
}) => {
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  if (!isConfigured || !storage) {
    console.warn('[Gallery] Firebase not configured. Creating local preview URL.');
    const mockPath = `${env.storageFolder}/gallery/${getStorageBusinessFolder(category)}/mock-${Date.now()}-${file.name}`;
    const mockUrl = URL.createObjectURL(file);
    if (onProgress) onProgress(100);
    return {
      storagePath: mockPath,
      downloadUrl: mockUrl,
      fileName: file.name,
      fileSize: file.size,
    };
  }

  // Safe path: dev_uploads/gallery/tailoring/1712000000000_photo.jpg
  const folder = getStorageBusinessFolder(category);
  const cleanName = (file.name || 'photo')
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_+/g, '_');
  const timestamp = Date.now();
  const prefix = itemId ? `${itemId}_` : '';
  const storagePath = `${env.storageFolder}/gallery/${folder}/${timestamp}_${prefix}${cleanName}`;

  const fileRef = ref(storage, storagePath);
  const customMetadata = {
    originalName: file.name,
    category,
    environment: env.mode,
    itemId: itemId || 'gallery_item',
    uploadedAt: new Date().toISOString(),
  };

  const uploadTask = uploadBytesResumable(fileRef, file, {
    contentType: file.type || 'image/jpeg',
    customMetadata,
  });

  return new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          const progress = Math.round(
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100
          );
          onProgress(progress);
        }
      },
      (error) => {
        console.error('[Gallery] Storage upload error:', error);
        reject(new Error(`Storage upload failed: ${error.message}`));
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
          if (onProgress) onProgress(100);
          resolve({
            storagePath,
            downloadUrl,
            fileName: file.name,
            fileSize: file.size,
          });
        } catch (urlErr) {
          reject(new Error(`Failed to retrieve download URL: ${urlErr.message}`));
        }
      }
    );
  });
};

// =============================================================================
// 3. FETCH & QUERY OPERATIONS
// =============================================================================

/**
 * Fetches gallery items for admin management with optional filters.
 *
 * @param {object} params
 * @param {string} [params.category] - 'all', 'tailoring', or 'fabric'
 * @param {string} [params.status] - 'all', 'published', or 'draft'
 * @returns {Promise<Array<object>>}
 */
export const fetchGalleryItems = async ({ category = 'all', status = 'all' } = {}) => {
  if (!isConfigured || !db) {
    console.warn('[Gallery] Firebase not configured. Returning decoupled data.');
    let localItems = [...galleryContent.items];
    if (category && category !== 'all') {
      localItems = localItems.filter((i) => i.category === category);
    }
    return localItems.map((item) => ({ ...item, published: true }));
  }

  try {
    const colRef = collection(db, COLLECTIONS.GALLERY);
    let q = query(colRef);

    if (category && category !== 'all') {
      q = query(q, where('category', '==', category));
    }

    if (status === 'published') {
      q = query(q, where('published', '==', true));
    } else if (status === 'draft') {
      q = query(q, where('published', '==', false));
    }

    const snapshot = await getDocs(q);
    const items = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    }));

    // Client-side sort by createdAt descending
    items.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt || 0);
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt || 0);
      return timeB - timeA;
    });

    return items;
  } catch (error) {
    console.error('[Gallery] Failed to fetch gallery items:', error);
    throw error;
  }
};

/**
 * Fetches published gallery items for the public website.
 * Falls back to baseline content if the collection is empty.
 *
 * @param {object} [params]
 * @param {string} [params.category] - 'all', 'tailoring', or 'fabric'
 * @returns {Promise<{ items: Array<object>, isFromDatabase: boolean }>}
 */
export const fetchPublishedGallery = async ({ category = 'all' } = {}) => {
  if (!isConfigured || !db) {
    let items = galleryContent.items;
    if (category && category !== 'all') {
      items = items.filter((i) => i.category === category);
    }
    return { items, isFromDatabase: false };
  }

  try {
    const colRef = collection(db, COLLECTIONS.GALLERY);
    let q = query(colRef, where('published', '==', true));

    if (category && category !== 'all') {
      q = query(q, where('category', '==', category));
    }

    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      // Fallback to baseline content so public page is never blank
      let baseline = galleryContent.items;
      if (category && category !== 'all') {
        baseline = baseline.filter((i) => i.category === category);
      }
      return { items: baseline, isFromDatabase: false };
    }

    const items = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    }));

    items.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt || 0);
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt || 0);
      return timeB - timeA;
    });

    return { items, isFromDatabase: true };
  } catch (error) {
    console.warn('[Gallery] Public query failed, falling back to baseline:', error);
    let items = galleryContent.items;
    if (category && category !== 'all') {
      items = items.filter((i) => i.category === category);
    }
    return { items, isFromDatabase: false };
  }
};

// =============================================================================
// 4. CRUD OPERATIONS
// =============================================================================

/**
 * Creates a new gallery item in Firestore with optional image upload.
 *
 * @param {object} params
 * @param {object} params.itemData - Metadata fields
 * @param {File} [params.file] - Optional image file to upload
 * @param {object} params.user - Current administrator
 * @param {string} params.role - Administrator role
 * @param {Function} [params.onProgress] - Upload progress callback
 * @returns {Promise<object>} Created gallery item
 */
export const createGalleryItem = async ({
  itemData,
  file = null,
  user,
  role,
  onProgress = null,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot create gallery item.');
  }

  const category = (itemData.category || '').toLowerCase();
  validateGalleryRoleAccess(role, category);

  // Field validation
  const title = (itemData.title || '').trim();
  if (title.length < 3 || title.length > 120) {
    throw new Error('Title must be between 3 and 120 characters.');
  }

  // Upload image if provided
  let imageUrl = itemData.image || null;
  let imageStoragePath = itemData.imageStoragePath || null;

  if (file) {
    const uploadResult = await uploadGalleryImage({
      category,
      file,
      onProgress,
    });
    imageUrl = uploadResult.downloadUrl;
    imageStoragePath = uploadResult.storagePath;
  }

  // Normalize details & tags
  let details = [];
  if (Array.isArray(itemData.details)) {
    details = itemData.details.map((d) => String(d).trim()).filter(Boolean);
  } else if (typeof itemData.details === 'string') {
    details = itemData.details
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  let tags = [];
  if (Array.isArray(itemData.tags)) {
    tags = itemData.tags.map((t) => String(t).trim()).filter(Boolean);
  } else if (typeof itemData.tags === 'string') {
    tags = itemData.tags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const docData = {
    title,
    description: (itemData.description || '').trim(),
    category,
    subCategory: itemData.subCategory || itemData.subcategory || 'showcase',
    badge: itemData.badge || (category === 'tailoring' ? 'Bespoke Atelier' : 'Luxury Fabric'),
    badgeVariant: itemData.badgeVariant || (category === 'tailoring' ? 'maroon' : 'chocolate'),
    isCommunitySpecial: Boolean(itemData.isCommunitySpecial),
    shop: category === 'tailoring' ? 'Tailoring Home' : 'Fabric Home',
    details,
    tags,
    image: imageUrl,
    imageStoragePath,
    isRepresentativeImage: Boolean(itemData.isRepresentativeImage),
    inquirySubject: itemData.inquirySubject || title,
    published: itemData.published !== undefined ? Boolean(itemData.published) : true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: user?.email || 'admin',
    updatedBy: user?.email || 'admin',
  };

  const colRef = collection(db, COLLECTIONS.GALLERY);
  const docRef = await addDoc(colRef, docData);

  // Record audit log
  await recordAuditLog({
    action: 'CREATE_GALLERY_ITEM',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: docRef.id,
    targetEmail: title,
    details: {
      category,
      title,
      published: docData.published,
      hasImage: Boolean(imageUrl),
      storagePath: imageStoragePath,
    },
  });

  return { id: docRef.id, ...docData };
};

/**
 * Updates an existing gallery item's metadata in Firestore.
 */
export const updateGalleryItem = async ({ id, itemData, user, role }) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot update gallery item.');
  }

  const docRef = doc(db, COLLECTIONS.GALLERY, id);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error(`Gallery item "${id}" not found.`);
  }

  const existingData = docSnap.data();

  // Validate permission for current category
  validateGalleryRoleAccess(role, existingData.category);

  // If changing category, validate permission for target category as well
  const targetCategory = itemData.category ? itemData.category.toLowerCase() : existingData.category;
  if (targetCategory !== existingData.category) {
    validateGalleryRoleAccess(role, targetCategory);
  }

  const title = (itemData.title || existingData.title).trim();
  if (title.length < 3 || title.length > 120) {
    throw new Error('Title must be between 3 and 120 characters.');
  }

  // Process details and tags
  let details = existingData.details || [];
  if (itemData.details !== undefined) {
    if (Array.isArray(itemData.details)) {
      details = itemData.details.map((d) => String(d).trim()).filter(Boolean);
    } else if (typeof itemData.details === 'string') {
      details = itemData.details.split('\n').map((s) => s.trim()).filter(Boolean);
    }
  }

  let tags = existingData.tags || [];
  if (itemData.tags !== undefined) {
    if (Array.isArray(itemData.tags)) {
      tags = itemData.tags.map((t) => String(t).trim()).filter(Boolean);
    } else if (typeof itemData.tags === 'string') {
      tags = itemData.tags.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }

  const updates = {
    title,
    description: itemData.description !== undefined ? itemData.description.trim() : existingData.description,
    category: targetCategory,
    subCategory: itemData.subCategory || itemData.subcategory || existingData.subCategory,
    shop: targetCategory === 'tailoring' ? 'Tailoring Home' : 'Fabric Home',
    badge: itemData.badge !== undefined ? itemData.badge : existingData.badge,
    badgeVariant: itemData.badgeVariant !== undefined ? itemData.badgeVariant : existingData.badgeVariant,
    isCommunitySpecial: itemData.isCommunitySpecial !== undefined ? Boolean(itemData.isCommunitySpecial) : existingData.isCommunitySpecial,
    details,
    tags,
    inquirySubject: itemData.inquirySubject || existingData.inquirySubject || title,
    published: itemData.published !== undefined ? Boolean(itemData.published) : existingData.published,
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  };

  await updateDoc(docRef, updates);

  await recordAuditLog({
    action: 'UPDATE_GALLERY_ITEM',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: id,
    targetEmail: title,
    details: {
      category: targetCategory,
      title,
      published: updates.published,
    },
  });

  return { id, ...existingData, ...updates };
};

/**
 * Toggles a gallery item's publish status (draft <-> published).
 */
export const toggleGalleryPublishStatus = async ({ id, user, role }) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot toggle publish status.');
  }

  const docRef = doc(db, COLLECTIONS.GALLERY, id);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error(`Gallery item "${id}" not found.`);
  }

  const data = docSnap.data();
  validateGalleryRoleAccess(role, data.category);

  const newStatus = !data.published;

  await updateDoc(docRef, {
    published: newStatus,
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  });

  await recordAuditLog({
    action: newStatus ? 'PUBLISH_GALLERY_ITEM' : 'UNPUBLISH_GALLERY_ITEM',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: id,
    targetEmail: data.title,
    details: {
      category: data.category,
      title: data.title,
      newPublishedState: newStatus,
    },
  });

  return { id, published: newStatus };
};

/**
 * Replaces an existing gallery item's image file:
 * 1. Uploads new file to Storage.
 * 2. Updates Firestore document.
 * 3. Deletes old Storage file (if not shared).
 * 4. Records audit log.
 */
export const replaceGalleryImage = async ({
  itemId,
  itemTitle,
  newFile,
  currentStoragePath = null,
  currentImageUrl = null,
  user,
  role,
  onProgress = null,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot replace gallery image.');
  }

  const docRef = doc(db, COLLECTIONS.GALLERY, itemId);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error(`Gallery item "${itemId}" not found.`);
  }

  const data = docSnap.data();
  validateGalleryRoleAccess(role, data.category);

  // 1. Upload new image
  const { storagePath: newStoragePath, downloadUrl: newDownloadUrl } =
    await uploadGalleryImage({
      category: data.category,
      file: newFile,
      itemId,
      onProgress,
    });

  // 2. Update Firestore
  try {
    await updateDoc(docRef, {
      image: newDownloadUrl,
      imageStoragePath: newStoragePath,
      isRepresentativeImage: false,
      updatedAt: serverTimestamp(),
      updatedBy: user?.email || 'admin',
    });
  } catch (err) {
    // Clean up newly uploaded image on DB error
    await deleteFile(newStoragePath).catch(() => {});
    throw new Error(`Failed to update gallery record: ${err.message}`);
  }

  // 3. Delete old file from Storage if not shared
  let oldFileDeleted = false;
  const oldTarget = currentStoragePath || currentImageUrl || data.imageStoragePath || data.image;

  if (oldTarget) {
    try {
      const isShared = await isGalleryImageReferencedElsewhere(oldTarget, itemId);
      if (!isShared) {
        oldFileDeleted = await deleteFile(oldTarget);
      } else {
        console.info(`[Gallery] Retaining shared file: ${oldTarget}`);
      }
    } catch (delErr) {
      console.warn('[Gallery] Non-critical: Failed to remove old storage object:', delErr.message);
    }
  }

  // 4. Audit Log
  await recordAuditLog({
    action: 'REPLACE_GALLERY_IMAGE',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: itemId,
    targetEmail: itemTitle || data.title,
    details: {
      category: data.category,
      title: data.title,
      newStoragePath,
      oldStoragePath: currentStoragePath,
      oldFileDeleted,
    },
  });

  return {
    downloadUrl: newDownloadUrl,
    storagePath: newStoragePath,
    oldFileDeleted,
  };
};

/**
 * Removes an image from a gallery item without deleting the record.
 */
export const removeGalleryImage = async ({
  itemId,
  itemTitle,
  user,
  role,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot remove gallery image.');
  }

  const docRef = doc(db, COLLECTIONS.GALLERY, itemId);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error(`Gallery item "${itemId}" not found.`);
  }

  const data = docSnap.data();
  validateGalleryRoleAccess(role, data.category);

  const oldTarget = data.imageStoragePath || data.image;

  // Update Firestore: set image to null
  await updateDoc(docRef, {
    image: null,
    imageStoragePath: null,
    isRepresentativeImage: false,
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  });

  let fileDeleted = false;
  if (oldTarget) {
    try {
      const isShared = await isGalleryImageReferencedElsewhere(oldTarget, itemId);
      if (!isShared) {
        fileDeleted = await deleteFile(oldTarget);
      }
    } catch (err) {
      console.warn('[Gallery] Failed to delete storage file:', err.message);
    }
  }

  await recordAuditLog({
    action: 'REMOVE_GALLERY_IMAGE',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: itemId,
    targetEmail: itemTitle || data.title,
    details: {
      category: data.category,
      title: data.title,
      removedStoragePath: data.imageStoragePath,
      fileDeleted,
    },
  });

  return { success: true, fileDeleted };
};

/**
 * Deletes a gallery item from Firestore and cleans up its Storage file.
 */
export const deleteGalleryItem = async ({ id, user, role }) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot delete gallery item.');
  }

  const docRef = doc(db, COLLECTIONS.GALLERY, id);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error(`Gallery item "${id}" not found.`);
  }

  const data = docSnap.data();
  validateGalleryRoleAccess(role, data.category);

  const targetStorageFile = data.imageStoragePath || data.image;

  // 1. Delete Firestore document first
  await deleteDoc(docRef);

  // 2. Delete Storage file if not shared
  let fileDeleted = false;
  if (targetStorageFile) {
    try {
      const isShared = await isGalleryImageReferencedElsewhere(targetStorageFile, id);
      if (!isShared) {
        fileDeleted = await deleteFile(targetStorageFile);
      }
    } catch (delErr) {
      console.warn('[Gallery] Non-critical: Failed to remove storage file after item delete:', delErr.message);
    }
  }

  // 3. Record Audit Log
  await recordAuditLog({
    action: 'DELETE_GALLERY_ITEM',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: id,
    targetEmail: data.title,
    details: {
      category: data.category,
      title: data.title,
      fileDeleted,
      storagePath: data.imageStoragePath,
    },
  });

  return { success: true, fileDeleted };
};

/**
 * Seeds baseline showcase gallery items from galleryContent.js into Firestore.
 * Useful for bootstrapping initial database state.
 */
export const seedBaselineGallery = async ({ user, role }) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }

  // Only Super Admin or Operations Admin can seed baseline showcase
  if (!hasRoleAccess(role, ROLES.OPERATIONS_ADMIN)) {
    throw new Error('Unauthorized: Only Super Administrators or Operations Administrators can seed showcase data.');
  }

  const colRef = collection(db, COLLECTIONS.GALLERY);
  const currentSnap = await getDocs(colRef);

  if (!currentSnap.empty) {
    return {
      success: false,
      message: `Showcase gallery already contains ${currentSnap.size} records. Skipping seed.`,
      seededCount: 0,
    };
  }

  let count = 0;
  for (const item of galleryContent.items) {
    await addDoc(colRef, {
      title: item.title,
      description: item.description,
      category: item.category,
      subCategory: item.subCategory || 'showcase',
      shop: item.shop,
      badge: item.badge,
      badgeVariant: item.badgeVariant || (item.category === 'tailoring' ? 'maroon' : 'chocolate'),
      isCommunitySpecial: Boolean(item.isCommunitySpecial),
      details: item.details || [],
      tags: item.tags || [],
      image: item.image || null,
      imageStoragePath: null,
      isRepresentativeImage: Boolean(item.isRepresentativeImage),
      inquirySubject: item.inquirySubject || item.title,
      published: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: user?.email || 'system_seed',
      updatedBy: user?.email || 'system_seed',
    });
    count += 1;
  }

  await recordAuditLog({
    action: 'SEED_GALLERY_BASELINE',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: 'gallery_showcase',
    targetEmail: 'system',
    details: { seededCount: count },
  });

  return {
    success: true,
    message: `Successfully seeded ${count} showcase items into the database.`,
    seededCount: count,
  };
};
