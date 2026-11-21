import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Sparkles,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Trash2,
  RefreshCw,
  X,
  Layers,
  Scissors,
  FolderTree,
  RotateCcw,
  Sliders,
  Maximize2,
  Play,
  Wand2,
  Check,
  Download,
  Columns,
  Eye,
} from 'lucide-react';

import { useAuth } from '../../context';
import { ROLES, hasRoleAccess } from '../../constants/roles';
import {
  MAX_STUDIO_BATCH_SIZE,
  STUDIO_CONCURRENCY_LIMIT,
  STUDIO_STATUSES,
  STUDIO_STATUS_LABELS,
  STUDIO_STATUS_BADGE_VARIANTS,
  validateStudioBatchSelection,
  fetchStudioAssets,
  deleteStudioAsset,
  processStudioQueueConcurrent,
  processStudioAssetBackground,
  acceptStudioAssetOutput,
  rejectStudioAssetOutput,
  processBatchBackgroundRemovalConcurrent,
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

  // Active business scope
  const [selectedBusiness, setSelectedBusiness] = useState(
    role === ROLES.FABRIC_ADMIN ? 'fabric' : 'tailoring'
  );

  // Studio Queue (items currently in selection or upload pipeline)
  // Each item: { id, file, previewUrl, status, progress, error, result }
  const [queue, setQueue] = useState([]);
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);
  const [batchId, setBatchId] = useState(() => `batch_${Date.now()}`);

  // Persisted Library (records fetched from Firestore)
  const [libraryAssets, setLibraryAssets] = useState([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [libraryError, setLibraryError] = useState(null);

  // Inspector & Active Selection
  const [activeAsset, setActiveAsset] = useState(null); // Queue item or Library record
  const [deletingAsset, setDeletingAsset] = useState(null); // Asset pending deletion confirmation
  const [isDeleting, setIsDeleting] = useState(false);

  // General Notification / Error
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Day 20 AI Background Removal State
  const [viewMode, setViewMode] = useState('side_by_side'); // 'side_by_side' | 'cutout_only' | 'original_only'
  const [isProcessingRemoval, setIsProcessingRemoval] = useState(false);
  const [removalProgress, setRemovalProgress] = useState({ stage: '', percent: 0 });
  const [libraryFilter, setLibraryFilter] = useState('all'); // 'all' | 'waiting' | 'processed' | 'accepted' | 'rejected'
  const [rejectingCutoutAsset, setRejectingCutoutAsset] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Drag and drop state
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  // Load persisted records from Firestore
  const loadLibrary = useCallback(async () => {
    setLoadingLibrary(true);
    setLibraryError(null);
    try {
      const data = await fetchStudioAssets({ business: selectedBusiness });
      setLibraryAssets(data);
    } catch (err) {
      console.error('[AdminImageStudio] Library load error:', err);
      setLibraryError(err.message || 'Failed to load studio assets.');
    } finally {
      setLoadingLibrary(false);
    }
  }, [selectedBusiness]);

  useEffect(() => {
    let active = true;
    fetchStudioAssets({ business: selectedBusiness })
      .then((data) => {
        if (active) {
          setLibraryAssets(data);
          setLoadingLibrary(false);
        }
      })
      .catch((err) => {
        if (active) {
          setLibraryError(err.message || 'Failed to load studio assets.');
          setLoadingLibrary(false);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedBusiness]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      queue.forEach((item) => {
        if (item.previewUrl && item.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
    };
  }, [queue]);

  const triggerSuccess = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 4500);
  };

  // ===========================================================================
  // FILE SELECTION & VALIDATION HANDLERS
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

    // Deduplicate against existing queue items
    const newQueueItems = [];
    for (const file of validation.validFiles) {
      const isDuplicate = queue.some(
        (existing) =>
          existing.file?.name === file.name && existing.file?.size === file.size
      );

      if (!isDuplicate) {
        newQueueItems.push({
          id: `queue_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl: URL.createObjectURL(file),
          status: STUDIO_STATUSES.SELECTED,
          progress: 0,
          error: null,
          result: null,
        });
      }
    }

    if (newQueueItems.length === 0) {
      setErrorMessage('Selected files are already in the upload queue.');
      return;
    }

    const updatedQueue = [...queue, ...newQueueItems];
    setQueue(updatedQueue);

    // Set first newly added item as active asset for inspection if none active
    if (!activeAsset && newQueueItems[0]) {
      setActiveAsset(newQueueItems[0]);
    }

    triggerSuccess(`Added ${newQueueItems.length} image(s) to the studio queue.`);
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (isProcessingQueue) {
      setErrorMessage('Please wait until current batch upload finishes.');
      return;
    }

    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      handleFilesAdded(files);
    }
  };

  const handleFileInputChange = (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFilesAdded(files);
    }
    // Reset file input so identical file can be re-selected if removed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Remove individual item from the queue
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

  // Clear completed items from the queue
  const handleClearCompleted = () => {
    const remaining = queue.filter((item) => item.status !== STUDIO_STATUSES.WAITING);
    setQueue(remaining);
  };

  // Reset entire queue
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
  // BATCH QUEUE PROCESSOR (MAX 2 CONCURRENT)
  // ===========================================================================

  const handleStartBatchUpload = async () => {
    if (isProcessingQueue) return;

    const pending = queue.filter(
      (item) => item.status === STUDIO_STATUSES.SELECTED || item.status === STUDIO_STATUSES.FAILED
    );

    if (pending.length === 0) {
      setErrorMessage('No pending or failed images in queue to upload.');
      return;
    }

    setIsProcessingQueue(true);
    setErrorMessage(null);

    const updateItemInQueue = (itemId, status, progress, error, result) => {
      setQueue((prevQueue) =>
        prevQueue.map((item) => {
          if (item.id === itemId) {
            return {
              ...item,
              status,
              progress: progress !== undefined ? progress : item.progress,
              error: error !== undefined ? error : item.error,
              result: result !== undefined ? result : item.result,
            };
          }
          return item;
        })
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
        onItemStatus: (itemId, status, progress, error, result) => {
          updateItemInQueue(itemId, status, progress, error, result);
        },
      });

      triggerSuccess(
        `Batch processing complete: ${summary.completed} uploaded successfully, ${summary.failed} failed.`
      );

      // Refresh persisted library to display newly uploaded items
      await loadLibrary();
    } catch (err) {
      console.error('[AdminImageStudio] Batch processing error:', err);
      setErrorMessage(err.message || 'Batch upload encountered an unexpected failure.');
    } finally {
      setIsProcessingQueue(false);
    }
  };

  // Retry an individual failed item
  const handleRetryItem = async (itemId) => {
    if (isProcessingQueue) return;

    const targetItem = queue.find((q) => q.id === itemId);
    if (!targetItem) return;

    setIsProcessingQueue(true);
    setErrorMessage(null);

    try {
      await processStudioQueueConcurrent({
        queue: [targetItem],
        business: selectedBusiness,
        user,
        role,
        batchId,
        concurrency: 1,
        onItemStatus: (id, status, progress, error, result) => {
          setQueue((prev) =>
            prev.map((item) => (item.id === id ? { ...item, status, progress, error, result } : item))
          );
        },
      });
      await loadLibrary();
    } catch (err) {
      setErrorMessage(err.message || 'Retry failed.');
    } finally {
      setIsProcessingQueue(false);
    }
  };

  // ===========================================================================
  // ASSET DELETION & CLEANUP
  // ===========================================================================

  const handleConfirmDelete = async () => {
    if (!deletingAsset) return;

    setIsDeleting(true);
    try {
      // If it's a persisted library asset with an ID from Firestore
      if (deletingAsset.id && !deletingAsset.file) {
        await deleteStudioAsset({
          id: deletingAsset.id,
          user,
          role,
        });
        triggerSuccess(`Deleted studio asset "${deletingAsset.fileName || 'image'}".`);
        await loadLibrary();
      } else {
        // If it's in the queue
        handleRemoveQueueItem(deletingAsset.id);
      }

      if (activeAsset?.id === deletingAsset.id) {
        setActiveAsset(null);
      }
      setDeletingAsset(null);
    } catch (err) {
      console.error('[AdminImageStudio] Delete error:', err);
      setErrorMessage(err.message || 'Failed to delete asset.');
    } finally {
      setIsDeleting(false);
    }
  };

  // ===========================================================================
  // DAY 20 AI BACKGROUND REMOVAL HANDLERS
  // ===========================================================================

  const handleRemoveBackground = async (assetToProcess = activeAsset) => {
    if (!assetToProcess || isProcessingRemoval) return;

    setIsProcessingRemoval(true);
    setRemovalProgress({ stage: 'Initializing neural engine...', percent: 10 });
    setErrorMessage(null);

    try {
      const updated = await processStudioAssetBackground({
        asset: assetToProcess,
        user,
        role,
        onProgress: (stage, percent) => {
          setRemovalProgress({ stage, percent });
        },
      });

      setActiveAsset(updated);
      setLibraryAssets((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      triggerSuccess(`AI background removal completed for "${updated.fileName}". Please inspect side-by-side.`);
      await loadLibrary();
    } catch (err) {
      console.error('[AdminImageStudio] Background removal error:', err);
      setErrorMessage(err.message || 'Background removal failed. Please check network/GPU or retry.');
    } finally {
      setIsProcessingRemoval(false);
      setRemovalProgress({ stage: '', percent: 0 });
    }
  };

  const handleAcceptCutout = async (assetId) => {
    try {
      const updated = await acceptStudioAssetOutput({ assetId, user, role });
      setActiveAsset((prev) => (prev?.id === assetId ? { ...prev, ...updated } : prev));
      setLibraryAssets((prev) =>
        prev.map((item) => (item.id === assetId ? { ...item, ...updated } : item))
      );
      triggerSuccess('Cutout accepted and approved for studio pipeline.');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to accept cutout.');
    }
  };

  const handleRejectCutoutConfirm = async () => {
    if (!rejectingCutoutAsset) return;
    try {
      const updated = await rejectStudioAssetOutput({
        assetId: rejectingCutoutAsset.id,
        reason: rejectionReason,
        user,
        role,
      });
      setActiveAsset((prev) => (prev?.id === rejectingCutoutAsset.id ? { ...prev, ...updated } : prev));
      setLibraryAssets((prev) =>
        prev.map((item) => (item.id === rejectingCutoutAsset.id ? { ...item, ...updated } : item))
      );
      setRejectingCutoutAsset(null);
      setRejectionReason('');
      triggerSuccess('Cutout marked as rejected. You may retry or inspect settings.');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to reject cutout.');
    }
  };

  const handleBatchBackgroundRemoval = async () => {
    const waitingAssets = libraryAssets.filter(
      (a) =>
        a.status === STUDIO_STATUSES.WAITING ||
        a.status === STUDIO_STATUSES.UPLOADED ||
        a.status === STUDIO_STATUSES.FAILED
    );
    if (waitingAssets.length === 0) {
      setErrorMessage('No waiting images in library to process.');
      return;
    }

    setIsProcessingRemoval(true);
    setErrorMessage(null);

    try {
      const summary = await processBatchBackgroundRemovalConcurrent({
        assets: waitingAssets,
        business: selectedBusiness,
        user,
        role,
        concurrency: STUDIO_CONCURRENCY_LIMIT,
        onItemProgress: (id, status, percent) => {
          setRemovalProgress({ stage: `Processing batch (${percent}%)...`, percent });
        },
      });

      triggerSuccess(
        `Batch background removal complete: ${summary.completed} processed, ${summary.failed} failed.`
      );
      await loadLibrary();
    } catch (err) {
      setErrorMessage(err.message || 'Batch removal encountered an issue.');
    } finally {
      setIsProcessingRemoval(false);
      setRemovalProgress({ stage: '', percent: 0 });
    }
  };

  const handleDownloadCutout = (asset) => {
    const targetUrl = asset.processedUrl || asset.previewUrl;
    if (!targetUrl) return;
    const cleanBaseName = (asset.fileName || 'studio_cutout').replace(/\.[^/.]+$/, '');
    const a = document.createElement('a');
    a.href = targetUrl;
    a.download = `${cleanBaseName}_transparent.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // ===========================================================================
  // PROGRESS COMPUTATIONS
  // ===========================================================================

  const queueStats = useMemo(() => {
    const total = queue.length;
    const completed = queue.filter(
      (i) => i.status === STUDIO_STATUSES.WAITING || i.status === STUDIO_STATUSES.UPLOADED
    ).length;
    const uploading = queue.filter((i) => i.status === STUDIO_STATUSES.UPLOADING).length;
    const failed = queue.filter((i) => i.status === STUDIO_STATUSES.FAILED).length;
    const selected = queue.filter((i) => i.status === STUDIO_STATUSES.SELECTED).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, uploading, failed, selected, percent };
  }, [queue]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans">
      {/* ===================================================================== */}
      {/* 1. HEADER                                                             */}
      {/* ===================================================================== */}
      <AdminSectionHeader
        title="AI Photo Studio & Asset Pipeline"
        subtitle="Upload authentic product photographs, isolate backgrounds with neural segmentation, and inspect fabric detail preservation."
        badgeText="AI Background Removal • Day 20"
        badgeVariant="gold"
        badgeIcon={Sparkles}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={loadLibrary}
              disabled={loadingLibrary}
              title="Refresh persisted studio records"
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
              Add Images ({queue.length}/{MAX_STUDIO_BATCH_SIZE})
            </Button>
          </div>
        }
      />

      {/* Notifications */}
      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-sm text-xs text-emerald-800 flex items-center justify-between shadow-2xs animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="font-medium">{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-sm text-xs text-rose-800 flex items-center justify-between shadow-2xs animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-700 hover:text-rose-900 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Business Scope Selector */}
      <div className="bg-white p-4 rounded-sm border border-cream-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-chocolate-800">Target Department:</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canManageTailoring}
              onClick={() => {
                setSelectedBusiness('tailoring');
                setActiveAsset(null);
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

        <div className="flex items-center gap-2 text-xs text-chocolate-500 font-mono">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-stone-100 border border-stone-200">
            Pipeline: 2 Concurrent Uploads
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-stone-100 border border-stone-200">
            Batch Cap: 10 Images Max
          </span>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 2. DRAG AND DROP ZONE                                                 */}
      {/* ===================================================================== */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={handleFileInputChange}
        className="hidden"
      />

      <div
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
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
        } ${
          queue.length >= MAX_STUDIO_BATCH_SIZE
            ? 'opacity-60 cursor-not-allowed'
            : ''
        }`}
      >
        <div className="max-w-md mx-auto space-y-3">
          <div className="h-14 w-14 rounded-full bg-cream border border-gold/40 flex items-center justify-center text-maroon-800 mx-auto shadow-xs">
            <Upload className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-serif font-bold text-base text-chocolate-900">
              Drag and Drop High-Resolution Photographs
            </h3>
            <p className="text-xs text-chocolate-600 mt-1 leading-relaxed">
              Supports <strong>JPG, JPEG, PNG, and WebP</strong> up to <strong>5 MB</strong> per photograph.
              Maximum <strong>10 images per batch</strong>.
            </p>
          </div>
          <div className="pt-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-semibold bg-stone-100 text-chocolate-700 border border-stone-200">
              Click to browse your device
            </span>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 3. QUEUE PROGRESS BAR & CONTROLS                                      */}
      {/* ===================================================================== */}
      {queue.length > 0 && (
        <Card variant="default" className="border border-cream-border p-5 space-y-4 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-cream-border pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-maroon-800" />
                <h3 className="font-serif font-bold text-sm text-chocolate-900">
                  Staging Queue ({queue.length} of {MAX_STUDIO_BATCH_SIZE} slots)
                </h3>
              </div>
              <p className="text-xs text-chocolate-500 mt-0.5">
                {queueStats.completed} completed • {queueStats.uploading} uploading •{' '}
                {queueStats.selected} pending • {queueStats.failed} failed
              </p>
            </div>

            <div className="flex items-center gap-2">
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
                  Clear Finished
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={handleResetQueue}
                disabled={isProcessingQueue}
                className="text-xs"
              >
                Reset Queue
              </Button>

              <Button
                variant="primary"
                size="sm"
                icon={Play}
                onClick={handleStartBatchUpload}
                disabled={isProcessingQueue || queueStats.selected + queueStats.failed === 0}
              >
                {isProcessingQueue ? 'Uploading (Dual-Stream)...' : `Upload Batch (${queueStats.selected + queueStats.failed})`}
              </Button>
            </div>
          </div>

          {/* Overall Batch Progress */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-chocolate-700 font-medium">
              <span>Overall Batch Upload Progress</span>
              <span className="font-mono">{queueStats.percent}%</span>
            </div>
            <div className="h-2 w-full bg-stone-100 rounded-full overflow-hidden border border-stone-200">
              <div
                className="h-full bg-gradient-to-r from-maroon-800 to-gold-dark transition-all duration-300"
                style={{ width: `${queueStats.percent}%` }}
              />
            </div>
          </div>

          {/* Queue Item Cards */}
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
                  {/* Thumbnail */}
                  <div className="aspect-4/3 bg-stone-100 rounded-sm overflow-hidden relative border border-stone-200">
                    <img
                      src={item.previewUrl}
                      alt={item.file?.name}
                      className="w-full h-full object-cover"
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

                  {/* Info */}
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

                    {/* Progress bar per item */}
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
                            handleRetryItem(item.id);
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

      {/* ===================================================================== */}
      {/* 4. WORKSPACE: ACTIVE INSPECTOR & PERSISTED LIBRARY                    */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Active Inspector (Original Image & AI Cutout Canvas) */}
        <div className="lg:col-span-7 bg-white p-6 rounded-sm border border-cream-border space-y-4 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-cream-border pb-3">
            <div className="flex items-center gap-2">
              <Maximize2 className="h-5 w-5 text-maroon-800" />
              <h2 className="font-serif font-bold text-base text-chocolate-900">
                Active Studio Inspector
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {activeAsset && (
                <Badge
                  variant={STUDIO_STATUS_BADGE_VARIANTS[activeAsset.status] || 'gold'}
                  size="xs"
                >
                  {STUDIO_STATUS_LABELS[activeAsset.status] || activeAsset.status}
                </Badge>
              )}

              {/* View Mode Toggle when Cutout Exists */}
              {activeAsset?.processedUrl && (
                <div className="inline-flex rounded-sm bg-stone-100 p-0.5 border border-stone-200 text-xs">
                  <button
                    type="button"
                    onClick={() => setViewMode('side_by_side')}
                    className={`px-2 py-1 rounded-sm flex items-center gap-1 font-medium transition-colors ${
                      viewMode === 'side_by_side'
                        ? 'bg-white text-chocolate-900 shadow-2xs font-semibold'
                        : 'text-chocolate-600 hover:text-chocolate-900'
                    }`}
                    title="Compare Side-by-Side"
                  >
                    <Columns className="h-3 w-3" />
                    <span className="hidden sm:inline">Side-by-Side</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('cutout_only')}
                    className={`px-2 py-1 rounded-sm flex items-center gap-1 font-medium transition-colors ${
                      viewMode === 'cutout_only'
                        ? 'bg-white text-chocolate-900 shadow-2xs font-semibold'
                        : 'text-chocolate-600 hover:text-chocolate-900'
                    }`}
                    title="Transparent Cutout on Checkerboard"
                  >
                    <Layers className="h-3 w-3" />
                    <span className="hidden sm:inline">Cutout</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('original_only')}
                    className={`px-2 py-1 rounded-sm flex items-center gap-1 font-medium transition-colors ${
                      viewMode === 'original_only'
                        ? 'bg-white text-chocolate-900 shadow-2xs font-semibold'
                        : 'text-chocolate-600 hover:text-chocolate-900'
                    }`}
                    title="Original Photo"
                  >
                    <Eye className="h-3 w-3" />
                    <span className="hidden sm:inline">Original</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {activeAsset ? (
            <div className="space-y-4">
              {/* Canvas Display */}
              {activeAsset.processedUrl ? (
                <>
                  {viewMode === 'side_by_side' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Left: Original Photograph */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-sans font-semibold text-chocolate-700">
                          <span>Original Photograph</span>
                          <span className="text-[10px] text-chocolate-400 font-mono">Full Resolution</span>
                        </div>
                        <div className="bg-chocolate-950 p-3 rounded-sm border border-gold/40 flex items-center justify-center min-h-[300px] max-h-[380px] overflow-hidden relative">
                          <img
                            src={activeAsset.originalUrl || activeAsset.previewUrl}
                            alt="Original fabric photograph"
                            className="max-h-[340px] max-w-full object-contain rounded-xs shadow-md"
                          />
                        </div>
                      </div>

                      {/* Right: Transparent Cutout on Checkerboard Background */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-sans font-semibold text-maroon-800">
                          <span className="flex items-center gap-1">
                            <Sparkles className="h-3 w-3 text-gold" />
                            <span>AI Transparent Cutout</span>
                          </span>
                          <span className="text-[10px] text-emerald-700 font-mono font-bold">PNG / Alpha</span>
                        </div>
                        <div
                          style={{
                            backgroundImage: `
                              linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
                              linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
                              linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
                              linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)
                            `,
                            backgroundSize: '16px 16px',
                            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                            backgroundColor: '#f9fafb',
                          }}
                          className="p-3 rounded-sm border border-maroon-800/40 flex items-center justify-center min-h-[300px] max-h-[380px] overflow-hidden relative shadow-inner"
                        >
                          <img
                            src={activeAsset.processedUrl}
                            alt="Transparent cutout fabric"
                            className="max-h-[340px] max-w-full object-contain drop-shadow-md"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {viewMode === 'cutout_only' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-sans font-semibold text-maroon-800">
                        <span>Transparent Background Inspection Canvas</span>
                        <span className="text-[10px] text-chocolate-500 font-mono">Checkerboard Transparency Grid</span>
                      </div>
                      <div
                        style={{
                          backgroundImage: `
                            linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
                            linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
                            linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
                            linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)
                          `,
                          backgroundSize: '16px 16px',
                          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                          backgroundColor: '#f9fafb',
                        }}
                        className="p-6 rounded-sm border border-maroon-800/40 flex items-center justify-center min-h-[380px] max-h-[460px] overflow-hidden relative shadow-inner"
                      >
                        <img
                          src={activeAsset.processedUrl}
                          alt="Transparent cutout fabric"
                          className="max-h-[420px] max-w-full object-contain drop-shadow-lg"
                        />
                      </div>
                    </div>
                  )}

                  {viewMode === 'original_only' && (
                    <div className="bg-chocolate-950 p-4 rounded-sm border border-gold/40 flex flex-col items-center justify-center min-h-[340px] relative overflow-hidden">
                      <div className="relative z-10 max-h-[460px] flex items-center justify-center">
                        <img
                          src={activeAsset.originalUrl || activeAsset.previewUrl}
                          alt={activeAsset.fileName}
                          className="max-h-[420px] max-w-full object-contain rounded-sm shadow-2xl"
                        />
                      </div>
                    </div>
                  )}
                </>
              ) : (
                /* Unprocessed Original Canvas */
                <div className="space-y-3">
                  <div className="bg-chocolate-950 p-4 rounded-sm border border-gold/40 flex flex-col items-center justify-center min-h-[340px] relative overflow-hidden">
                    <div className="absolute inset-0 bg-radial from-chocolate-900/60 to-chocolate-950/95 pointer-events-none" />
                    <div className="relative z-10 max-h-[460px] flex items-center justify-center">
                      <img
                        src={activeAsset.originalUrl || activeAsset.previewUrl}
                        alt={activeAsset.fileName || activeAsset.file?.name}
                        className="max-h-[420px] max-w-full object-contain rounded-sm shadow-2xl"
                      />
                    </div>
                  </div>

                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-sm text-xs text-amber-900 flex items-start gap-2">
                    <Sparkles className="h-4 w-4 text-gold-dark shrink-0 mt-0.5" />
                    <p>
                      <strong>Original Photograph Staged:</strong> Click <strong>&quot;Remove Background with AI&quot;</strong> below
                      to generate an authentic transparent PNG cutout. The original photograph is preserved permanently
                      in Cloud Storage and will never be modified or overwritten.
                    </p>
                  </div>
                </div>
              )}

              {/* Progress Bar during AI Execution */}
              {isProcessingRemoval && (
                <div className="p-4 bg-maroon-50 border border-maroon-200 rounded-sm space-y-2 animate-fade-in">
                  <div className="flex items-center justify-between text-xs text-maroon-900 font-semibold">
                    <span className="flex items-center gap-1.5">
                      <RefreshCw className="h-3.5 w-3.5 animate-spin text-maroon-800" />
                      <span>{removalProgress.stage || 'Segmenting product foreground...'}</span>
                    </span>
                    <span>{removalProgress.percent}%</span>
                  </div>
                  <div className="w-full bg-maroon-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-maroon-800 h-2 rounded-full transition-all duration-200"
                      style={{ width: `${removalProgress.percent}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Fabric Detail Preservation & Quality Audit Callout */}
              {activeAsset.processedUrl && (
                <div
                  className={`p-3.5 rounded-sm border text-xs flex items-start gap-2.5 ${
                    activeAsset.edgeQuality?.requiresReview
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  }`}
                >
                  {activeAsset.edgeQuality?.requiresReview ? (
                    <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-0.5 flex-1">
                    <div className="font-semibold">
                      {activeAsset.edgeQuality?.requiresReview
                        ? 'Delicate Border Review Recommended'
                        : 'Fabric Preservation Verified'}
                    </div>
                    <p className="text-[11px] leading-relaxed opacity-90">
                      {activeAsset.edgeQuality?.requiresReview
                        ? activeAsset.edgeQuality.reason ||
                          'Delicate lace or fine boundary detected. Please inspect fabric edges closely before accepting.'
                        : 'Original fabric colour, embroidery stitching, zari threads, and printed patterns are 100% mathematically preserved without recolouring or AI redrawing.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Technical Specifications Chips */}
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
                    {activeAsset.processedUrl ? 'PNG (Transparent)' : activeAsset.fileType || 'image/jpeg'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-chocolate-500 block font-sans">Engine</span>
                  <span className="text-chocolate-900 font-sans">
                    {activeAsset.processedUrl ? 'ISNet ONNX' : 'Raw Staged'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-chocolate-500 block font-sans">Status</span>
                  <span className="text-chocolate-900 capitalize">
                    {STUDIO_STATUS_LABELS[activeAsset.status] || activeAsset.status}
                  </span>
                </div>
              </div>

              {/* Inspector Action Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-cream-border">
                {/* Left side actions: Delete & Close */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDeletingAsset(activeAsset)}
                    className="text-xs text-rose-700 hover:text-rose-900 flex items-center gap-1 font-semibold cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Asset</span>
                  </button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveAsset(null)}
                    className="text-xs"
                  >
                    Close
                  </Button>
                </div>

                {/* Right side actions: Background Removal, Accept, Reject, Download */}
                <div className="flex items-center gap-2">
                  {/* State 1: Staged / Waiting / Failed -> Remove Background Button */}
                  {(!activeAsset.processedUrl || activeAsset.status === STUDIO_STATUSES.WAITING || activeAsset.status === STUDIO_STATUSES.FAILED) && (
                    <Button
                      variant="primary"
                      size="sm"
                      icon={Wand2}
                      onClick={() => handleRemoveBackground(activeAsset)}
                      disabled={isProcessingRemoval}
                    >
                      {isProcessingRemoval ? 'Processing AI...' : 'Remove Background'}
                    </Button>
                  )}

                  {/* State 2: Processed (Pending Review) -> Accept, Reject, Retry, Download */}
                  {activeAsset.processedUrl && activeAsset.status === STUDIO_STATUSES.PROCESSED && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={RotateCcw}
                        onClick={() => handleRemoveBackground(activeAsset)}
                        disabled={isProcessingRemoval}
                        title="Re-run background removal"
                        className="text-xs"
                      >
                        Retry
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={X}
                        onClick={() => setRejectingCutoutAsset(activeAsset)}
                        className="text-amber-800 border-amber-300 hover:bg-amber-50 text-xs"
                      >
                        Reject
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={Check}
                        onClick={() => handleAcceptCutout(activeAsset.id)}
                        className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs"
                      >
                        Accept Cutout
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={Download}
                        onClick={() => handleDownloadCutout(activeAsset)}
                        className="text-xs"
                        title="Download transparent PNG"
                      >
                        PNG
                      </Button>
                    </>
                  )}

                  {/* State 3: Accepted */}
                  {activeAsset.status === STUDIO_STATUSES.ACCEPTED && (
                    <>
                      <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-sm border border-emerald-200">
                        <Check className="h-3.5 w-3.5" />
                        <span>Accepted</span>
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={RotateCcw}
                        onClick={() => handleRemoveBackground(activeAsset)}
                        disabled={isProcessingRemoval}
                        className="text-xs"
                      >
                        Re-run
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={Download}
                        onClick={() => handleDownloadCutout(activeAsset)}
                        className="text-xs"
                      >
                        Download PNG
                      </Button>
                    </>
                  )}

                  {/* State 4: Rejected */}
                  {activeAsset.status === STUDIO_STATUSES.REJECTED && (
                    <>
                      <span className="text-xs font-semibold text-rose-800 flex items-center gap-1 bg-rose-50 px-2.5 py-1 rounded-sm border border-rose-200">
                        <X className="h-3.5 w-3.5" />
                        <span>Rejected</span>
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={RotateCcw}
                        onClick={() => handleRemoveBackground(activeAsset)}
                        disabled={isProcessingRemoval}
                        className="text-xs"
                      >
                        Retry Removal
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-16 px-4 bg-stone-50 rounded-sm border border-dashed border-stone-300 space-y-2">
              <ImageIcon className="h-10 w-10 text-chocolate-400 mx-auto" />
              <div className="font-serif font-bold text-sm text-chocolate-900">
                No Photograph Selected for Inspection
              </div>
              <p className="text-xs text-chocolate-600 max-w-sm mx-auto">
                Select an image from the library below or upload new photographs above to preview side-by-side
                AI background separation.
              </p>
            </div>
          )}
        </div>

        {/* Right: Persisted Studio Library (Firestore + Storage) */}
        <div className="lg:col-span-5 bg-white p-6 rounded-sm border border-cream-border space-y-4 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-cream-border pb-3">
            <div>
              <div className="flex items-center gap-2">
                <FolderTree className="h-5 w-5 text-chocolate-800" />
                <h3 className="font-serif font-bold text-base text-chocolate-900">
                  Staged Studio Library
                </h3>
              </div>
              <span className="text-xs text-chocolate-500 font-mono">
                {libraryAssets.length} Staged Assets
              </span>
            </div>

            {/* Batch Background Removal for Waiting Assets */}
            {libraryAssets.some(
              (a) =>
                a.status === STUDIO_STATUSES.WAITING ||
                a.status === STUDIO_STATUSES.UPLOADED
            ) && (
              <Button
                variant="primary"
                size="sm"
                icon={Wand2}
                onClick={handleBatchBackgroundRemoval}
                disabled={isProcessingRemoval}
                className="text-xs"
              >
                {isProcessingRemoval ? 'Processing Batch...' : 'Process All Waiting'}
              </Button>
            )}
          </div>

          {/* Library Filter Pills */}
          <div className="flex flex-wrap gap-1.5 pb-1">
            {[
              { id: 'all', label: 'All', count: libraryAssets.length },
              {
                id: STUDIO_STATUSES.WAITING,
                label: 'Waiting',
                count: libraryAssets.filter(
                  (a) => a.status === STUDIO_STATUSES.WAITING || a.status === STUDIO_STATUSES.UPLOADED
                ).length,
              },
              {
                id: STUDIO_STATUSES.PROCESSED,
                label: 'Review',
                count: libraryAssets.filter((a) => a.status === STUDIO_STATUSES.PROCESSED).length,
              },
              {
                id: STUDIO_STATUSES.ACCEPTED,
                label: 'Accepted',
                count: libraryAssets.filter((a) => a.status === STUDIO_STATUSES.ACCEPTED).length,
              },
              {
                id: STUDIO_STATUSES.REJECTED,
                label: 'Rejected',
                count: libraryAssets.filter((a) => a.status === STUDIO_STATUSES.REJECTED).length,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLibraryFilter(tab.id)}
                className={`px-2.5 py-1 rounded-sm text-xs font-medium transition-colors cursor-pointer ${
                  libraryFilter === tab.id
                    ? 'bg-chocolate-900 text-ivory font-semibold shadow-2xs'
                    : 'bg-stone-100 text-chocolate-700 hover:bg-cream hover:text-chocolate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="ml-1 opacity-70 text-[10px]">({tab.count})</span>
              </button>
            ))}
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

          {!loadingLibrary && libraryAssets.length === 0 && (
            <div className="text-center py-10 px-4 bg-stone-50 rounded-sm border border-stone-200 space-y-2">
              <FolderTree className="h-8 w-8 text-chocolate-400 mx-auto" />
              <div className="font-serif font-bold text-xs text-chocolate-900">
                No Staged Assets in {selectedBusiness === 'tailoring' ? 'Tailoring Home' : 'Fabric Home'}
              </div>
              <p className="text-[11px] text-chocolate-600 max-w-xs mx-auto">
                Upload raw product photographs above. Staged items persist in Firebase Storage and Firestore.
              </p>
            </div>
          )}

          {!loadingLibrary && libraryAssets.length > 0 && (
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {libraryAssets
                .filter((asset) => {
                  if (libraryFilter === 'all') return true;
                  if (libraryFilter === STUDIO_STATUSES.WAITING) {
                    return (
                      asset.status === STUDIO_STATUSES.WAITING ||
                      asset.status === STUDIO_STATUSES.UPLOADED
                    );
                  }
                  return asset.status === libraryFilter;
                })
                .map((asset) => {
                  const isSelected = activeAsset?.id === asset.id;
                  const statusLabel = STUDIO_STATUS_LABELS[asset.status] || asset.status;
                  const badgeVariant = STUDIO_STATUS_BADGE_VARIANTS[asset.status] || 'neutral';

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
                        {/* Thumbnail: displays cutout on checkerboard if processed! */}
                        <div
                          style={
                            asset.processedUrl
                              ? {
                                  backgroundImage: `
                                    linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
                                    linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
                                    linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
                                    linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)
                                  `,
                                  backgroundSize: '8px 8px',
                                  backgroundColor: '#f9fafb',
                                }
                              : {}
                          }
                          className="h-11 w-11 rounded-sm bg-stone-200 overflow-hidden shrink-0 border border-stone-300 flex items-center justify-center relative"
                        >
                          {asset.processedUrl ? (
                            <img
                              src={asset.processedUrl}
                              alt={asset.fileName}
                              className="w-full h-full object-contain"
                              loading="lazy"
                            />
                          ) : asset.originalUrl ? (
                            <img
                              src={asset.originalUrl}
                              alt={asset.fileName}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-chocolate-400">
                              <ImageIcon className="h-4 w-4" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-chocolate-900 truncate" title={asset.fileName}>
                            {asset.fileName}
                          </div>
                          <div className="text-[10px] text-chocolate-500 font-mono">
                            {((asset.fileSize || 0) / (1024 * 1024)).toFixed(2)} MB • {asset.business}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={badgeVariant} size="xs">
                          {statusLabel}
                        </Badge>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingAsset(asset);
                          }}
                          className="p-1 rounded text-chocolate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Delete Asset"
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

      {/* ===================================================================== */}
      {/* 5. DELETE ASSET CONFIRMATION MODAL                                    */}
      {/* ===================================================================== */}
      {deletingAsset && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-chocolate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="bg-white rounded-sm border border-rose-300 shadow-2xl max-w-md w-full p-6 space-y-4 animate-scale-up">
            <div className="flex items-center gap-3 text-rose-700">
              <div className="h-10 w-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-base text-chocolate-900">
                  Delete Studio Asset?
                </h3>
                <p className="text-xs text-rose-600 font-sans">
                  This original photograph will be permanently removed from Storage.
                </p>
              </div>
            </div>

            <p className="text-xs text-chocolate-700 leading-relaxed bg-cream p-3 rounded-sm border border-cream-border">
              Are you sure you want to permanently delete{' '}
              <strong>{deletingAsset.fileName || deletingAsset.file?.name}</strong>?
              Both the Firestore database record and the Firebase Storage binary file will be removed cleanly.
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
                {isDeleting ? 'Deleting...' : 'Delete Permanently'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 6. REJECT CUTOUT CONFIRMATION MODAL                                   */}
      {/* ===================================================================== */}
      {rejectingCutoutAsset && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-chocolate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="bg-white rounded-sm border border-amber-300 shadow-2xl max-w-md w-full p-6 space-y-4 animate-scale-up">
            <div className="flex items-center gap-3 text-amber-800">
              <div className="h-10 w-10 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5 text-amber-700" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-base text-chocolate-900">
                  Reject Transparent Cutout
                </h3>
                <p className="text-xs text-amber-700 font-sans">
                  Mark cutout as rejected without altering the original photograph.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-chocolate-800 block">
                Administrative Rejection Reason (Optional):
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g., Delicate lace border was slightly feathered, needs re-processing..."
                rows={3}
                className="w-full text-xs p-2.5 rounded-sm border border-stone-300 focus:outline-hidden focus:border-maroon-800 focus:ring-1 focus:ring-maroon-800 font-sans resize-none"
              />
              <p className="text-[11px] text-chocolate-500">
                The original raw image remains permanently safely preserved in Firebase Storage and can be retried at any time.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setRejectingCutoutAsset(null);
                  setRejectionReason('');
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleRejectCutoutConfirm}
                className="bg-amber-800 hover:bg-amber-900 text-white text-xs"
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminImageStudioPage;
