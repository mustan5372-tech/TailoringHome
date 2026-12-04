import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Camera,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Trash2,
  RefreshCw,
  X,
  Layers,
  Scissors,
  FolderTree,
  RotateCcw,
  Maximize2,
  Play,
  Link2,
  Search,
  ExternalLink,
} from 'lucide-react';

import { useAuth } from '../../context';
import { ROLES, hasRoleAccess } from '../../constants/roles';
import { ALLOWED_IMAGE_EXTENSIONS, validateImageFile } from '../../services/firebase/storage.service';
import { fetchCatalogueItems } from '../../services/firebase/catalogue.service';
import {
  MAX_STUDIO_BATCH_SIZE,
  STUDIO_CONCURRENCY_LIMIT,
  STUDIO_STATUSES,
  STUDIO_STATUS_LABELS,
  STUDIO_STATUS_BADGE_VARIANTS,
  validateStudioBatchSelection,
  fetchStudioAssets,
  replaceStudioAssetImage,
  associateStudioPhotoWithCatalogue,
  deleteStudioAsset,
  processStudioQueueConcurrent,
} from '../../services/firebase/studio.service';

import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { AdminSectionHeader } from '../../components/admin/AdminSectionHeader';

export const AdminImageStudioPage = () => {
  const { user, role } = useAuth();

  // Role clearance
  const canManageTailoring = hasRoleAccess(role, ROLES.TAILORING_ADMIN);
  const canManageFabric = hasRoleAccess(role, ROLES.FABRIC_ADMIN);

  // Active business department
  const [selectedBusiness, setSelectedBusiness] = useState(
    role === ROLES.FABRIC_ADMIN ? 'fabric' : 'tailoring'
  );

  useEffect(() => {
    if (!canManageTailoring && canManageFabric && selectedBusiness !== 'fabric') {
      setSelectedBusiness('fabric');
    } else if (canManageTailoring && !canManageFabric && selectedBusiness !== 'tailoring') {
      setSelectedBusiness('tailoring');
    }
  }, [canManageTailoring, canManageFabric, selectedBusiness]);

  // Upload queue (local staged selection before/during upload)
  // Item shape: { id, file, previewUrl, status, progress, error, result }
  const [queue, setQueue] = useState([]);
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);
  const [batchId, setBatchId] = useState(() => `batch_${Date.now()}`);
  const [batchTargetItemId, setBatchTargetItemId] = useState('');

  // Persisted library & department catalogue items
  const [libraryAssets, setLibraryAssets] = useState([]);
  const [catalogueItems, setCatalogueItems] = useState([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [libraryError, setLibraryError] = useState(null);
  const [libraryFilter, setLibraryFilter] = useState('all'); // 'all' | 'linked' | 'unlinked'
  const [librarySearch, setLibrarySearch] = useState('');

  // Active Inspector selection
  const [activeAsset, setActiveAsset] = useState(null);

  // Catalogue Association state for Active Photo
  const [associateTargetId, setAssociateTargetId] = useState('');
  const [associateAsPrimary, setAssociateAsPrimary] = useState(true);
  const [isAssociating, setIsAssociating] = useState(false);

  // Replace photograph state for Active Photo
  const [replaceFile, setReplaceFile] = useState(null);
  const [replacePreviewUrl, setReplacePreviewUrl] = useState(null);
  const [replaceProgress, setReplaceProgress] = useState(0);
  const [isReplacing, setIsReplacing] = useState(false);
  const replaceInputRef = useRef(null);

  // Delete confirmation modal
  const [deletingAsset, setDeletingAsset] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Notifications
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Drag & drop state
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const loadDepartmentData = useCallback(async () => {
    setLoadingLibrary(true);
    setLibraryError(null);
    try {
      const [assetsData, catData] = await Promise.all([
        fetchStudioAssets({ business: selectedBusiness }),
        fetchCatalogueItems({ business: selectedBusiness, status: 'all' }),
      ]);
      setLibraryAssets(assetsData);
      setCatalogueItems(catData);
    } catch (err) {
      console.error('[AdminImageStudio] Load error:', err);
      setLibraryError(err.message || 'Failed to load studio photographs.');
    } finally {
      setLoadingLibrary(false);
    }
  }, [selectedBusiness]);

  useEffect(() => {
    let active = true;
    setLoadingLibrary(true);
    Promise.all([
      fetchStudioAssets({ business: selectedBusiness }),
      fetchCatalogueItems({ business: selectedBusiness, status: 'all' }),
    ])
      .then(([assetsData, catData]) => {
        if (active) {
          setLibraryAssets(assetsData);
          setCatalogueItems(catData);
          setLoadingLibrary(false);
        }
      })
      .catch((err) => {
        if (active) {
          setLibraryError(err.message || 'Failed to load studio photographs.');
          setLoadingLibrary(false);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedBusiness]);

  // Sync association dropdown when selecting an asset
  useEffect(() => {
    if (activeAsset?.assignedCatalogueItemId) {
      setAssociateTargetId(activeAsset.assignedCatalogueItemId);
    } else {
      setAssociateTargetId('');
    }
    setReplaceFile(null);
    if (replacePreviewUrl && replacePreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(replacePreviewUrl);
    }
    setReplacePreviewUrl(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAsset?.id]);

  // Revoke queue blob URLs on unmount
  useEffect(() => {
    return () => {
      queue.forEach((item) => {
        if (item.previewUrl?.startsWith('blob:')) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
    };
  }, [queue]);

  const triggerSuccess = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 5000);
  };

  // ===========================================================================
  // QUEUE FILE SELECTION & PREVIEW BEFORE SAVING
  // ===========================================================================

  const handleFilesAdded = (filesList) => {
    setErrorMessage(null);
    const validation = validateStudioBatchSelection(filesList, queue.length);

    if (!validation.valid) {
      setErrorMessage(validation.error);
      return;
    }

    if (validation.invalidFiles.length > 0) {
      setErrorMessage(
        `${validation.invalidFiles.length} file(s) skipped: ${validation.invalidFiles[0].reason}`
      );
    }

    const newQueueItems = [];
    for (const file of validation.validFiles) {
      const isDuplicate = queue.some(
        (existing) => existing.file?.name === file.name && existing.file?.size === file.size
      );
      if (!isDuplicate) {
        newQueueItems.push({
          id: `queue_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          business: selectedBusiness,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          previewUrl: URL.createObjectURL(file),
          status: STUDIO_STATUSES.SELECTED,
          progress: 0,
          error: null,
          result: null,
        });
      }
    }

    if (newQueueItems.length === 0) {
      setErrorMessage('Selected photograph(s) are already staged in the queue.');
      return;
    }

    setQueue((prev) => [...prev, ...newQueueItems]);
    if (!activeAsset && newQueueItems[0]) {
      setActiveAsset(newQueueItems[0]);
    }
    triggerSuccess(`Added ${newQueueItems.length} original photograph(s) to upload preview.`);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isProcessingQueue) {
      setErrorMessage('Please wait until the current upload completes.');
      return;
    }
    if (e.dataTransfer?.files?.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  const handleFileInputChange = (e) => {
    if (e.target.files?.length > 0) {
      handleFilesAdded(e.target.files);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveQueueItem = (itemId) => {
    const target = queue.find((q) => q.id === itemId);
    if (target?.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(target.previewUrl);
    }
    const nextQueue = queue.filter((q) => q.id !== itemId);
    setQueue(nextQueue);
    if (activeAsset?.id === itemId) {
      setActiveAsset(nextQueue[0] || null);
    }
  };

  const handleClearCompleted = () => {
    setQueue((prev) => prev.filter((item) => item.status !== STUDIO_STATUSES.UPLOADED));
  };

  const handleResetQueue = () => {
    if (isProcessingQueue) return;
    queue.forEach((item) => {
      if (item.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
    setQueue([]);
    setBatchId(`batch_${Date.now()}`);
  };

  // ===========================================================================
  // UPLOAD ORIGINAL PHOTOGRAPHS TO FIREBASE STORAGE
  // ===========================================================================

  const handleStartBatchUpload = async () => {
    if (isProcessingQueue) return;

    const pending = queue.filter(
      (item) => item.status === STUDIO_STATUSES.SELECTED || item.status === STUDIO_STATUSES.FAILED
    );

    if (pending.length === 0) {
      setErrorMessage('No pending photographs in the staging queue to upload.');
      return;
    }

    setIsProcessingQueue(true);
    setErrorMessage(null);

    const updateItemInQueue = (itemId, status, progress, error, result) => {
      setQueue((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
                ...item,
                status,
                progress: progress !== undefined ? progress : item.progress,
                error: error !== undefined ? error : item.error,
                result: result !== undefined ? result : item.result,
              }
            : item
        )
      );
    };

    try {
      const summary = await processStudioQueueConcurrent({
        queue,
        business: selectedBusiness,
        user,
        role,
        batchId,
        concurrency: STUDIO_CONCURRENCY_LIMIT,
        targetCatalogueItemId: batchTargetItemId || null,
        onItemStatus: updateItemInQueue,
      });

      if (summary.failed === 0) {
        triggerSuccess(
          `Uploaded ${summary.completed} original photograph(s) to Firebase Storage${
            batchTargetItemId ? ' and associated with catalogue item' : ''
          }.`
        );
      } else {
        setErrorMessage(
          `Uploaded ${summary.completed} of ${summary.total}. ${summary.failed} failed — click Retry Failed.`
        );
      }
      await loadDepartmentData();
    } catch (err) {
      setErrorMessage(err.message || 'Batch upload encountered an error.');
    } finally {
      setIsProcessingQueue(false);
    }
  };

  const handleRetrySingleItem = async (itemId) => {
    if (isProcessingQueue) return;
    const target = queue.find((q) => q.id === itemId);
    if (!target) return;

    setIsProcessingQueue(true);
    setErrorMessage(null);
    try {
      await processStudioQueueConcurrent({
        queue: [{ ...target, status: STUDIO_STATUSES.SELECTED }],
        business: selectedBusiness,
        user,
        role,
        batchId,
        targetCatalogueItemId: batchTargetItemId || null,
        onItemStatus: (id, status, progress, error, result) => {
          setQueue((prev) =>
            prev.map((it) =>
              it.id === id ? { ...it, status, progress, error, result } : it
            )
          );
        },
      });
      await loadDepartmentData();
      triggerSuccess(`Uploaded "${target.file?.name}" successfully.`);
    } catch (err) {
      setErrorMessage(err.message || 'Retry upload failed.');
    } finally {
      setIsProcessingQueue(false);
    }
  };

  // ===========================================================================
  // CATALOGUE ASSOCIATION, PHOTO REPLACEMENT & DELETION
  // ===========================================================================

  const handleAssociateCatalogue = async () => {
    if (!activeAsset || !activeAsset.id || activeAsset.file || !associateTargetId) return;
    setIsAssociating(true);
    setErrorMessage(null);
    try {
      const res = await associateStudioPhotoWithCatalogue({
        asset: activeAsset,
        catalogueItemId: associateTargetId,
        setAsPrimary: associateAsPrimary,
        user,
        role,
      });
      setActiveAsset(res.asset);
      setLibraryAssets((prev) =>
        prev.map((item) => (item.id === res.asset.id ? res.asset : item))
      );
      triggerSuccess(`Linked photograph "${activeAsset.fileName}" to "${res.catalogueTitle}".`);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to associate photograph with catalogue item.');
    } finally {
      setIsAssociating(false);
    }
  };

  const handleReplaceFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validateImageFile(file);
    if (!validation.valid) {
      setErrorMessage(validation.error);
      return;
    }
    if (replacePreviewUrl && replacePreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(replacePreviewUrl);
    }
    setReplaceFile(file);
    setReplacePreviewUrl(URL.createObjectURL(file));
    if (replaceInputRef.current) replaceInputRef.current.value = '';
  };

  const handleConfirmReplace = async () => {
    if (isReplacing) return;
    if (!activeAsset?.id || !replaceFile) return;
    setIsReplacing(true);
    setReplaceProgress(0);
    setErrorMessage(null);

    try {
      const updated = await replaceStudioAssetImage({
        id: activeAsset.id,
        newFile: replaceFile,
        user,
        role,
        onProgress: (p) => setReplaceProgress(p),
      });
      setActiveAsset(updated);
      setLibraryAssets((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
      setReplaceFile(null);
      if (replacePreviewUrl?.startsWith('blob:')) URL.revokeObjectURL(replacePreviewUrl);
      setReplacePreviewUrl(null);
      triggerSuccess(`Replaced photograph cleanly with "${updated.fileName}".`);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to replace photograph.');
    } finally {
      setIsReplacing(false);
      setReplaceProgress(0);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingAsset) return;
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      const res = await deleteStudioAsset({
        id: deletingAsset.id,
        user,
        role,
      });
      if (activeAsset?.id === deletingAsset.id) {
        setActiveAsset(null);
      }
      setDeletingAsset(null);
      await loadDepartmentData();
      triggerSuccess(
        res.retainedForCatalogue
          ? `Removed studio record for "${deletingAsset.fileName}". Storage file retained because a catalogue item links to it.`
          : `Permanently deleted "${deletingAsset.fileName}".`
      );
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete studio photograph.');
    } finally {
      setIsDeleting(false);
    }
  };

  // ===========================================================================
  // COMPUTED METRICS & FILTERED LIBRARY
  // ===========================================================================

  const queueStats = useMemo(() => {
    const total = queue.length;
    const completed = queue.filter((i) => i.status === STUDIO_STATUSES.UPLOADED).length;
    const uploading = queue.filter((i) => i.status === STUDIO_STATUSES.UPLOADING).length;
    const failed = queue.filter((i) => i.status === STUDIO_STATUSES.FAILED).length;
    const selected = queue.filter((i) => i.status === STUDIO_STATUSES.SELECTED).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, uploading, failed, selected, percent };
  }, [queue]);

  const filteredLibraryAssets = useMemo(() => {
    return libraryAssets.filter((asset) => {
      if (libraryFilter === 'linked' && !asset.assignedCatalogueItemId) return false;
      if (libraryFilter === 'unlinked' && asset.assignedCatalogueItemId) return false;
      if (librarySearch.trim()) {
        const q = librarySearch.toLowerCase();
        const nameMatch = asset.fileName?.toLowerCase().includes(q);
        const catMatch = asset.assignedCatalogueTitle?.toLowerCase().includes(q);
        if (!nameMatch && !catMatch) return false;
      }
      return true;
    });
  }, [libraryAssets, libraryFilter, librarySearch]);

  const isPersistedAsset = Boolean(activeAsset && !activeAsset.file && activeAsset.id);

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans">
      {/* 1. HEADER */}
      <AdminSectionHeader
        title="Image Management Studio"
        subtitle="Upload authentic product and fabric photographs, preview before saving, and associate them directly with Tailoring Home or Fabric Home catalogue items."
        badgeText="Original Photography • Firebase Storage"
        badgeVariant="gold"
        badgeIcon={Camera}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={loadDepartmentData}
              disabled={loadingLibrary}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Upload}
              onClick={() => fileInputRef.current?.click()}
              disabled={
                isProcessingQueue ||
                queue.length >= MAX_STUDIO_BATCH_SIZE ||
                (!canManageTailoring && !canManageFabric)
              }
            >
              Select Photos ({queue.length}/{MAX_STUDIO_BATCH_SIZE})
            </Button>
          </div>
        }
      />

      {/* Notifications */}
      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-sm text-xs text-emerald-900 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="font-medium">{successMessage}</span>
          </div>
          <button type="button" onClick={() => setSuccessMessage(null)} className="text-emerald-700 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-sm text-xs text-rose-900 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage(null)} className="text-rose-700 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Business Department Scope Selector */}
      <div className="bg-white p-4 rounded-sm border border-cream-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-chocolate-800">Target Business:</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canManageTailoring}
              onClick={() => {
                setSelectedBusiness('tailoring');
                setActiveAsset(null);
                setBatchTargetItemId('');
              }}
              className={`px-3 py-1.5 rounded-sm text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                selectedBusiness === 'tailoring'
                  ? 'bg-maroon-800 text-ivory shadow-2xs'
                  : 'bg-cream text-chocolate-700 hover:bg-cream-border'
              } ${!canManageTailoring ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              <Scissors className="h-3.5 w-3.5" />
              <span>Tailoring Home</span>
            </button>

            <button
              type="button"
              disabled={!canManageFabric}
              onClick={() => {
                setSelectedBusiness('fabric');
                setActiveAsset(null);
                setBatchTargetItemId('');
              }}
              className={`px-3 py-1.5 rounded-sm text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                selectedBusiness === 'fabric'
                  ? 'bg-chocolate-800 text-ivory shadow-2xs'
                  : 'bg-cream text-chocolate-700 hover:bg-cream-border'
              } ${!canManageFabric ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Fabric Home</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-chocolate-500 font-mono">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-stone-100 border border-stone-200">
            Original Files Preserved Byte-for-Byte
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-stone-100 border border-stone-200">
            Batch Limit: {MAX_STUDIO_BATCH_SIZE} Photos Max
          </span>
        </div>
      </div>

      {/* 2. DRAG AND DROP UPLOAD ZONE */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ALLOWED_IMAGE_EXTENSIONS.join(',')}
        onChange={handleFileInputChange}
        className="hidden"
      />

      <div
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!isDragging) setIsDragging(true);
        }}
        onDrop={handleDrop}
        onClick={() => {
          if (!isProcessingQueue && queue.length < MAX_STUDIO_BATCH_SIZE) {
            fileInputRef.current?.click();
          }
        }}
        className={`border-2 border-dashed rounded-sm p-8 text-center transition-all cursor-pointer select-none ${
          isDragging
            ? 'border-maroon-800 bg-maroon-50/40 ring-4 ring-maroon-800/10'
            : 'border-chocolate-300 bg-white hover:bg-stone-50 hover:border-maroon-700'
        } ${queue.length >= MAX_STUDIO_BATCH_SIZE ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        <div className="max-w-md mx-auto space-y-3">
          <div className="h-14 w-14 rounded-full bg-cream border border-gold/40 flex items-center justify-center text-maroon-800 mx-auto shadow-xs">
            <Upload className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-serif font-bold text-base text-chocolate-900">
              Drag and Drop Original Product &amp; Fabric Photographs
            </h3>
            <p className="text-xs text-chocolate-600 mt-1 leading-relaxed">
              Accepts <strong>JPG, JPEG, PNG, and WebP</strong> up to <strong>5 MB</strong> per photo.
              Up to <strong>10 images per batch</strong>. Originals are preserved without colour alteration or compression.
            </p>
          </div>
          <div className="pt-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-semibold bg-stone-100 text-chocolate-700 border border-stone-200">
              Click to select multiple photographs
            </span>
          </div>
        </div>
      </div>

      {/* 3. STAGING PREVIEW & BATCH UPLOAD QUEUE */}
      {queue.length > 0 && (
        <Card variant="default" className="border border-cream-border p-5 space-y-4 shadow-2xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-cream-border pb-3">
            <div>
              <h3 className="font-serif font-bold text-sm text-chocolate-900">
                Upload Preview Queue ({queue.length} of {MAX_STUDIO_BATCH_SIZE} photos)
              </h3>
              <p className="text-xs text-chocolate-500 mt-0.5">
                {queueStats.completed} saved • {queueStats.uploading} uploading •{' '}
                {queueStats.selected} ready • {queueStats.failed} failed
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={batchTargetItemId}
                onChange={(e) => setBatchTargetItemId(e.target.value)}
                disabled={isProcessingQueue}
                className="text-xs px-2.5 py-1.5 rounded-sm border border-cream-border bg-white text-chocolate-800 max-w-[230px]"
                aria-label="Optionally assign batch uploads to a catalogue item"
              >
                <option value="">Save to Studio Library Only</option>
                {catalogueItems.map((catItem) => (
                  <option key={catItem.id} value={catItem.id}>
                    Assign to: {catItem.title}
                  </option>
                ))}
              </select>

              {queueStats.failed > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  icon={RotateCcw}
                  onClick={handleStartBatchUpload}
                  disabled={isProcessingQueue}
                  className="text-amber-800 border-amber-300 hover:bg-amber-50 text-xs"
                >
                  Retry Failed ({queueStats.failed})
                </Button>
              )}

              {queueStats.completed > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearCompleted}
                  disabled={isProcessingQueue}
                  className="text-xs"
                >
                  Clear Uploaded
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={handleResetQueue}
                disabled={isProcessingQueue}
                className="text-xs"
              >
                Clear All
              </Button>

              <Button
                variant="primary"
                size="sm"
                icon={Play}
                onClick={handleStartBatchUpload}
                disabled={isProcessingQueue || queueStats.selected + queueStats.failed === 0}
              >
                {isProcessingQueue
                  ? 'Uploading Originals...'
                  : `Upload & Save (${queueStats.selected + queueStats.failed})`}
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-chocolate-700 font-medium">
              <span>Batch Upload Progress</span>
              <span className="font-mono">{queueStats.percent}%</span>
            </div>
            <div className="h-2 w-full bg-stone-100 rounded-full overflow-hidden border border-stone-200">
              <div
                className="h-full bg-gradient-to-r from-maroon-800 to-gold-dark transition-all duration-300"
                style={{ width: `${queueStats.percent}%` }}
              />
            </div>
          </div>

          {/* Staging Thumbnail Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
            {queue.map((item) => {
              const isSelected = activeAsset?.id === item.id;
              const badgeVariant = STUDIO_STATUS_BADGE_VARIANTS[item.status] || 'neutral';
              const statusLabel = STUDIO_STATUS_LABELS[item.status] || item.status;

              return (
                <div
                  key={item.id}
                  onClick={() => setActiveAsset(item)}
                  className={`bg-white rounded-sm border p-2.5 space-y-2 cursor-pointer transition-all shadow-2xs relative ${
                    isSelected
                      ? 'border-maroon-800 ring-2 ring-maroon-800/20 bg-maroon-50/10'
                      : 'border-cream-border hover:border-chocolate-400'
                  }`}
                >
                  <div className="aspect-4/3 bg-stone-100 rounded-sm overflow-hidden relative border border-stone-200">
                    <img
                      src={item.previewUrl}
                      alt={item.file?.name}
                      className="w-full h-full object-contain bg-stone-900/5"
                    />
                    <button
                      type="button"
                      disabled={isProcessingQueue && item.status === STUDIO_STATUSES.UPLOADING}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveQueueItem(item.id);
                      }}
                      className="absolute top-1 right-1 p-1 rounded-full bg-chocolate-950/80 text-ivory hover:bg-rose-700 transition-colors shadow-xs cursor-pointer"
                      title="Remove from queue"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-chocolate-900 truncate" title={item.file?.name}>
                      {item.file?.name}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-chocolate-500 font-mono">
                      <span>{(item.file?.size / (1024 * 1024)).toFixed(2)} MB</span>
                      <Badge variant={badgeVariant} size="xs">
                        {statusLabel}
                      </Badge>
                    </div>

                    {item.status === STUDIO_STATUSES.UPLOADING && (
                      <div className="space-y-0.5 pt-1">
                        <div className="h-1.5 w-full bg-stone-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-maroon-800 transition-all duration-150"
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                        <div className="text-[10px] text-right font-mono text-chocolate-600">
                          {item.progress}%
                        </div>
                      </div>
                    )}

                    {item.status === STUDIO_STATUSES.FAILED && (
                      <div className="text-[10px] text-rose-700 flex items-center justify-between pt-1">
                        <span className="truncate" title={item.error}>{item.error || 'Failed'}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRetrySingleItem(item.id);
                          }}
                          className="underline hover:text-rose-900 font-semibold cursor-pointer shrink-0 ml-1"
                        >
                          Retry
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* 4. WORKSPACE: PHOTOGRAPH INSPECTOR & UPLOADED PHOTO LIBRARY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Active Photograph Inspector & Catalogue Association */}
        <div className="lg:col-span-7 bg-white p-6 rounded-sm border border-cream-border space-y-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-cream-border pb-3">
            <div className="flex items-center gap-2">
              <Maximize2 className="h-5 w-5 text-maroon-800" />
              <h2 className="font-serif font-bold text-base text-chocolate-900">
                Original Photograph Inspector
              </h2>
            </div>

            {activeAsset && (
              <Badge
                variant={STUDIO_STATUS_BADGE_VARIANTS[activeAsset.status] || 'chocolate'}
                size="xs"
              >
                {STUDIO_STATUS_LABELS[activeAsset.status] || 'Original Saved'}
              </Badge>
            )}
          </div>

          {activeAsset ? (
            <div className="space-y-4">
              {/* Unaltered Original Photograph Viewport */}
              <div className="bg-chocolate-950 p-4 rounded-sm border border-gold/40 flex flex-col items-center justify-center min-h-[320px] max-h-[440px] relative overflow-hidden">
                <img
                  src={replacePreviewUrl || activeAsset.originalUrl || activeAsset.previewUrl}
                  alt={activeAsset.fileName || activeAsset.file?.name || 'Original studio photograph'}
                  className="max-h-[400px] max-w-full object-contain rounded-xs shadow-lg"
                />
                {replacePreviewUrl && (
                  <span className="absolute top-3 left-3 bg-gold text-chocolate-950 text-[10px] font-bold uppercase px-2 py-0.5 rounded shadow">
                    Preview Replacement Photo
                  </span>
                )}
              </div>

              {/* Technical File Specifications */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs bg-stone-50 p-3 rounded-sm border border-stone-200 font-mono">
                <div>
                  <span className="text-[10px] text-chocolate-500 block font-sans">File Name</span>
                  <span className="text-chocolate-900 font-semibold truncate block">
                    {activeAsset.fileName || activeAsset.file?.name}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-chocolate-500 block font-sans">Format</span>
                  <span className="text-chocolate-900">
                    {activeAsset.fileType || 'image/jpeg'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-chocolate-500 block font-sans">File Size</span>
                  <span className="text-chocolate-900">
                    {(((activeAsset.fileSize || activeAsset.file?.size || 0)) / (1024 * 1024)).toFixed(2)} MB
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-chocolate-500 block font-sans">Department</span>
                  <span className="text-chocolate-900 capitalize font-sans">
                    {activeAsset.business || selectedBusiness}
                  </span>
                </div>
              </div>

              {/* Persisted Photo Actions: Associate with Catalogue & Replace Photograph */}
              {isPersistedAsset ? (
                <div className="space-y-4 pt-2 border-t border-cream-border">
                  {/* Associate with Catalogue Item */}
                  <div className="p-4 rounded-sm bg-cream/60 border border-cream-border space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-chocolate-900">
                        <Link2 className="h-4 w-4 text-gold-dark" />
                        <span>Associate with {selectedBusiness === 'fabric' ? 'Fabric Home' : 'Tailoring Home'} Catalogue Item</span>
                      </div>
                      {activeAsset.assignedCatalogueTitle && (
                        <Badge variant="gold" size="xs">
                          Linked: {activeAsset.assignedCatalogueTitle}
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={associateTargetId}
                        onChange={(e) => setAssociateTargetId(e.target.value)}
                        className="flex-1 text-xs px-3 py-2 rounded-sm border border-cream-border bg-white text-chocolate-900"
                      >
                        <option value="">-- Select Catalogue Item --</option>
                        {catalogueItems.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.title} ({cat.published ? 'Published' : 'Draft'})
                          </option>
                        ))}
                      </select>

                      <Button
                        variant="gold"
                        size="sm"
                        icon={Link2}
                        disabled={!associateTargetId || isAssociating}
                        onClick={handleAssociateCatalogue}
                      >
                        {isAssociating ? 'Linking...' : 'Assign to Item'}
                      </Button>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs text-chocolate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={associateAsPrimary}
                        onChange={(e) => setAssociateAsPrimary(e.target.checked)}
                        className="rounded border-chocolate-300 text-maroon-800"
                      />
                      <span>Set as primary &ldquo;View Photo&rdquo; photograph (also supports multiple gallery photos per item)</span>
                    </label>
                  </div>

                  {/* Replace Photograph Control */}
                  <input
                    ref={replaceInputRef}
                    type="file"
                    accept={ALLOWED_IMAGE_EXTENSIONS.join(',')}
                    onChange={handleReplaceFileSelect}
                    className="hidden"
                  />

                  {replaceFile ? (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-sm space-y-2">
                      <div className="flex items-center justify-between text-xs text-amber-950 font-semibold">
                        <span>Ready to replace with: {replaceFile.name}</span>
                        <span>{(replaceFile.size / (1024 * 1024)).toFixed(2)} MB</span>
                      </div>
                      {isReplacing && (
                        <div className="h-1.5 bg-amber-200 rounded-full overflow-hidden">
                          <div className="h-full bg-maroon-800 transition-all" style={{ width: `${replaceProgress}%` }} />
                        </div>
                      )}
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isReplacing}
                          onClick={() => {
                            setReplaceFile(null);
                            if (replacePreviewUrl?.startsWith('blob:')) URL.revokeObjectURL(replacePreviewUrl);
                            setReplacePreviewUrl(null);
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isReplacing}
                          onClick={handleConfirmReplace}
                        >
                          {isReplacing ? `Replacing (${replaceProgress}%)...` : 'Confirm Replace Photograph'}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          icon={RefreshCw}
                          onClick={() => replaceInputRef.current?.click()}
                        >
                          Replace Photo
                        </Button>
                        {activeAsset.originalUrl && (
                          <a
                            href={activeAsset.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-medium text-chocolate-700 hover:bg-cream border border-cream-border"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Open Full File</span>
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDeletingAsset(activeAsset)}
                          className="text-xs text-rose-700 hover:text-rose-900 flex items-center gap-1 font-semibold cursor-pointer px-2 py-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete Photo</span>
                        </button>
                        <Button variant="outline" size="sm" onClick={() => setActiveAsset(null)}>
                          Close
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between pt-2 border-t border-cream-border text-xs text-chocolate-600">
                  <span>Local upload preview. Click &ldquo;Upload &amp; Save&rdquo; above to store in Firebase Storage.</span>
                  <Button variant="outline" size="sm" onClick={() => setActiveAsset(null)}>
                    Close Preview
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-16 px-4 bg-stone-50 rounded-sm border border-dashed border-stone-300 space-y-2">
              <ImageIcon className="h-10 w-10 text-chocolate-400 mx-auto" />
              <div className="font-serif font-bold text-sm text-chocolate-900">
                No Photograph Selected
              </div>
              <p className="text-xs text-chocolate-600 max-w-sm mx-auto">
                Select an uploaded photograph from the library on the right or add new images above to preview, replace, delete, or associate with a catalogue item.
              </p>
            </div>
          )}
        </div>

        {/* Right: Uploaded Original Photographs Library */}
        <div className="lg:col-span-5 bg-white p-6 rounded-sm border border-cream-border space-y-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2 border-b border-cream-border pb-3">
            <div>
              <div className="flex items-center gap-2">
                <FolderTree className="h-5 w-5 text-chocolate-800" />
                <h3 className="font-serif font-bold text-base text-chocolate-900">
                  Uploaded Photograph Library
                </h3>
              </div>
              <span className="text-xs text-chocolate-500 font-mono">
                {libraryAssets.length} Original Photo{libraryAssets.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {/* Search & Filter */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-chocolate-400" />
              <input
                type="text"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Search by filename or linked catalogue item..."
                className="w-full text-xs pl-8 pr-3 py-1.5 rounded-sm border border-cream-border focus:outline-hidden focus:ring-1 focus:ring-gold"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'All', count: libraryAssets.length },
                {
                  id: 'linked',
                  label: 'Linked to Catalogue',
                  count: libraryAssets.filter((a) => Boolean(a.assignedCatalogueItemId)).length,
                },
                {
                  id: 'unlinked',
                  label: 'Unlinked',
                  count: libraryAssets.filter((a) => !a.assignedCatalogueItemId).length,
                },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLibraryFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-sm text-xs font-medium transition-colors cursor-pointer ${
                    libraryFilter === tab.id
                      ? 'bg-chocolate-900 text-ivory font-semibold shadow-2xs'
                      : 'bg-stone-100 text-chocolate-700 hover:bg-cream'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="ml-1 opacity-75 text-[10px]">({tab.count})</span>
                </button>
              ))}
            </div>
          </div>

          {loadingLibrary && (
            <div className="space-y-2 py-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-stone-100 rounded-sm animate-pulse" />
              ))}
            </div>
          )}

          {libraryError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-sm text-xs text-rose-800">
              {libraryError}
            </div>
          )}

          {!loadingLibrary && filteredLibraryAssets.length === 0 && (
            <div className="text-center py-10 px-4 bg-stone-50 rounded-sm border border-stone-200 space-y-2">
              <FolderTree className="h-8 w-8 text-chocolate-400 mx-auto" />
              <div className="font-serif font-bold text-xs text-chocolate-900">
                No Photographs Found in {selectedBusiness === 'tailoring' ? 'Tailoring Home' : 'Fabric Home'}
              </div>
              <p className="text-[11px] text-chocolate-600 max-w-xs mx-auto">
                Upload authentic original photographs above to manage and associate them with catalogue items.
              </p>
            </div>
          )}

          {!loadingLibrary && filteredLibraryAssets.length > 0 && (
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {filteredLibraryAssets.map((asset) => {
                const isSelected = activeAsset?.id === asset.id;

                return (
                  <div
                    key={asset.id}
                    onClick={() => setActiveAsset(asset)}
                    className={`p-2.5 rounded-sm border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-maroon-800 bg-maroon-50/20 ring-1 ring-maroon-800'
                        : 'border-stone-200 bg-stone-50/60 hover:bg-cream hover:border-chocolate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-12 w-12 rounded-sm bg-stone-200 overflow-hidden shrink-0 border border-stone-300 flex items-center justify-center">
                        {asset.originalUrl ? (
                          <img
                            src={asset.originalUrl}
                            alt={asset.fileName}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <ImageIcon className="h-4 w-4 text-chocolate-400" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-chocolate-900 truncate" title={asset.fileName}>
                          {asset.fileName}
                        </div>
                        <div className="text-[10px] text-chocolate-500 font-mono">
                          {((asset.fileSize || 0) / (1024 * 1024)).toFixed(2)} MB • {asset.business}
                        </div>
                        {asset.assignedCatalogueTitle && (
                          <div className="text-[10px] text-emerald-800 font-medium truncate flex items-center gap-1 mt-0.5">
                            <Link2 className="h-2.5 w-2.5 shrink-0" />
                            <span>{asset.assignedCatalogueTitle}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant={asset.assignedCatalogueItemId ? 'gold' : 'chocolate'}
                        size="xs"
                      >
                        {asset.assignedCatalogueItemId ? 'Linked' : 'Saved'}
                      </Badge>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingAsset(asset);
                        }}
                        className="p-1 rounded text-chocolate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete Photograph"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 5. DELETE CONFIRMATION MODAL */}
      {deletingAsset && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-chocolate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="bg-white rounded-sm border border-rose-300 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-700">
              <div className="h-10 w-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-base text-chocolate-900">
                  Delete Studio Photograph?
                </h3>
                <p className="text-xs text-rose-600 font-sans">
                  Confirm removal of this studio entry.
                </p>
              </div>
            </div>

            <p className="text-xs text-chocolate-700 leading-relaxed bg-cream p-3 rounded-sm border border-cream-border">
              Are you sure you want to delete{' '}
              <strong>{deletingAsset.fileName || deletingAsset.file?.name}</strong>?
              {deletingAsset.assignedCatalogueTitle
                ? ` Note: Because this photo is linked to "${deletingAsset.assignedCatalogueTitle}", the catalogue file in Firebase Storage will be preserved safely.`
                : ' Both the Firestore record and the unreferenced Firebase Storage file will be removed cleanly.'}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeletingAsset(null)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="bg-rose-700 hover:bg-rose-800 text-white"
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminImageStudioPage;
