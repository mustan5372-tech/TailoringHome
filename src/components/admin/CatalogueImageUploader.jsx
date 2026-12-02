import React, { useState, useRef } from 'react';
import {
  Upload,
  Image as ImageIcon,
  Trash2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  RotateCcw,
} from 'lucide-react';

import {
  MAX_IMAGE_FILE_SIZE_MB,
  ALLOWED_IMAGE_EXTENSIONS,
  validateImageFile,
} from '../../services/firebase/storage.service';

/**
 * CatalogueImageUploader
 *
 * Boutique image uploader & manager supporting:
 * - Drag-and-drop & click-to-browse.
 * - Client-side validation: formats (JPG, JPEG, PNG, WebP) and size (<= 5 MB).
 * - Immediate client-side preview before saving (preserved intact if upload fails).
 * - Live upload progress, clear "Uploading..." / "Upload complete" states, cancellation, and retry.
 */
export const CatalogueImageUploader = ({
  currentImageUrl = null,
  currentStoragePath = null,
  selectedFile = null,
  previewUrl = null,
  onFileSelect,
  onClearSelected,
  onMarkRemove,
  isMarkedForRemoval = false,
  uploadProgress = null,
  isUploading = false,
  uploadStatus = 'idle', // 'idle' | 'uploading' | 'completed' | 'error'
  uploadError = null,
  onRetry = null,
  onCancelUpload = null,
  disabled = false,
  className = '',
}) => {
  const fileInputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [validationError, setValidationError] = useState(null);

  const handleFileChange = (file) => {
    setValidationError(null);
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setValidationError(validation.error);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    onFileSelect(file, objectUrl);
  };

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileChange(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClear = () => {
    setValidationError(null);
    onClearSelected?.();
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || isUploading) return;
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (disabled || isUploading) return;

    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileChange(file);
    }
  };

  const openFilePicker = () => {
    if (disabled || isUploading) return;
    fileInputRef.current?.click();
  };

  const activeUploading = isUploading || uploadStatus === 'uploading';
  const isCompleted = !activeUploading && uploadStatus === 'completed';
  const displayError = validationError || uploadError;

  const displayImage = selectedFile
    ? previewUrl
    : !isMarkedForRemoval && currentImageUrl
    ? currentImageUrl
    : null;

  return (
    <div className={`space-y-3 ${className}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_IMAGE_EXTENSIONS.join(',')}
        onChange={handleInputChange}
        disabled={disabled || activeUploading}
        className="hidden"
        aria-label="Upload catalogue offering photograph"
      />

      {/* 1. Active Image Display & Management Strip */}
      {displayImage ? (
        <div className="relative border border-cream-border rounded-sm bg-white overflow-hidden shadow-2xs">
          <div className="p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            {/* Thumbnail Preview */}
            <div className="relative h-24 w-28 sm:h-24 sm:w-32 rounded-xs overflow-hidden bg-stone-100 border border-cream-border shrink-0">
              <img
                src={displayImage}
                alt="Selected preview"
                className="h-full w-full object-contain bg-stone-50"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
              {selectedFile && !isCompleted && (
                <span className="absolute bottom-1 left-1 right-1 text-center bg-gold text-chocolate-950 font-semibold text-[9px] uppercase tracking-wider py-0.5 rounded-2xs shadow-xs">
                  {activeUploading ? 'Uploading' : 'Selected'}
                </span>
              )}
            </div>

            {/* Image Metadata & Lifecycle Status */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                {activeUploading ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    <RefreshCw className="h-3 w-3 animate-spin text-amber-700" />
                    Uploading...
                  </span>
                ) : isCompleted ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    <CheckCircle2 className="h-3 w-3" />
                    Upload complete
                  </span>
                ) : selectedFile ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    <CheckCircle2 className="h-3 w-3" />
                    Ready to Upload
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-chocolate-700 bg-cream/70 px-2 py-0.5 rounded border border-cream-border">
                    <ImageIcon className="h-3 w-3 text-gold-dark" />
                    Active Catalogue Image
                  </span>
                )}
              </div>

              <p className="text-xs text-chocolate-900 font-medium truncate">
                {selectedFile ? selectedFile.name : 'Current Photo'}
              </p>

              <p className="text-[11px] text-chocolate-500 font-sans mt-0.5">
                {selectedFile
                  ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • ${selectedFile.type || 'image'}`
                  : currentStoragePath
                  ? `Storage: ${currentStoragePath.split('/').pop()}`
                  : 'Referenced Image'}
              </p>

              {/* Real-time Upload Progress Bar */}
              {activeUploading && (
                <div className="mt-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-medium text-chocolate-700">
                    <span className="flex items-center gap-1">
                      <RefreshCw className="h-3 w-3 animate-spin text-gold-dark" />
                      Uploading...
                    </span>
                    <div className="flex items-center gap-2">
                      <span>{uploadProgress || 0}%</span>
                      {onCancelUpload && (
                        <button
                          type="button"
                          onClick={onCancelUpload}
                          className="text-red-700 hover:underline font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="w-full bg-stone-200 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-gold-dark h-1.5 transition-all duration-300 ease-out"
                      style={{ width: `${uploadProgress || 0}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            {!activeUploading && (
              <div className="flex sm:flex-col items-center gap-2 shrink-0 self-end sm:self-center w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-cream-border">
                <button
                  type="button"
                  onClick={openFilePicker}
                  disabled={disabled}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xs text-xs font-sans font-medium text-chocolate-800 bg-cream hover:bg-gold/20 border border-cream-border hover:border-gold transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-gold-dark" />
                  <span>Replace Photo</span>
                </button>

                {selectedFile ? (
                  <button
                    type="button"
                    onClick={handleClear}
                    disabled={disabled}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xs text-xs font-sans font-medium text-chocolate-600 hover:text-red-700 hover:bg-red-50 border border-transparent transition-colors cursor-pointer"
                    title="Clear selected file"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>
                ) : (
                  onMarkRemove && (
                    <button
                      type="button"
                      onClick={onMarkRemove}
                      disabled={disabled}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xs text-xs font-sans font-medium text-red-700 bg-red-50 hover:bg-red-100/80 border border-red-200 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove Photo</span>
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* 2. Drag & Drop Upload Zone */
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={openFilePicker}
          className={`border-2 border-dashed rounded-sm p-6 text-center cursor-pointer transition-all duration-200 ${
            dragActive
              ? 'border-gold bg-amber-50/80 ring-2 ring-gold/20 scale-[0.99]'
              : 'border-cream-border hover:border-gold bg-cream/30 hover:bg-cream/60'
          } ${disabled || activeUploading ? 'opacity-60 cursor-not-allowed' : ''}`}
        >
          <div className="flex flex-col items-center justify-center space-y-2">
            <div className="h-10 w-10 rounded-full bg-cream border border-gold/30 flex items-center justify-center text-gold-dark shadow-2xs">
              <Upload className="h-5 w-5" />
            </div>

            <div>
              <p className="text-xs font-serif font-bold text-chocolate-900">
                Click to upload offering photograph
              </p>
              <p className="text-[11px] text-chocolate-600 font-sans mt-0.5">
                or drag and drop your image file here
              </p>
            </div>

            <div className="pt-2 text-[10px] text-chocolate-500 font-sans flex items-center justify-center gap-2">
              <span className="px-1.5 py-0.5 bg-white rounded border border-cream-border">
                JPG, PNG, WebP
              </span>
              <span>•</span>
              <span>Max {MAX_IMAGE_FILE_SIZE_MB} MB</span>
            </div>
          </div>
        </div>
      )}

      {/* Marked for Removal Warning Notice */}
      {isMarkedForRemoval && !selectedFile && (
        <div className="bg-amber-50 border border-amber-200 rounded-sm p-3 text-xs text-chocolate-800 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-chocolate-900">
                Image marked for removal upon saving
              </p>
              <p className="text-[11px] text-chocolate-600 mt-0.5">
                The storage file will be deleted when you save changes.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openFilePicker}
            className="text-xs font-semibold text-gold-dark hover:underline cursor-pointer shrink-0"
          >
            Upload Replacement
          </button>
        </div>
      )}

      {/* Validation / Upload Error Message with Retry */}
      {displayError && (
        <div className="bg-red-50 border border-red-200 rounded-sm p-3 text-xs text-red-800 flex items-start gap-2 animate-fadeIn">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1.5">
            <div>
              <span className="font-semibold block">
                {validationError ? 'Invalid File Selection:' : 'Upload Failed:'}
              </span>
              <span>{displayError}</span>
            </div>
            {!validationError && onRetry && selectedFile && !activeUploading && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xs bg-red-700 hover:bg-red-800 text-white text-[11px] font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Retry Upload</span>
              </button>
            )}
          </div>
          {validationError && (
            <button
              type="button"
              onClick={() => setValidationError(null)}
              className="text-red-500 hover:text-red-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default CatalogueImageUploader;
