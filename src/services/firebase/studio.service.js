/**
 * Firebase AI Photo Studio Service (Day 19 Foundation)
 * Tailoring Home & Fabric Home
 *
 * Implements:
 * 1. Multi-image upload queue with a strict maximum of 10 images per batch.
 * 2. Concurrency-limited upload processing (maximum 2 simultaneous uploads).
 * 3. Safe, validated uploads for JPG, JPEG, PNG, WebP up to 5 MB per image.
 * 4. Image lifecycle status tracking:
 *    - selected, uploading, uploaded, waiting, processing, completed, failed
 * 5. Permanent original image preservation in Firebase Storage.
 * 6. Firestore synchronization in COLLECTIONS.STUDIO (dev_studio_assets / studio_assets).
 * 7. 4-Role security enforcement:
 *    - Super Admin & Operations Admin can manage both businesses.
 *    - Tailoring Admin is strictly confined to Tailoring Home assets.
 *    - Fabric Admin is strictly confined to Fabric Home assets.
 * 8. Comprehensive audit logging and safe cleanup without orphan records.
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
} from './storage.service.js';
import { recordAuditLog } from './adminManagement.service.js';
import { removeFabricBackground } from '../ai/backgroundRemoval.service.js';

// =============================================================================
// 1. CONSTANTS & QUEUE CONSTRAINTS (STRICT DAY 19 LIMITS)
// =============================================================================

/**
 * Strict batch limit for Day 19. Do not increase without explicit approval.
 */
export const MAX_STUDIO_BATCH_SIZE = 10;

/**
 * Concurrency limit for simultaneous image processing/uploading.
 */
export const STUDIO_CONCURRENCY_LIMIT = 2;

/**
 * Queue processing statuses defined by Day 19 requirements.
 */
export const STUDIO_STATUSES = {
  SELECTED: 'selected',
  UPLOADING: 'uploading',
  UPLOADED: 'uploaded',
  WAITING: 'waiting',
  PROCESSING: 'processing',
  PROCESSED: 'processed',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  COMPLETED: 'completed',
  FAILED: 'failed',
};

export const STUDIO_STATUS_LABELS = {
  [STUDIO_STATUSES.SELECTED]: 'Selected',
  [STUDIO_STATUSES.UPLOADING]: 'Uploading',
  [STUDIO_STATUSES.UPLOADED]: 'Uploaded',
  [STUDIO_STATUSES.WAITING]: 'Waiting for processing',
  [STUDIO_STATUSES.PROCESSING]: 'AI Background Removal',
  [STUDIO_STATUSES.PROCESSED]: 'Cutout Ready (Review)',
  [STUDIO_STATUSES.ACCEPTED]: 'Accepted Cutout',
  [STUDIO_STATUSES.REJECTED]: 'Rejected Cutout',
  [STUDIO_STATUSES.COMPLETED]: 'Completed',
  [STUDIO_STATUSES.FAILED]: 'Failed',
};

export const STUDIO_STATUS_BADGE_VARIANTS = {
  [STUDIO_STATUSES.SELECTED]: 'neutral',
  [STUDIO_STATUSES.UPLOADING]: 'gold',
  [STUDIO_STATUSES.UPLOADED]: 'chocolate',
  [STUDIO_STATUSES.WAITING]: 'dark',
  [STUDIO_STATUSES.PROCESSING]: 'gold',
  [STUDIO_STATUSES.PROCESSED]: 'maroon',
  [STUDIO_STATUSES.ACCEPTED]: 'emerald',
  [STUDIO_STATUSES.REJECTED]: 'neutral',
  [STUDIO_STATUSES.COMPLETED]: 'maroon',
  [STUDIO_STATUSES.FAILED]: 'neutral',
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

  // Super Admin and Operations Admin have dual-business clearance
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
 * @param {FileList|Array<File>} newFiles - Newly incoming files
 * @param {number} currentQueueLength - Current number of items already queued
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

  // Strict 10 images batch limit enforcement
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
// 4. FIREBASE STORAGE OPERATIONS
// =============================================================================

/**
 * Builds a secure, collision-resistant storage path for studio raw assets.
 * e.g., 'dev_uploads/studio/tailoring/1712000000000_bohra_kurta_raw.jpg'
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
 * Builds a secure path for processed transparent PNG cutouts.
 * e.g., 'dev_uploads/studio/tailoring/processed/1712000000000_abcd_bohra_kurta.png'
 */
export const buildStudioProcessedStoragePath = (business, fileName) => {
  const folder = getStorageBusinessFolder(business);
  const baseName = (fileName || 'studio_cutout')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_+/g, '_');
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).slice(2, 6);
  return `${env.storageFolder}/studio/${folder}/processed/${timestamp}_${randomSuffix}_${baseName}.png`;
};

/**
 * Uploads a processed transparent PNG to Firebase Storage.
 */
export const uploadStudioProcessedImage = async ({
  business,
  blob,
  originalFileName,
  onProgress = null,
}) => {
  if (!isConfigured || !storage) {
    console.warn('[Studio] Firebase Storage offline. Creating local preview object.');
    const mockPath = `${env.storageFolder}/studio/${getStorageBusinessFolder(business)}/processed/mock-${Date.now()}-${originalFileName}.png`;
    const mockUrl = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(blob) : 'mock-processed-url';
    if (onProgress) onProgress(100);
    return {
      storagePath: mockPath,
      downloadUrl: mockUrl,
      fileName: `${originalFileName}_cutout.png`,
      fileSize: blob.size,
      fileType: 'image/png',
    };
  }

  const storagePath = buildStudioProcessedStoragePath(business, originalFileName);
  const fileRef = ref(storage, storagePath);

  const customMetadata = {
    originalName: originalFileName,
    business,
    environment: env.mode,
    assetType: 'studio_processed_cutout',
    format: 'image/png',
    processedAt: new Date().toISOString(),
  };

  const uploadTask = uploadBytesResumable(fileRef, blob, {
    contentType: 'image/png',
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
        console.error('[Studio] Processed image upload failed:', error);
        reject(new Error(`Processed image upload failed: ${error.message}`));
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
          if (onProgress) onProgress(100);
          resolve({
            storagePath,
            downloadUrl,
            fileName: `${originalFileName}_cutout.png`,
            fileSize: blob.size,
            fileType: 'image/png',
          });
        } catch (urlErr) {
          reject(new Error(`Failed to retrieve download URL: ${urlErr.message}`));
        }
      }
    );
  });
};

/**
 * Uploads an original studio photograph to Firebase Storage with progress tracking.
 *
 * @param {object} params
 * @param {string} params.business - 'tailoring' or 'fabric'
 * @param {File} params.file - Raw photograph
 * @param {Function} [params.onProgress] - Callback with percentage (0-100)
 * @returns {Promise<{ storagePath: string, downloadUrl: string, fileName: string, fileSize: number, fileType: string }>}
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

  // Simulated upload fallback when Firebase is offline / unconfigured
  if (!isConfigured || !storage) {
    console.warn('[Studio] Firebase Storage offline. Creating local preview object.');
    const mockPath = `${env.storageFolder}/studio/${getStorageBusinessFolder(business)}/mock-${Date.now()}-${file.name}`;
    const mockUrl = URL.createObjectURL(file);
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
// 5. FIRESTORE PERSISTENCE & CRUD OPERATIONS
// =============================================================================

/**
 * Creates a persistent studio asset record in Firestore.
 *
 * @param {object} params
 * @param {object} params.assetData
 * @param {object} params.user - Current administrator
 * @param {string} params.role - Administrator role
 * @returns {Promise<object>} Created record with id
 */
export const createStudioAssetRecord = async ({ assetData, user, role }) => {
  if (!isConfigured || !db) {
    console.warn('[Studio] Firebase unconfigured. Simulating document persistence.');
    return {
      id: `mock-studio-${Date.now()}`,
      ...assetData,
      status: STUDIO_STATUSES.WAITING,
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
    status: assetData.status || STUDIO_STATUSES.WAITING,
    batchId: assetData.batchId || `batch_${Date.now()}`,
    dimensions: assetData.dimensions || null,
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
 * Fetches all persisted studio assets from Firestore.
 *
 * @param {object} [params]
 * @param {string} [params.business] - 'all', 'tailoring', or 'fabric'
 * @param {string} [params.status] - 'all' or specific status
 * @returns {Promise<Array<object>>}
 */
export const fetchStudioAssets = async ({ business = 'all', status = 'all' } = {}) => {
  if (!isConfigured || !db) {
    return [];
  }

  try {
    const colRef = collection(db, COLLECTIONS.STUDIO);
    let q = query(colRef);

    if (business && business !== 'all') {
      q = query(q, where('business', '==', business.toLowerCase()));
    }

    if (status && status !== 'all') {
      q = query(q, where('status', '==', status));
    }

    const snapshot = await getDocs(q);
    const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));

    // Client-side sort by createdAt descending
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
 * Updates the processing status of a studio asset in Firestore.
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
 * Permanently deletes a studio asset from Firestore and removes its Storage file.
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

  // 1. Delete Firestore record
  await deleteDoc(docRef);

  // 2. Delete Storage file
  let fileDeleted = false;
  const storageTarget = data.storagePath || data.originalUrl;
  if (storageTarget) {
    try {
      fileDeleted = await deleteFile(storageTarget);
    } catch (delErr) {
      console.warn('[Studio] Failed to delete storage file:', delErr.message);
    }
  }

  // Also delete processed file if exists
  if (data.processedStoragePath || data.processedUrl) {
    try {
      await deleteFile(data.processedStoragePath || data.processedUrl);
    } catch (delErr) {
      console.warn('[Studio] Failed to delete processed storage file:', delErr.message);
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
    },
  });

  return { success: true, fileDeleted };
};

// =============================================================================
// 6. CONCURRENT QUEUE PROCESSOR (CONCURRENCY = 2)
// =============================================================================

/**
 * Manages concurrent uploads of queued items with a strict maximum concurrency of 2.
 * Handles progress per item, handles failures cleanly, and allows retries.
 *
 * @param {object} params
 * @param {Array<object>} params.queue - Array of queue item objects
 * @param {string} params.business - 'tailoring' or 'fabric'
 * @param {object} params.user - Current administrator
 * @param {string} params.role - Administrator role
 * @param {string} params.batchId - Batch identifier
 * @param {Function} params.onItemStatus - (itemId, status, progress, error, result) => void
 * @param {number} [params.concurrency] - Concurrency limit (default: 2)
 * @returns {Promise<{ completed: number, failed: number, total: number }>}
 */
export const processStudioQueueConcurrent = async ({
  queue,
  business,
  user,
  role,
  batchId,
  onItemStatus,
  concurrency = STUDIO_CONCURRENCY_LIMIT,
}) => {
  validateStudioRoleAccess(role, business);

  // Filter items eligible for upload (selected or failed)
  const pendingItems = queue.filter(
    (item) => item.status === STUDIO_STATUSES.SELECTED || item.status === STUDIO_STATUSES.FAILED
  );

  if (pendingItems.length === 0) {
    return { completed: 0, failed: 0, total: 0 };
  }

  let completedCount = 0;
  let failedCount = 0;
  let cursor = 0;

  // Single worker function that pulls from the shared queue
  const worker = async () => {
    while (cursor < pendingItems.length) {
      const index = cursor;
      cursor += 1;

      const item = pendingItems[index];
      if (!item) break;

      try {
        // Step 1: Mark as Uploading
        onItemStatus(item.id, STUDIO_STATUSES.UPLOADING, 0, null, null);

        // Step 2: Upload original binary to Firebase Storage
        const uploadResult = await uploadStudioOriginalImage({
          business,
          file: item.file,
          onProgress: (pct) => {
            onItemStatus(item.id, STUDIO_STATUSES.UPLOADING, pct, null, null);
          },
        });

        // Step 3: Mark as Uploaded
        onItemStatus(item.id, STUDIO_STATUSES.UPLOADED, 100, null, uploadResult);

        // Step 4: Persist record in Firestore
        const record = await createStudioAssetRecord({
          assetData: {
            business,
            fileName: item.file.name,
            fileSize: item.file.size,
            fileType: item.file.type,
            storagePath: uploadResult.storagePath,
            originalUrl: uploadResult.downloadUrl,
            status: STUDIO_STATUSES.WAITING,
            batchId,
          },
          user,
          role,
        });

        // Step 5: Transition to Waiting for processing (Foundation status)
        onItemStatus(item.id, STUDIO_STATUSES.WAITING, 100, null, record);
        completedCount += 1;
      } catch (err) {
        console.error(`[StudioQueue] Error processing item "${item.file?.name}":`, err);
        failedCount += 1;
        onItemStatus(item.id, STUDIO_STATUSES.FAILED, 0, err.message || 'Upload failed.', null);
      }
    }
  };

  // Run up to concurrency (2) workers in parallel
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

// =============================================================================
// 7. DAY 20 AI BACKGROUND REMOVAL OPERATIONS
// =============================================================================

/**
 * Executes AI background removal on a studio asset and synchronizes Storage & Firestore.
 *
 * @param {object} params
 * @param {object} params.asset - Asset object (persisted record or queue item)
 * @param {object} params.user - Current administrator
 * @param {string} params.role - Administrator role
 * @param {Function} [params.onProgress] - (stage: string, percent: number) => void
 * @returns {Promise<object>} Updated asset record
 */
export const processStudioAssetBackground = async ({
  asset,
  user,
  role,
  onProgress = null,
}) => {
  validateStudioRoleAccess(role, asset.business);

  // 1. Mark as processing in Firestore if persisted document
  if (asset.id && !asset.file && isConfigured && db) {
    await updateStudioAssetStatus({
      id: asset.id,
      status: STUDIO_STATUSES.PROCESSING,
      user,
      role,
    });
  }

  // 2. Identify source image (file object or download URL)
  const imageSource = asset.file || asset.originalUrl || asset.downloadUrl;
  if (!imageSource) {
    throw new Error('No valid original image source found for background removal.');
  }

  // 3. Execute background removal inference
  const removalResult = await removeFabricBackground(imageSource, {
    onProgress: (stage, pct) => {
      if (onProgress) onProgress(stage, pct);
    },
  });

  // 4. Upload processed transparent PNG to Firebase Storage
  const uploadResult = await uploadStudioProcessedImage({
    business: asset.business,
    blob: removalResult.blob,
    originalFileName: asset.fileName || asset.file?.name || 'fabric_image.jpg',
  });

  // 5. Update Firestore record
  const updatePayload = {
    status: STUDIO_STATUSES.PROCESSED,
    processedUrl: uploadResult.downloadUrl,
    processedStoragePath: uploadResult.storagePath,
    processedFileSize: uploadResult.fileSize,
    processedFormat: 'image/png',
    edgeQuality: removalResult.edgeQuality,
    processingDurationMs: removalResult.durationMs,
    aiEngine: removalResult.engine,
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  };

  if (asset.id && !asset.file && isConfigured && db) {
    const docRef = doc(db, COLLECTIONS.STUDIO, asset.id);
    await updateDoc(docRef, updatePayload);
  }

  await recordAuditLog({
    action: 'PROCESS_STUDIO_BACKGROUND',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: asset.id || 'queue_item',
    targetEmail: asset.fileName || 'studio_item',
    details: {
      business: asset.business,
      fileName: asset.fileName,
      originalPath: asset.storagePath,
      processedPath: uploadResult.storagePath,
      durationMs: removalResult.durationMs,
      requiresReview: removalResult.edgeQuality?.requiresReview,
    },
  });

  return {
    ...asset,
    ...updatePayload,
    previewUrl: removalResult.previewUrl,
  };
};

/**
 * Accepts a processed studio cutout and marks it approved for downstream usage.
 */
export const acceptStudioAssetOutput = async ({ assetId, user, role }) => {
  if (!isConfigured || !db) return { id: assetId, status: STUDIO_STATUSES.ACCEPTED };

  const docRef = doc(db, COLLECTIONS.STUDIO, assetId);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) throw new Error(`Studio asset "${assetId}" not found.`);

  const data = docSnap.data();
  validateStudioRoleAccess(role, data.business);

  const updates = {
    status: STUDIO_STATUSES.ACCEPTED,
    acceptedAt: serverTimestamp(),
    acceptedBy: user?.email || 'admin',
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  };

  await updateDoc(docRef, updates);

  await recordAuditLog({
    action: 'ACCEPT_STUDIO_OUTPUT',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: assetId,
    targetEmail: data.fileName,
    details: { business: data.business, status: STUDIO_STATUSES.ACCEPTED },
  });

  return { id: assetId, ...data, ...updates };
};

/**
 * Rejects a processed studio cutout with an optional administrative reason.
 */
export const rejectStudioAssetOutput = async ({ assetId, reason = '', user, role }) => {
  if (!isConfigured || !db) return { id: assetId, status: STUDIO_STATUSES.REJECTED };

  const docRef = doc(db, COLLECTIONS.STUDIO, assetId);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) throw new Error(`Studio asset "${assetId}" not found.`);

  const data = docSnap.data();
  validateStudioRoleAccess(role, data.business);

  const updates = {
    status: STUDIO_STATUSES.REJECTED,
    rejectedReason: (reason || '').trim(),
    rejectedAt: serverTimestamp(),
    rejectedBy: user?.email || 'admin',
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  };

  await updateDoc(docRef, updates);

  await recordAuditLog({
    action: 'REJECT_STUDIO_OUTPUT',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: assetId,
    targetEmail: data.fileName,
    details: { business: data.business, status: STUDIO_STATUSES.REJECTED, reason },
  });

  return { id: assetId, ...data, ...updates };
};

/**
 * Concurrently processes background removal for multiple assets with rate limiting (max 2 at a time).
 */
export const processBatchBackgroundRemovalConcurrent = async ({
  assets,
  business,
  user,
  role,
  onItemProgress,
  concurrency = STUDIO_CONCURRENCY_LIMIT,
}) => {
  validateStudioRoleAccess(role, business);

  const pending = assets.filter(
    (a) =>
      a.status === STUDIO_STATUSES.WAITING ||
      a.status === STUDIO_STATUSES.UPLOADED ||
      a.status === STUDIO_STATUSES.FAILED
  );

  if (pending.length === 0) {
    return { completed: 0, failed: 0, total: 0 };
  }

  let completedCount = 0;
  let failedCount = 0;
  let cursor = 0;

  const worker = async () => {
    while (cursor < pending.length) {
      const idx = cursor;
      cursor += 1;
      const asset = pending[idx];
      if (!asset) break;

      try {
        if (onItemProgress) {
          onItemProgress(asset.id, STUDIO_STATUSES.PROCESSING, 10, null, null);
        }

        const res = await processStudioAssetBackground({
          asset,
          user,
          role,
          onProgress: (stage, pct) => {
            if (onItemProgress) {
              onItemProgress(asset.id, STUDIO_STATUSES.PROCESSING, pct, null, null);
            }
          },
        });

        completedCount += 1;
        if (onItemProgress) {
          onItemProgress(asset.id, STUDIO_STATUSES.PROCESSED, 100, null, res);
        }
      } catch (err) {
        console.error(`[StudioBackgroundRemoval] Error for "${asset.fileName}":`, err);
        failedCount += 1;
        if (onItemProgress) {
          onItemProgress(asset.id, STUDIO_STATUSES.FAILED, 0, err.message, null);
        }
      }
    }
  };

  const workerPromises = [];
  const actualConcurrency = Math.min(concurrency, pending.length);
  for (let i = 0; i < actualConcurrency; i += 1) {
    workerPromises.push(worker());
  }

  await Promise.all(workerPromises);

  return {
    completed: completedCount,
    failed: failedCount,
    total: pending.length,
  };
};

