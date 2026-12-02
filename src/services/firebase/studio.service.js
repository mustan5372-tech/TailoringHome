/**
 * Firebase Image Studio & Management Service
 * Tailoring Home & Fabric Home
 *
 * Simplified Raw Photography Workflow:
 * ADMIN UPLOADS ORIGINAL PHOTOGRAPHS -> FIREBASE STORAGE -> ASSOCIATE WITH CATALOGUE ITEMS
 *
 * Implements:
 * 1. Multi-image upload queue (strict maximum 10 images per batch, 5 MB max each).
 * 2. Concurrency-limited uploads (max 2 simultaneous uploads) with live progress.
 * 3. Original photograph preservation: JPG, JPEG, PNG, WebP stored byte-for-byte with zero AI alteration.
 * 4. Catalogue item association (link uploaded original photographs to Tailoring or Fabric catalogue records).
 * 5. Photograph replacement (uploads new original first, updates Firestore, safely removes old Storage binary).
 * 6. Safe deletion with cross-reference guard so catalogue photographs are never orphaned/broken.
 * 7. Strict 4-role RBAC enforcement (Super Admin, Operations Admin, Tailoring Admin, Fabric Admin).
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
import { ROLES, hasRoleAccess } from '../../constants/roles.js';
import {
  validateImageFile,
  deleteFile,
  getStorageBusinessFolder,
  isImageReferencedElsewhere,
} from './storage.service.js';
import {
  getCatalogueCollectionName,
  validateCatalogueRoleAccess,
  normalizeCatalogueImages,
} from './catalogue.service.js';
import { recordAuditLog } from './adminManagement.service.js';

// =============================================================================
// 1. CONSTANTS & UPLOAD QUEUE CONSTRAINTS
// =============================================================================

export const MAX_STUDIO_BATCH_SIZE = 10;
export const STUDIO_CONCURRENCY_LIMIT = 2;

export const STUDIO_STATUSES = {
  SELECTED: 'selected',
  UPLOADING: 'uploading',
  UPLOADED: 'uploaded',
  FAILED: 'failed',
};

export const STUDIO_STATUS_LABELS = {
  [STUDIO_STATUSES.SELECTED]: 'Selected',
  [STUDIO_STATUSES.UPLOADING]: 'Uploading',
  [STUDIO_STATUSES.UPLOADED]: 'Original Saved',
  [STUDIO_STATUSES.FAILED]: 'Failed',
  // Graceful labels for any pre-existing records created prior to workflow simplification
  waiting: 'Original Saved',
  processed: 'Original Saved',
  accepted: 'Original Saved',
  rejected: 'Original Saved',
  completed: 'Original Saved',
};

export const STUDIO_STATUS_BADGE_VARIANTS = {
  [STUDIO_STATUSES.SELECTED]: 'neutral',
  [STUDIO_STATUSES.UPLOADING]: 'gold',
  [STUDIO_STATUSES.UPLOADED]: 'chocolate',
  [STUDIO_STATUSES.FAILED]: 'neutral',
  waiting: 'chocolate',
  processed: 'chocolate',
  accepted: 'chocolate',
  rejected: 'neutral',
  completed: 'chocolate',
};

// =============================================================================
// 2. ROLE-BASED ACCESS VALIDATION
// =============================================================================

/**
 * Validates that an administrator has clearance for the requested business in the Studio.
 *
 * @param {string} role - Admin's active role
 * @param {string} business - 'tailoring' or 'fabric'
 * @returns {boolean} true if permitted
 * @throws {Error} if unauthorized
 */
export const validateStudioRoleAccess = (role, business) => {
  if (!role) {
    throw new Error('Authentication required: Admin role is undefined.');
  }

  if (role === ROLES.SUPER_ADMIN || role === ROLES.OPERATIONS_ADMIN) {
    return true;
  }

  const normalizedBusiness = (business || '').toLowerCase();

  if (normalizedBusiness === 'tailoring') {
    if (hasRoleAccess(role, ROLES.TAILORING_ADMIN)) {
      return true;
    }
    throw new Error('Unauthorized: Fabric Administrator cannot manage Tailoring Home Studio assets.');
  }

  if (normalizedBusiness === 'fabric' || normalizedBusiness === 'fabrics') {
    if (hasRoleAccess(role, ROLES.FABRIC_ADMIN)) {
      return true;
    }
    throw new Error('Unauthorized: Tailoring Administrator cannot manage Fabric Home Studio assets.');
  }

  throw new Error(`Unauthorized: Role "${role}" cannot manage "${business}" studio assets.`);
};

// =============================================================================
// 3. FILE AND BATCH VALIDATION
// =============================================================================

/**
 * Validates a single image file for the Studio (JPG, JPEG, PNG, WebP up to 5 MB).
 *
 * @param {File|Blob} file
 * @returns {{ valid: boolean, error?: string }}
 */
export const validateStudioImage = (file) => {
  return validateImageFile(file);
};

/**
 * Validates a batch of files against the 10-image maximum limit and format requirements.
 *
 * @param {FileList|Array<File>} newFiles
 * @param {number} currentQueueLength
 * @returns {{ valid: boolean, error?: string, validFiles: Array<File>, invalidFiles: Array<{ file: File, reason: string }> }}
 */
export const validateStudioBatchSelection = (newFiles, currentQueueLength = 0) => {
  const filesArray = Array.from(newFiles || []);

  if (filesArray.length === 0) {
    return {
      valid: false,
      error: 'No files provided for batch upload.',
      validFiles: [],
      invalidFiles: [],
    };
  }

  const totalCount = currentQueueLength + filesArray.length;
  if (totalCount > MAX_STUDIO_BATCH_SIZE) {
    return {
      valid: false,
      error: `Batch limit exceeded: Maximum allowed is ${MAX_STUDIO_BATCH_SIZE} images per batch (attempted ${totalCount} total). Please reduce your selection.`,
      validFiles: [],
      invalidFiles: [],
    };
  }

  const validFiles = [];
  const invalidFiles = [];

  for (const file of filesArray) {
    const res = validateStudioImage(file);
    if (res.valid) {
      validFiles.push(file);
    } else {
      invalidFiles.push({ file, reason: res.error });
    }
  }

  if (validFiles.length === 0 && invalidFiles.length > 0) {
    return {
      valid: false,
      error: invalidFiles[0].reason || 'None of the selected files met the format or size requirements.',
      validFiles: [],
      invalidFiles,
    };
  }

  return {
    valid: true,
    error: invalidFiles.length > 0
      ? `${invalidFiles.length} file(s) rejected due to format or size restrictions.`
      : null,
    validFiles,
    invalidFiles,
  };
};

// =============================================================================
// 4. FIREBASE STORAGE OPERATIONS (ORIGINAL FILES PRESERVED VERBATIM)
// =============================================================================

/**
 * Builds a secure, collision-resistant storage path for original studio photographs.
 */
export const buildStudioStoragePath = (business, fileName) => {
  const folder = getStorageBusinessFolder(business);
  const cleanName = (fileName || 'studio_image')
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_+/g, '_');
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).slice(2, 6);
  return `${env.storageFolder}/studio/${folder}/${timestamp}_${randomSuffix}_${cleanName}`;
};

/**
 * Uploads an original photograph to Firebase Storage without modifying its pixels, colour, or dimensions.
 */
export const uploadStudioOriginalImage = async ({
  business,
  file,
  onProgress = null,
}) => {
  const validation = validateStudioImage(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  if (!isConfigured || !storage) {
    console.warn('[Studio] Firebase Storage offline. Creating local preview object.');
    const mockPath = `${env.storageFolder}/studio/${getStorageBusinessFolder(business)}/mock-${Date.now()}-${file.name}`;
    const mockUrl = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : 'mock-url';
    if (onProgress) onProgress(100);
    return {
      storagePath: mockPath,
      downloadUrl: mockUrl,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type || 'image/jpeg',
    };
  }

  const storagePath = buildStudioStoragePath(business, file.name);
  const fileRef = ref(storage, storagePath);

  const customMetadata = {
    originalName: file.name,
    business,
    environment: env.mode,
    assetType: 'studio_raw_original',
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
        console.error('[Studio] Storage upload failed:', error);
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
            fileType: file.type || 'image/jpeg',
          });
        } catch (urlErr) {
          reject(new Error(`Failed to retrieve download URL: ${urlErr.message}`));
        }
      }
    );
  });
};

// =============================================================================
// 5. FIRESTORE PERSISTENCE & PHOTOGRAPH MANAGEMENT
// =============================================================================

/**
 * Creates a persistent studio photograph record in Firestore.
 */
export const createStudioAssetRecord = async ({ assetData, user, role }) => {
  if (!isConfigured || !db) {
    return {
      id: `mock-studio-${Date.now()}`,
      ...assetData,
      status: STUDIO_STATUSES.UPLOADED,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: user?.email || 'admin',
    };
  }

  const business = (assetData.business || 'tailoring').toLowerCase();
  validateStudioRoleAccess(role, business);

  const docPayload = {
    business,
    fileName: assetData.fileName || 'studio_image.jpg',
    fileSize: assetData.fileSize || 0,
    fileType: assetData.fileType || 'image/jpeg',
    storagePath: assetData.storagePath || null,
    originalUrl: assetData.originalUrl || assetData.downloadUrl || null,
    status: assetData.status || STUDIO_STATUSES.UPLOADED,
    batchId: assetData.batchId || `batch_${Date.now()}`,
    dimensions: assetData.dimensions || null,
    assignedCatalogueItemId: assetData.assignedCatalogueItemId || null,
    assignedCatalogueTitle: assetData.assignedCatalogueTitle || null,
    notes: (assetData.notes || '').trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: user?.email || 'admin',
    updatedBy: user?.email || 'admin',
  };

  const colRef = collection(db, COLLECTIONS.STUDIO);
  const docRef = await addDoc(colRef, docPayload);

  await recordAuditLog({
    action: 'UPLOAD_STUDIO_IMAGE',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: docRef.id,
    targetEmail: docPayload.fileName,
    details: {
      business,
      fileName: docPayload.fileName,
      storagePath: docPayload.storagePath,
      fileSize: docPayload.fileSize,
      batchId: docPayload.batchId,
    },
  });

  return { id: docRef.id, ...docPayload };
};

/**
 * Fetches all persisted studio photographs from Firestore for a business scope.
 */
export const fetchStudioAssets = async ({ business = 'all' } = {}) => {
  if (!isConfigured || !db) {
    return [];
  }

  try {
    const colRef = collection(db, COLLECTIONS.STUDIO);
    let q = query(colRef);

    if (business && business !== 'all') {
      q = query(q, where('business', '==', business.toLowerCase()));
    }

    const snapshot = await getDocs(q);
    const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));

    items.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt ? new Date(b.createdAt).getTime() : 0);
      return timeB - timeA;
    });

    return items;
  } catch (error) {
    console.error('[Studio] Failed to fetch studio assets:', error);
    throw error;
  }
};

/**
 * Updates basic status on a studio asset record.
 */
export const updateStudioAssetStatus = async ({
  id,
  status,
  error = null,
  user,
  role,
}) => {
  if (!isConfigured || !db) return { id, status, error };

  const docRef = doc(db, COLLECTIONS.STUDIO, id);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error(`Studio asset "${id}" not found.`);
  }

  const existing = docSnap.data();
  validateStudioRoleAccess(role, existing.business);

  const updates = {
    status,
    error: error || null,
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  };

  await updateDoc(docRef, updates);
  return { id, ...existing, ...updates };
};

/**
 * Replaces a studio photograph with a new original file.
 * Uploads replacement first, updates Firestore, and safely removes the old Storage object only if unreferenced in catalogue.
 */
export const replaceStudioAssetImage = async ({
  id,
  newFile,
  user,
  role,
  onProgress = null,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot replace studio photograph.');
  }

  const docRef = doc(db, COLLECTIONS.STUDIO, id);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) {
    throw new Error(`Studio photograph "${id}" not found.`);
  }

  const existing = docSnap.data();
  validateStudioRoleAccess(role, existing.business);

  // 1. Upload replacement original file
  const uploadResult = await uploadStudioOriginalImage({
    business: existing.business,
    file: newFile,
    onProgress,
  });

  // 2. Update Firestore record
  const updates = {
    fileName: uploadResult.fileName,
    fileSize: uploadResult.fileSize,
    fileType: uploadResult.fileType,
    storagePath: uploadResult.storagePath,
    originalUrl: uploadResult.downloadUrl,
    status: STUDIO_STATUSES.UPLOADED,
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  };

  try {
    await updateDoc(docRef, updates);
  } catch (dbErr) {
    await deleteFile(uploadResult.storagePath).catch(() => {});
    throw new Error(`Failed to update photograph record: ${dbErr.message}`);
  }

  // 3. Delete old storage object only if not referenced by a catalogue item
  const oldTarget = existing.storagePath || existing.originalUrl;
  let oldFileDeleted = false;
  if (oldTarget) {
    try {
      const referencedInCatalogue = await isImageReferencedElsewhere(existing.business, oldTarget, null);
      if (!referencedInCatalogue) {
        oldFileDeleted = await deleteFile(oldTarget);
      }
    } catch (delErr) {
      console.warn('[Studio] Non-critical warning removing old studio file:', delErr.message);
    }
  }

  await recordAuditLog({
    action: 'REPLACE_STUDIO_IMAGE',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: id,
    targetEmail: uploadResult.fileName,
    details: {
      business: existing.business,
      newStoragePath: uploadResult.storagePath,
      oldStoragePath: existing.storagePath || null,
      oldFileDeleted,
    },
  });

  return { id, ...existing, ...updates, oldFileDeleted };
};

/**
 * Associates an uploaded original studio photograph with a catalogue item.
 * Preserves any existing photographs in the catalogue item's `images` array.
 */
export const associateStudioPhotoWithCatalogue = async ({
  asset,
  catalogueItemId,
  setAsPrimary = false,
  user,
  role,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot associate photograph.');
  }

  const business = (asset.business || '').toLowerCase();
  validateStudioRoleAccess(role, business);
  validateCatalogueRoleAccess(role, business);

  const catalogueCol = getCatalogueCollectionName(business);
  const catalogueRef = doc(db, catalogueCol, catalogueItemId);
  const catalogueSnap = await getDoc(catalogueRef);

  if (!catalogueSnap.exists()) {
    throw new Error(`Catalogue item "${catalogueItemId}" not found in ${business} catalogue.`);
  }

  const photoUrl = asset.originalUrl || asset.downloadUrl;
  const photoStoragePath = asset.storagePath || null;
  if (!photoUrl) {
    throw new Error('Studio photograph has no valid Firebase Storage URL.');
  }

  const catData = catalogueSnap.data();
  const currentImages = normalizeCatalogueImages(catData);
  const newEntry = {
    url: photoUrl,
    storagePath: photoStoragePath,
    fileName: asset.fileName || 'photograph',
  };

  const alreadyIncluded = currentImages.some((img) => img.url === photoUrl);
  let nextImages = alreadyIncluded ? [...currentImages] : [...currentImages, newEntry];

  if (setAsPrimary) {
    nextImages = [newEntry, ...nextImages.filter((img) => img.url !== photoUrl)];
  }

  const shouldUpdatePrimary = setAsPrimary || !catData.image;

  await updateDoc(catalogueRef, {
    image: shouldUpdatePrimary ? photoUrl : catData.image,
    imageStoragePath: shouldUpdatePrimary ? photoStoragePath : (catData.imageStoragePath || null),
    images: nextImages,
    isRepresentativeImage: false,
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  });

  // Track the linkage back on the studio document if persisted
  let updatedAsset = { ...asset };
  if (asset.id) {
    const studioRef = doc(db, COLLECTIONS.STUDIO, asset.id);
    const studioUpdates = {
      assignedCatalogueItemId: catalogueItemId,
      assignedCatalogueTitle: catData.title || catalogueItemId,
      updatedAt: serverTimestamp(),
      updatedBy: user?.email || 'admin',
    };
    await updateDoc(studioRef, studioUpdates);
    updatedAsset = { ...updatedAsset, ...studioUpdates };
  }

  await recordAuditLog({
    action: 'ASSOCIATE_STUDIO_CATALOGUE_IMAGE',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: catalogueItemId,
    targetEmail: catData.title || asset.fileName,
    details: {
      business,
      studioAssetId: asset.id || null,
      catalogueItemId,
      catalogueTitle: catData.title,
      setAsPrimary: shouldUpdatePrimary,
      totalPhotos: nextImages.length,
    },
  });

  return {
    asset: updatedAsset,
    catalogueTitle: catData.title,
    images: nextImages,
  };
};

/**
 * Deletes a studio asset record from Firestore and removes its Storage file
 * ONLY if no published/draft catalogue item currently references it.
 */
export const deleteStudioAsset = async ({ id, user, role }) => {
  if (!isConfigured || !db) return { success: true };

  const docRef = doc(db, COLLECTIONS.STUDIO, id);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error(`Studio asset "${id}" not found.`);
  }

  const data = docSnap.data();
  validateStudioRoleAccess(role, data.business);

  // 1. Delete Studio metadata record from Firestore
  await deleteDoc(docRef);

  // 2. Delete Storage file ONLY if not referenced by any catalogue record
  let fileDeleted = false;
  let retainedForCatalogue = false;
  const storageTarget = data.storagePath || data.originalUrl;

  if (storageTarget) {
    try {
      const referencedInCatalogue = await isImageReferencedElsewhere(data.business, storageTarget, null);
      if (referencedInCatalogue) {
        retainedForCatalogue = true;
      } else {
        fileDeleted = await deleteFile(storageTarget);
      }
    } catch (delErr) {
      console.warn('[Studio] Failed to check/delete storage file:', delErr.message);
    }
  }

  // 3. Audit log
  await recordAuditLog({
    action: 'DELETE_STUDIO_IMAGE',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: id,
    targetEmail: data.fileName || id,
    details: {
      business: data.business,
      fileName: data.fileName,
      storagePath: data.storagePath,
      fileDeleted,
      retainedForCatalogue,
    },
  });

  return { success: true, fileDeleted, retainedForCatalogue };
};

// =============================================================================
// 6. CONCURRENT ORIGINAL UPLOAD QUEUE (CONCURRENCY = 2)
// =============================================================================

/**
 * Manages concurrent uploads of original photographs with a maximum concurrency of 2.
 */
export const processStudioQueueConcurrent = async ({
  queue,
  business,
  user,
  role,
  batchId,
  onItemStatus,
  concurrency = STUDIO_CONCURRENCY_LIMIT,
  targetCatalogueItemId = null,
}) => {
  validateStudioRoleAccess(role, business);

  const pendingItems = queue.filter(
    (item) => item.status === STUDIO_STATUSES.SELECTED || item.status === STUDIO_STATUSES.FAILED
  );

  if (pendingItems.length === 0) {
    return { completed: 0, failed: 0, total: 0 };
  }

  let completedCount = 0;
  let failedCount = 0;
  let cursor = 0;

  const worker = async () => {
    while (cursor < pendingItems.length) {
      const index = cursor;
      cursor += 1;

      const item = pendingItems[index];
      if (!item) break;

      try {
        onItemStatus(item.id, STUDIO_STATUSES.UPLOADING, 0, null, null);

        const uploadResult = await uploadStudioOriginalImage({
          business,
          file: item.file,
          onProgress: (pct) => {
            onItemStatus(item.id, STUDIO_STATUSES.UPLOADING, pct, null, null);
          },
        });

        let record = await createStudioAssetRecord({
          assetData: {
            business,
            fileName: item.file.name,
            fileSize: item.file.size,
            fileType: item.file.type,
            storagePath: uploadResult.storagePath,
            originalUrl: uploadResult.downloadUrl,
            status: STUDIO_STATUSES.UPLOADED,
            batchId,
          },
          user,
          role,
        });

        // Associate immediately with target catalogue item if selected for the upload batch
        if (targetCatalogueItemId) {
          const assocRes = await associateStudioPhotoWithCatalogue({
            asset: record,
            catalogueItemId: targetCatalogueItemId,
            setAsPrimary: index === 0,
            user,
            role,
          });
          record = assocRes.asset;
        }

        onItemStatus(item.id, STUDIO_STATUSES.UPLOADED, 100, null, record);
        completedCount += 1;
      } catch (err) {
        console.error(`[StudioQueue] Error uploading "${item.file?.name}":`, err);
        failedCount += 1;
        onItemStatus(item.id, STUDIO_STATUSES.FAILED, 0, err.message || 'Upload failed.', null);
      }
    }
  };

  const workerPromises = [];
  const actualConcurrency = Math.min(concurrency, pendingItems.length);
  for (let i = 0; i < actualConcurrency; i += 1) {
    workerPromises.push(worker());
  }

  await Promise.all(workerPromises);

  return {
    completed: completedCount,
    failed: failedCount,
    total: pendingItems.length,
  };
};
