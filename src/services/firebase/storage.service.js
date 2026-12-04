/**
 * Firebase Storage Service (Day 18)
 * Tailoring Home & Fabric Home
 *
 * Implements:
 * 1. Safe, validated uploads for catalogue items (JPG, JPEG, PNG, WebP up to 5 MB).
 * 2. Strict business-scoped storage folder partitioning (tailoring vs. fabrics).
 * 3. Firestore + Storage synchronization:
 *    - Replaces old storage objects only after new upload & Firestore update succeed.
 *    - Cleans up storage files on image removal or item deletion without deleting catalogue records.
 *    - Prevents deleting shared files referenced by other catalogue items.
 * 4. Resumable uploads with real-time percentage progress tracking.
 * 5. Safe handling of missing or already-deleted storage objects.
 */

import {
  ref,
  deleteObject,
} from 'firebase/storage';
import { put as putVercelBlob } from '@vercel/blob/client';
import {
  doc,
  getDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';

import { storage, db, auth, firebaseConfig, isConfigured } from '../../config/firebase.config.js';
import { env } from '../../config/env.config.js';
import { COLLECTIONS, stripUndefinedFields } from './firestore.service.js';
import { recordAuditLog } from './adminManagement.service.js';
import { validateCatalogueRoleAccess } from './catalogue.service.js';
import { BUSINESS_TYPES } from '../../constants/catalogue.js';

// =============================================================================
// 1. VALIDATION CONSTANTS & RULES
// =============================================================================

export const MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024; // 5 MB in bytes
export const MAX_IMAGE_FILE_SIZE_MB = 5;

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];

export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

/**
 * Validates file type and size before initiating an upload.
 *
 * @param {File|Blob} file
 * @returns {{ valid: boolean, error?: string }}
 */
export const validateImageFile = (file) => {
  if (!file) {
    return { valid: false, error: 'No file provided for validation.' };
  }

  // 1. Size check
  if (typeof file.size === 'number' && file.size <= 0) {
    return {
      valid: false,
      error: 'Selected image file is empty (0 bytes). Please choose a valid image file.',
    };
  }

  if (file.size > MAX_IMAGE_FILE_SIZE) {
    const sizeInMB = (file.size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `File size (${sizeInMB} MB) exceeds the maximum allowed limit of ${MAX_IMAGE_FILE_SIZE_MB} MB.`,
    };
  }

  // 2. MIME type check
  const fileType = (file.type || '').toLowerCase();
  const fileName = (file.name || '').toLowerCase();

  const isTypeValid = ALLOWED_IMAGE_TYPES.includes(fileType);
  const isExtensionValid = ALLOWED_IMAGE_EXTENSIONS.some((ext) =>
    fileName.endsWith(ext)
  );

  // Allow if either MIME matches or (in case MIME is missing in some OS file pickers) extension matches
  if (!isTypeValid && !isExtensionValid) {
    return {
      valid: false,
      error: `Unsupported file type (${fileType || 'unknown'}). Allowed formats: JPG, JPEG, PNG, and WebP.`,
    };
  }

  return { valid: true };
};

// =============================================================================
// 2. STORAGE PATH RESOLUTION
// =============================================================================

/**
 * Normalizes business identifier to folder name.
 * e.g., 'tailoring' -> 'tailoring', 'fabric' -> 'fabrics'
 */
export const getStorageBusinessFolder = (business) => {
  const normalized = (business || '').toString().trim().toLowerCase();
  if (normalized === BUSINESS_TYPES.FABRIC || normalized === 'fabrics') {
    return 'fabrics';
  }
  return 'tailoring';
};

/**
 * Builds a safe, collision-resistant storage path preserving original filename.
 * e.g., 'dev_uploads/tailoring/1712000000000_bohra_white_kurta.jpg'
 *
 * @param {string} business - 'tailoring' or 'fabric'
 * @param {string} fileName - Original file name
 * @param {string} [itemId] - Optional catalogue item ID
 * @returns {string} Safe storage path
 */
export const buildStoragePath = (business, fileName, itemId = null) => {
  const folder = getStorageBusinessFolder(business);
  const cleanName = (fileName || 'image')
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_+/g, '_');
  const timestamp = Date.now();
  const prefix = itemId ? `${itemId}_` : '';
  return `${env.storageFolder}/${folder}/${timestamp}_${prefix}${cleanName}`;
};

/**
 * Checks whether a given string is a Firebase Storage download URL.
 */
export const isFirebaseStorageUrl = (url) => {
  if (typeof url !== 'string') return false;
  return (
    url.includes('firebasestorage.googleapis.com') ||
    url.includes('firebasestorage.app')
  );
};

/**
 * Extracts the storage path from a Firebase Storage download URL if possible.
 */
export const extractStoragePathFromUrl = (url) => {
  if (!isFirebaseStorageUrl(url)) return null;
  try {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname;
    // Format: /v0/b/<bucket>/o/<encoded-path>
    const match = pathname.match(/\/o\/(.+)$/);
    if (match && match[1]) {
      return decodeURIComponent(match[1]);
    }
    return null;
  } catch {
    return null;
  }
};

/**
 * Resolves the Firestore collection name for a business scope.
 */
const getCatalogueCollectionName = (business) => {
  if (business === BUSINESS_TYPES.FABRIC) {
    return COLLECTIONS.FABRICS;
  }
  return COLLECTIONS.TAILORING;
};

// =============================================================================
// 3. STORAGE REFERENCE SYNCHRONIZATION HELPERS
// =============================================================================

/**
 * Checks if a storage path or URL is still referenced by any other catalogue item.
 * Prevents accidental deletion of assets shared across records.
 *
 * @param {string} business - 'tailoring' or 'fabric'
 * @param {string} pathOrUrl - Storage path or download URL to check
 * @param {string} [excludeDocId] - Current document ID to exclude from search
 * @returns {Promise<boolean>}
 */
export const isImageReferencedElsewhere = async (
  business,
  pathOrUrl,
  excludeDocId = null
) => {
  if (!pathOrUrl || !db) return false;

  const collectionName = getCatalogueCollectionName(business);

  try {
    // Check 1: imageStoragePath
    const qStoragePath = query(
      collection(db, collectionName),
      where('imageStoragePath', '==', pathOrUrl)
    );
    const snap1 = await getDocs(qStoragePath);
    for (const d of snap1.docs) {
      if (d.id !== excludeDocId) return true;
    }

    // Check 2: image (download URL)
    const qImageUrl = query(
      collection(db, collectionName),
      where('image', '==', pathOrUrl)
    );
    const snap2 = await getDocs(qImageUrl);
    for (const d of snap2.docs) {
      if (d.id !== excludeDocId) return true;
    }

    // Check 3: If pathOrUrl is a download URL, also check its extracted storage path
    const extractedPath = extractStoragePathFromUrl(pathOrUrl);
    if (extractedPath && extractedPath !== pathOrUrl) {
      const qExtracted = query(
        collection(db, collectionName),
        where('imageStoragePath', '==', extractedPath)
      );
      const snap3 = await getDocs(qExtracted);
      for (const d of snap3.docs) {
        if (d.id !== excludeDocId) return true;
      }
    }

    // Check 4: Check additional photos in `images` arrays across documents
    const allSnap = await getDocs(collection(db, collectionName));
    for (const d of allSnap.docs) {
      if (d.id === excludeDocId) continue;
      const docData = d.data();
      if (Array.isArray(docData.images)) {
        const matched = docData.images.some((img) => {
          const u = typeof img === 'string' ? img : img?.url;
          const p = typeof img === 'object' ? img?.storagePath : null;
          return (
            u === pathOrUrl ||
            p === pathOrUrl ||
            (extractedPath && (p === extractedPath || u === extractedPath))
          );
        });
        if (matched) return true;
      }
    }

    return false;
  } catch (err) {
    console.warn('[Storage] Error checking image references, assuming safe:', err);
    return false;
  }
};

// =============================================================================
// 4. CORE UPLOAD, DELETE & RESUMABLE OPERATIONS
// =============================================================================

/**
 * Normalizes MIME type so all browsers send Firebase-Storage-compliant image content types.
 * @param {File|Blob} file
 * @returns {string}
 */
export const resolveSafeImageContentType = (file) => {
  const rawType = (file?.type || '').toLowerCase().trim();
  if (rawType === 'image/jpg') return 'image/jpeg';
  if (rawType === 'image/jpeg' || rawType === 'image/png' || rawType === 'image/webp') {
    return rawType;
  }
  const lowerName = (file?.name || '').toLowerCase();
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
};

/**
 * Translates storage / media upload error codes into clear, actionable admin messages.
 * @param {Error & { code?: string, serverResponse?: string, customData?: object }} error
 * @returns {string}
 */
export const formatFirebaseStorageError = (error) => {
  const code = error?.code || '';
  const rawMsg = error?.message || 'Unexpected storage error';
  const serverResp =
    typeof error?.serverResponse === 'string'
      ? error.serverResponse
      : typeof error?.customData?.serverResponse === 'string'
      ? error.customData.serverResponse
      : '';

  if (code === 'storage/unauthorized' || rawMsg.toLowerCase().includes('forbidden')) {
    return 'Permission denied: Your account lacks Storage upload permission or administrator privileges for this department.';
  }
  if (code === 'storage/unauthenticated' || rawMsg.toLowerCase().includes('authentication required')) {
    return 'Authentication required: Your admin sign-in session expired. Please sign out and sign back in.';
  }
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found' || serverResp.includes('404')) {
    return `Storage bucket unavailable (${firebaseConfig?.storageBucket || 'unconfigured'}): Verify media storage configuration.`;
  }
  if (code === 'storage/retry-limit-exceeded') {
    return 'Upload timed out: Could not complete transfer to cloud media storage. Check network access and retry.';
  }
  if (code === 'storage/canceled' || error?.name === 'AbortError' || rawMsg.toLowerCase().includes('aborted')) {
    return 'Upload was cancelled before completion.';
  }
  if (code === 'storage/quota-exceeded') {
    return 'Media storage quota exceeded. Free storage space or upgrade plan.';
  }
  if (code === 'storage/invalid-checksum') {
    return 'File integrity verification failed during upload. Please retry.';
  }
  if (code === 'storage/unknown') {
    return `Cloud media upload failed (${firebaseConfig?.storageBucket || 'bucket unavailable'}). Please retry.`;
  }
  return rawMsg.startsWith('Storage upload failed:') ? rawMsg : `Storage upload failed: ${rawMsg}`;
};

const callBlobApiWithAuth = async (bodyPayload) => {
  if (!auth?.currentUser) {
    throw new Error('Unauthorized: Please sign in as an active administrator before uploading photographs.');
  }

  let idToken = await auth.currentUser.getIdToken();
  let response = await fetch('/api/blob', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(bodyPayload),
  });

  // Refresh Firebase ID token once if a newly promoted/added admin had an older cached token
  if (response.status === 401 && typeof auth.currentUser.getIdToken === 'function') {
    idToken = await auth.currentUser.getIdToken(true);
    response = await fetch('/api/blob', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(bodyPayload),
    });
  }

  return response;
};

/**
 * Unified resilient upload executor using authenticated direct-to-Vercel-Blob transfer.
 * - Verifies active Firebase Auth user and administrator session token.
 * - Tracks real-time upload progress and triggers 100% only after permanent URL is confirmed.
 * - Cancels stalled transfers cleanly after `stallTimeoutMs` so UI never freezes.
 *
 * @param {object} params
 * @param {string} params.storagePath
 * @param {File|Blob} params.file
 * @param {object} [params.customMetadata]
 * @param {Function} [params.onProgress]
 * @param {Function} [params.onTaskCreated] - Receives cancel() callback
 * @param {number} [params.stallTimeoutMs=25000]
 * @returns {Promise<{ storagePath: string, downloadUrl: string, fileName: string, fileSize: number, fileType: string }>}
 */
export const executeResumableUpload = async ({
  storagePath,
  file,
  onProgress = null,
  onTaskCreated = null,
  stallTimeoutMs = 25000,
}) => {
  if (!isConfigured || !storage) {
    throw new Error('Firebase Storage is not initialized.');
  }

  if (!auth?.currentUser) {
    throw new Error('Unauthorized: Please sign in as an active administrator before uploading photographs.');
  }

  const contentType = resolveSafeImageContentType(file);

  // 1. Obtain a short-lived, role-validated, path-scoped Vercel Blob upload token
  const tokenResponse = await callBlobApiWithAuth({
    action: 'token',
    pathname: storagePath,
    contentType,
    size: file.size || 0,
  });

  const tokenData = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokenData?.clientToken) {
    throw new Error(tokenData?.error || `Failed to authorize upload (${tokenResponse.status}).`);
  }

  // 2. Upload directly to Vercel Blob CDN with AbortController + stall watchdog
  const abortController = new AbortController();
  let abortedReason = null;

  if (onTaskCreated) {
    onTaskCreated(() => {
      abortedReason = 'canceled';
      abortController.abort();
    });
  }

  let lastActivityAt = Date.now();
  let lastLoaded = 0;
  const stallTimer =
    stallTimeoutMs > 0
      ? setInterval(() => {
          if (Date.now() - lastActivityAt >= stallTimeoutMs) {
            abortedReason = 'stalled';
            abortController.abort();
          }
        }, 1500)
      : null;

  try {
    const blobResult = await putVercelBlob(storagePath, file, {
      access: 'public',
      token: tokenData.clientToken,
      contentType,
      abortSignal: abortController.signal,
      onUploadProgress: (evt) => {
        if (evt.loaded > lastLoaded) {
          lastLoaded = evt.loaded;
          lastActivityAt = Date.now();
        }
        if (onProgress) {
          const pct = Math.min(99, Math.round(evt.percentage || 0));
          onProgress(pct);
        }
      },
    });

    if (!blobResult?.url) {
      throw new Error('Upload finished without returning a valid download URL.');
    }

    if (onProgress) onProgress(100);
    return {
      storagePath: blobResult.pathname || storagePath,
      downloadUrl: blobResult.url,
      fileName: file.name || 'image',
      fileSize: file.size || 0,
      fileType: contentType,
    };
  } catch (err) {
    if (abortedReason === 'canceled') {
      throw new Error('Upload was cancelled before completion.');
    }
    if (abortedReason === 'stalled') {
      throw new Error('Upload stalled and could not reach cloud storage. Please check your connection and retry.');
    }
    throw new Error(formatFirebaseStorageError(err));
  } finally {
    if (stallTimer) clearInterval(stallTimer);
  }
};

/**
 * Uploads a file to Firebase Storage with validation and progress tracking.
 *
 * @param {object} params
 * @param {string} params.business - 'tailoring' or 'fabric'
 * @param {File|Blob} params.file - Image file to upload
 * @param {string} [params.itemId] - Target catalogue item ID
 * @param {Function} [params.onProgress] - Progress callback (percentage: number)
 * @param {Function} [params.onTaskCreated] - Receives cancel callback
 * @returns {Promise<{ storagePath: string, downloadUrl: string, fileName: string, fileSize: number, fileType?: string }>}
 */
export const uploadCatalogueImage = async ({
  business,
  file,
  itemId = null,
  onProgress = null,
  onTaskCreated = null,
}) => {
  // 1. Client-Side Validation
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  // 2. Simulated upload when Firebase Storage is not configured
  if (!isConfigured || !storage) {
    console.warn(`[Storage] Firebase not configured. Creating local preview URL.`);
    const mockPath = `${env.storageFolder}/${getStorageBusinessFolder(business)}/mock-${Date.now()}-${file.name}`;
    const mockUrl = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : 'mock-url';
    if (onProgress) onProgress(100);
    return {
      storagePath: mockPath,
      downloadUrl: mockUrl,
      fileName: file.name,
      fileSize: file.size,
      fileType: resolveSafeImageContentType(file),
    };
  }

  // 3. Construct storage path and execute upload lifecycle
  const storagePath = buildStoragePath(business, file.name, itemId);
  return executeResumableUpload({
    storagePath,
    file,
    customMetadata: {
      originalName: file.name,
      business,
      environment: env.mode,
      itemId: itemId || 'pending',
      uploadedAt: new Date().toISOString(),
    },
    onProgress,
    onTaskCreated,
  });
};

/**
 * Deletes a file from Firebase Storage.
 * Handles non-existent files gracefully without throwing.
 *
 * @param {string} pathOrUrl - Storage path (e.g. 'dev_uploads/tailoring/file.jpg') or download URL
 * @returns {Promise<boolean>}
 */
export const deleteFile = async (pathOrUrl) => {
  if (!pathOrUrl) return false;

  if (!isConfigured || !storage) {
    console.info(`[Storage] Simulated file deletion for: ${pathOrUrl}`);
    return true;
  }

  try {
    if (isFirebaseStorageUrl(pathOrUrl)) {
      const fileRef = ref(storage, pathOrUrl);
      await deleteObject(fileRef);
      console.info(`[Storage] Successfully deleted Firebase storage object: ${pathOrUrl}`);
      return true;
    }

    if (auth?.currentUser) {
      const resp = await callBlobApiWithAuth({
        action: 'delete',
        url: pathOrUrl,
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData?.error || `Failed to delete blob (${resp.status}).`);
      }
      console.info(`[Storage] Successfully deleted Vercel Blob object: ${pathOrUrl}`);
      return true;
    }

    return false;
  } catch (error) {
    if (
      error.code === 'storage/object-not-found' ||
      error.code === 'storage/invalid-url'
    ) {
      console.warn(`[Storage] Object already absent or invalid: ${pathOrUrl}`);
      return true;
    }
    console.error(`[Storage] Failed to delete file: ${pathOrUrl}`, error);
    throw error;
  }
};

/**
 * Backward compatibility alias for uploadFile.
 */
export const uploadFile = async (category, file, onProgress = null) => {
  return uploadCatalogueImage({
    business: category === 'fabrics' || category === 'fabric' ? BUSINESS_TYPES.FABRIC : BUSINESS_TYPES.TAILORING,
    file,
    onProgress,
  });
};

// =============================================================================
// 5. ATOMIC IMAGE REPLACEMENT & REMOVAL OPERATIONS
// =============================================================================

/**
 * Replaces an existing catalogue item's image:
 * 1. Uploads the new image file to Firebase Storage.
 * 2. Updates the Firestore catalogue item with the new image URL and storage path.
 * 3. Deletes the old storage file ONLY after Firestore update has succeeded.
 * 4. Records an immutable audit log.
 *
 * @param {object} params
 * @param {string} params.business - 'tailoring' or 'fabric'
 * @param {string} params.itemId - Catalogue document ID
 * @param {string} params.itemTitle - Title for audit logging
 * @param {File} params.newFile - New image file
 * @param {string} [params.currentStoragePath] - Old image storage path
 * @param {string} [params.currentImageUrl] - Old image download URL
 * @param {object} params.user - Current administrator user
 * @param {string} params.role - Administrator role
 * @param {Function} [params.onProgress] - Upload progress callback
 * @returns {Promise<{ downloadUrl: string, storagePath: string, oldFileDeleted: boolean }>}
 */
export const replaceCatalogueImage = async ({
  business,
  itemId,
  itemTitle,
  newFile,
  currentStoragePath = null,
  currentImageUrl = null,
  user,
  role,
  onProgress = null,
  onTaskCreated = null,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot replace catalogue image.');
  }

  // 1. Role validation
  validateCatalogueRoleAccess(role, business);

  // 2. Upload new image first
  const { storagePath: newStoragePath, downloadUrl: newDownloadUrl } =
    await uploadCatalogueImage({
      business,
      file: newFile,
      itemId,
      onProgress,
      onTaskCreated,
    });

  // 3. Update Firestore catalogue document
  const collectionName = getCatalogueCollectionName(business);
  const docRef = doc(db, collectionName, itemId);

  try {
    const existingSnap = await getDoc(docRef);
    const existingData = existingSnap.exists() ? existingSnap.data() : {};
    const existingImages = Array.isArray(existingData.images) ? [...existingData.images] : [];

    const filteredImages = existingImages.filter((img) => {
      const u = typeof img === 'string' ? img : img?.url;
      const p = typeof img === 'object' ? img?.storagePath : null;
      return u !== currentImageUrl && p !== currentStoragePath;
    });
    const updatedImages = [
      {
        url: newDownloadUrl,
        storagePath: newStoragePath,
        fileName: newFile.name || 'photograph',
        uploadedAt: new Date().toISOString(),
      },
      ...filteredImages,
    ];

    await updateDoc(docRef, stripUndefinedFields({
      image: newDownloadUrl,
      imageStoragePath: newStoragePath,
      images: updatedImages,
      isRepresentativeImage: false,
      updatedAt: serverTimestamp(),
      updatedBy: user?.email || 'admin',
    }));
  } catch (dbError) {
    // If Firestore update fails, clean up the newly uploaded image to prevent orphan files
    console.error('[Storage] Firestore update failed during image replace. Cleaning new image:', dbError);
    await deleteFile(newStoragePath).catch(() => {});
    throw new Error(`Failed to update catalogue document: ${dbError.message}`);
  }

  // 4. Safe deletion of old image from storage (only after Firestore success)
  let oldFileDeleted = false;
  const oldTarget = currentStoragePath || currentImageUrl;

  if (oldTarget) {
    try {
      // Check if old image is still referenced elsewhere in the catalogue
      const isShared = await isImageReferencedElsewhere(business, oldTarget, itemId);
      if (!isShared) {
        oldFileDeleted = await deleteFile(oldTarget);
      } else {
        console.info(`[Storage] Old image ${oldTarget} retained because it is shared with another offering.`);
      }
    } catch (delError) {
      console.warn(`[Storage] Non-critical: Failed to remove old storage object (${oldTarget}):`, delError.message);
    }
  }

  // 5. Record Audit Log
  await recordAuditLog({
    action: 'REPLACE_CATALOGUE_IMAGE',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: itemId,
    targetEmail: itemTitle || itemId,
    details: {
      business,
      title: itemTitle,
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
 * Removes an image from a catalogue item:
 * 1. Updates Firestore document to set image and imageStoragePath to null.
 * 2. Deletes the storage object (if not shared).
 * 3. Keeps the catalogue document intact.
 * 4. Records an immutable audit log.
 *
 * @param {object} params
 * @param {string} params.business - 'tailoring' or 'fabric'
 * @param {string} params.itemId - Catalogue document ID
 * @param {string} params.itemTitle - Title for audit logging
 * @param {object} params.user - Current administrator user
 * @param {string} params.role - Administrator role
 * @returns {Promise<{ success: boolean, fileDeleted: boolean }>}
 */
export const removeCatalogueImage = async ({
  business,
  itemId,
  itemTitle,
  user,
  role,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot remove catalogue image.');
  }

  // 1. Role validation
  validateCatalogueRoleAccess(role, business);

  const collectionName = getCatalogueCollectionName(business);
  const docRef = doc(db, collectionName, itemId);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error(`Catalogue item "${itemId}" not found.`);
  }

  const data = docSnap.data();
  const oldStoragePath = data.imageStoragePath || null;
  const oldImageUrl = data.image || null;
  const oldTarget = oldStoragePath || oldImageUrl;

  const remainingImages = Array.isArray(data.images)
    ? data.images.filter((img) => {
        const u = typeof img === 'string' ? img : img?.url;
        const p = typeof img === 'object' ? img?.storagePath : null;
        return u !== oldImageUrl && p !== oldStoragePath;
      })
    : [];

  const nextPrimary = remainingImages[0] || null;

  // 2. Update Firestore document: set primary image to next photo or null, DO NOT delete record
  await updateDoc(docRef, {
    image: nextPrimary ? (typeof nextPrimary === 'string' ? nextPrimary : nextPrimary.url) : null,
    imageStoragePath: nextPrimary && typeof nextPrimary === 'object' ? nextPrimary.storagePath || null : null,
    images: remainingImages,
    isRepresentativeImage: false,
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  });

  // 3. Delete old file from storage if not referenced elsewhere
  let fileDeleted = false;
  if (oldTarget) {
    try {
      const isShared = await isImageReferencedElsewhere(business, oldTarget, itemId);
      if (!isShared) {
        fileDeleted = await deleteFile(oldTarget);
      } else {
        console.info(`[Storage] Image ${oldTarget} retained because it is shared with another offering.`);
      }
    } catch (delError) {
      console.warn(`[Storage] Failed to delete storage file ${oldTarget}:`, delError.message);
    }
  }

  // 4. Record Audit Log
  await recordAuditLog({
    action: 'REMOVE_CATALOGUE_IMAGE',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: itemId,
    targetEmail: itemTitle || itemId,
    details: {
      business,
      title: itemTitle,
      removedStoragePath: oldStoragePath,
      fileDeleted,
    },
  });

  return { success: true, fileDeleted };
};

/**
 * Adds an additional original photograph to a catalogue item's `images` array.
 * Sets it as primary `image` if none exists yet or `setAsPrimary` is true.
 */
export const addCatalogueAdditionalImage = async ({
  business,
  itemId,
  itemTitle,
  file,
  setAsPrimary = false,
  user,
  role,
  onProgress = null,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot upload additional catalogue image.');
  }

  validateCatalogueRoleAccess(role, business);

  const collectionName = getCatalogueCollectionName(business);
  const docRef = doc(db, collectionName, itemId);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) {
    throw new Error(`Catalogue item "${itemId}" not found.`);
  }

  const uploadResult = await uploadCatalogueImage({
    business,
    file,
    itemId,
    onProgress,
  });

  const data = docSnap.data();
  const currentImages = Array.isArray(data.images) ? [...data.images] : [];
  if (
    data.image &&
    !currentImages.some((img) => (typeof img === 'string' ? img : img?.url) === data.image)
  ) {
    currentImages.unshift({
      url: data.image,
      storagePath: data.imageStoragePath || null,
      fileName: 'Primary Photo',
    });
  }

  const newEntry = {
    url: uploadResult.downloadUrl,
    storagePath: uploadResult.storagePath,
    fileName: uploadResult.fileName,
    uploadedAt: new Date().toISOString(),
  };

  const nextImages = setAsPrimary ? [newEntry, ...currentImages] : [...currentImages, newEntry];
  const shouldSetPrimary = setAsPrimary || !data.image;

  try {
    await updateDoc(docRef, {
      image: shouldSetPrimary ? uploadResult.downloadUrl : data.image,
      imageStoragePath: shouldSetPrimary
        ? uploadResult.storagePath
        : data.imageStoragePath || null,
      images: nextImages,
      isRepresentativeImage: false,
      updatedAt: serverTimestamp(),
      updatedBy: user?.email || 'admin',
    });
  } catch (dbError) {
    await deleteFile(uploadResult.storagePath).catch(() => {});
    throw new Error(`Failed to save additional photograph: ${dbError.message}`);
  }

  await recordAuditLog({
    action: 'UPLOAD_CATALOGUE_IMAGE',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: itemId,
    targetEmail: itemTitle || itemId,
    details: {
      business,
      title: itemTitle,
      storagePath: uploadResult.storagePath,
      totalPhotos: nextImages.length,
    },
  });

  return {
    ...uploadResult,
    images: nextImages,
  };
};

/**
 * Removes a specific photograph from a catalogue item's `images` list and cleans Storage if unshared.
 */
export const removeCatalogueSpecificImage = async ({
  business,
  itemId,
  itemTitle,
  targetUrl,
  targetStoragePath = null,
  user,
  role,
}) => {
  if (!isConfigured || !db) {
    throw new Error('Firebase is not configured. Cannot remove catalogue image.');
  }

  validateCatalogueRoleAccess(role, business);

  const collectionName = getCatalogueCollectionName(business);
  const docRef = doc(db, collectionName, itemId);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) {
    throw new Error(`Catalogue item "${itemId}" not found.`);
  }

  const data = docSnap.data();
  const currentImages = Array.isArray(data.images) ? [...data.images] : [];
  if (
    data.image &&
    !currentImages.some((img) => (typeof img === 'string' ? img : img?.url) === data.image)
  ) {
    currentImages.unshift({
      url: data.image,
      storagePath: data.imageStoragePath || null,
    });
  }

  const nextImages = currentImages.filter((img) => {
    const u = typeof img === 'string' ? img : img?.url;
    const p = typeof img === 'object' ? img?.storagePath : null;
    if (targetStoragePath && p) return p !== targetStoragePath;
    return u !== targetUrl;
  });

  const primaryRemoved =
    data.image === targetUrl ||
    (targetStoragePath && data.imageStoragePath === targetStoragePath);
  const nextPrimary = primaryRemoved ? nextImages[0] || null : null;

  await updateDoc(docRef, {
    image: primaryRemoved
      ? nextPrimary
        ? typeof nextPrimary === 'string'
          ? nextPrimary
          : nextPrimary.url
        : null
      : data.image,
    imageStoragePath: primaryRemoved
      ? nextPrimary && typeof nextPrimary === 'object'
        ? nextPrimary.storagePath || null
        : null
      : data.imageStoragePath || null,
    images: nextImages,
    updatedAt: serverTimestamp(),
    updatedBy: user?.email || 'admin',
  });

  let fileDeleted = false;
  const deleteTarget = targetStoragePath || targetUrl;
  if (deleteTarget) {
    try {
      const isShared = await isImageReferencedElsewhere(business, deleteTarget, itemId);
      if (!isShared) {
        fileDeleted = await deleteFile(deleteTarget);
      }
    } catch (err) {
      console.warn('[Storage] Specific image delete cleanup warning:', err.message);
    }
  }

  await recordAuditLog({
    action: 'REMOVE_CATALOGUE_IMAGE',
    actorUid: user?.uid,
    actorEmail: user?.email,
    targetUid: itemId,
    targetEmail: itemTitle || itemId,
    details: {
      business,
      title: itemTitle,
      removedTarget: deleteTarget,
      fileDeleted,
      remainingPhotos: nextImages.length,
    },
  });

  return { success: true, fileDeleted, images: nextImages };
};
