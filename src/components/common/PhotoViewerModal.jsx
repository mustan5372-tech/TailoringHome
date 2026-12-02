import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  CameraOff,
  RefreshCw,
  MessageCircle,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import { Badge } from './Badge';
import { Button } from './Button';
import { getCatalogueItemPhotos } from '../../utils/cataloguePhotos';

// Session cache tracking successfully loaded Firebase Storage URLs
// Avoids showing unnecessary reload spinners when revisiting cached images
const loadedPhotoCache = new Set();

/**
 * Inner keyed modal content so opening a new item resets index/zoom cleanly
 * without cascading state updates inside effects.
 */
const PhotoViewerContent = ({ item, onClose, inquiryHref }) => {
  const photos = useMemo(() => getCatalogueItemPhotos(item), [item]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [loadedTick, setLoadedTick] = useState(0);
  const [erroredKey, setErroredKey] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  const activePhoto = photos[currentIndex] || null;
  const activeKey = activePhoto ? `${activePhoto.url}_${retryCount}` : '';
  const hasError = Boolean(activeKey) && erroredKey === activeKey;
  const isCached = Boolean(activePhoto?.url) && loadedPhotoCache.has(activePhoto.url);
  // Referencing loadedTick forces re-evaluation right after onLoad caches the URL
  const isLoading = Boolean(activePhoto?.url) && !isCached && !hasError && loadedTick >= 0;

  // Prevent background page scrolling while open and restore cleanly on unmount
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow || '';
    };
  }, []);

  const handlePrev = useCallback(() => {
    if (photos.length <= 1) return;
    setZoomLevel(1);
    setCurrentIndex((prev) => (prev === 0 ? photos.length - 1 : prev - 1));
  }, [photos.length]);

  const handleNext = useCallback(() => {
    if (photos.length <= 1) return;
    setZoomLevel(1);
    setCurrentIndex((prev) => (prev === photos.length - 1 ? 0 : prev + 1));
  }, [photos.length]);

  // Keyboard navigation: Escape closes, Left/Right switches photos
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, handlePrev, handleNext]);

  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(2.5, Number((prev + 0.5).toFixed(2))));
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => Math.max(1, Number((prev - 0.5).toFixed(2))));
  };

  const handleResetZoom = () => {
    setZoomLevel(1);
  };

  const handleImageToggleZoom = () => {
    setZoomLevel((prev) => (prev > 1 ? 1 : 1.75));
  };

  const displayTitle = item.title || item.name || 'Boutique Item';
  const categoryLabel = item.categoryLabel || item.subcategory || item.badge || 'Catalogue';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photograph viewer for ${displayTitle}`}
      className="fixed inset-0 z-50 bg-forest-950/92 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 lg:p-8 animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-5xl bg-ivory rounded-none sm:rounded-sm border-0 sm:border sm:border-gold/40 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Control Bar */}
        <div className="bg-forest-900 text-ivory px-4 sm:px-6 py-3.5 border-b border-gold/30 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-widest text-gold-light font-semibold font-sans truncate">
                {categoryLabel}
              </span>
              {photos.length > 1 && (
                <span className="text-[10px] font-mono bg-forest-950/70 text-gold-light px-2 py-0.5 rounded-sm border border-gold/30">
                  Photo {currentIndex + 1} of {photos.length}
                </span>
              )}
            </div>
            <h2 className="font-serif font-bold text-base sm:text-lg text-ivory truncate leading-tight mt-0.5">
              {displayTitle}
            </h2>
          </div>

          {/* Zoom + Prominent Close Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {activePhoto && !hasError && (
              <div className="flex items-center gap-1 bg-forest-950/60 border border-gold/30 rounded-sm p-1">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoomLevel <= 1}
                  aria-label="Zoom out"
                  title="Zoom out"
                  className="p-1.5 rounded-xs text-ivory/90 hover:text-gold-light hover:bg-forest-800 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="text-[11px] font-mono text-gold-light min-w-[38px] text-center select-none">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoomLevel >= 2.5}
                  aria-label="Zoom in"
                  title="Zoom in"
                  className="p-1.5 rounded-xs text-ivory/90 hover:text-gold-light hover:bg-forest-800 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                {zoomLevel > 1 && (
                  <button
                    type="button"
                    onClick={handleResetZoom}
                    aria-label="Reset zoom"
                    title="Reset zoom to fit"
                    className="p-1.5 rounded-xs text-ivory/80 hover:text-gold-light hover:bg-forest-800 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo viewer"
              title="Close (Esc)"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-gold text-chocolate-950 hover:bg-gold-light font-semibold text-xs transition-colors shadow-xs cursor-pointer"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Main Photograph Stage */}
        <div className="relative flex-1 bg-chocolate-950/95 min-h-[300px] sm:min-h-[440px] flex flex-col overflow-hidden">
          {!activePhoto ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
              <div className="h-16 w-16 rounded-full bg-forest-900/70 border border-gold/30 flex items-center justify-center text-gold-light">
                <CameraOff className="h-7 w-7" />
              </div>
              <div className="space-y-2 max-w-md">
                <Badge variant="gold" size="xs" icon={Sparkles}>
                  Authentic Photography Notice
                </Badge>
                <h3 className="font-serif font-bold text-xl text-ivory">
                  No Photograph Uploaded Yet
                </h3>
                <p className="text-xs sm:text-sm text-cream/80 font-sans leading-relaxed">
                  We preserve genuine product and fabric representation without stock substitutions.
                  Original workshop photography for <strong>{displayTitle}</strong> is not yet uploaded,
                  or swatches can be inspected in person at our showroom.
                </p>
              </div>
              {inquiryHref && (
                <Button
                  href={inquiryHref}
                  variant="gold"
                  size="sm"
                  icon={MessageCircle}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Request Swatch / Workshop Photo on WhatsApp
                </Button>
              )}
            </div>
          ) : hasError ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
              <div className="h-16 w-16 rounded-full bg-rose-950/60 border border-rose-400/30 flex items-center justify-center text-rose-200">
                <ImageIcon className="h-7 w-7" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="font-serif font-bold text-lg text-ivory">
                  Photograph Temporarily Unavailable
                </h3>
                <p className="text-xs text-cream/75 font-sans">
                  Unable to load the original image file from storage. Please check your connection and try again.
                </p>
              </div>
              <Button
                type="button"
                variant="gold"
                size="sm"
                icon={RefreshCw}
                onClick={() => {
                  setErroredKey(null);
                  setRetryCount((c) => c + 1);
                }}
              >
                Retry Loading Photo
              </Button>
            </div>
          ) : (
            <div
              className={`flex-1 w-full h-full overflow-auto p-3 sm:p-6 ${
                zoomLevel === 1 ? 'flex items-center justify-center' : 'block text-center'
              }`}
            >
              {isLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-chocolate-950/80 z-20 pointer-events-none">
                  <RefreshCw className="h-7 w-7 text-gold animate-spin" />
                  <span className="text-xs font-sans text-gold-light tracking-wide">
                    Loading original photograph...
                  </span>
                </div>
              )}

              <img
                key={activeKey}
                src={activePhoto.url}
                alt={`${displayTitle} — authentic boutique photograph ${currentIndex + 1}`}
                onClick={handleImageToggleZoom}
                onLoad={() => {
                  loadedPhotoCache.add(activePhoto.url);
                  setLoadedTick((t) => t + 1);
                }}
                onError={() => {
                  setErroredKey(activeKey);
                }}
                style={
                  zoomLevel === 1
                    ? { maxHeight: '68vh', maxWidth: '100%' }
                    : {
                        height: `${Math.round(zoomLevel * 65)}vh`,
                        width: 'auto',
                        maxWidth: 'none',
                        maxHeight: 'none',
                      }
                }
                className={`object-contain rounded-xs shadow-2xl mx-auto select-none transition-all duration-200 ${
                  zoomLevel > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
                } ${isLoading ? 'opacity-0' : 'opacity-100'}`}
              />
            </div>
          )}

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous photograph"
                className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-30 h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-forest-950/80 hover:bg-forest-800 text-ivory border border-gold/40 flex items-center justify-center transition-colors shadow-lg cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next photograph"
                className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-30 h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-forest-950/80 hover:bg-forest-800 text-ivory border border-gold/40 flex items-center justify-center transition-colors shadow-lg cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {/* Bottom Details & Inquiry Footer */}
        <div className="bg-ivory px-4 sm:px-6 py-3.5 border-t border-cream-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-chocolate-700 font-sans">
              {item.weave && (
                <span>
                  <strong className="text-forest-900">Weave:</strong> {item.weave}
                </span>
              )}
              {item.origin && (
                <span>
                  • <strong className="text-forest-900">Origin:</strong> {item.origin}
                </span>
              )}
              {!item.weave && !item.origin && item.description && (
                <p className="text-xs text-chocolate-600 line-clamp-1">{item.description}</p>
              )}
            </div>
            <p className="text-[11px] text-chocolate-500 font-sans">
              Unaltered original photograph • Tap or use + / - to zoom
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {photos.length > 1 && (
              <div className="flex items-center gap-1 mr-2">
                {photos.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setZoomLevel(1);
                      setCurrentIndex(idx);
                    }}
                    aria-label={`View photo ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === currentIndex
                        ? 'w-5 bg-forest-800'
                        : 'w-2 bg-chocolate-300 hover:bg-gold-dark'
                    }`}
                  />
                ))}
              </div>
            )}

            {inquiryHref && (
              <Button
                href={inquiryHref}
                variant="gold"
                size="sm"
                icon={MessageCircle}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs"
              >
                Inquire on WhatsApp
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * PhotoViewerModal
 *
 * Customer-facing on-demand photograph viewer / lightbox.
 * Mounts and loads raw Firebase Storage images strictly on click.
 */
export const PhotoViewerModal = ({
  isOpen,
  item,
  onClose,
  inquiryHref = null,
}) => {
  if (!isOpen || !item) return null;

  return (
    <PhotoViewerContent
      key={item.id || item.title || 'viewer'}
      item={item}
      onClose={onClose}
      inquiryHref={inquiryHref}
    />
  );
};

export default PhotoViewerModal;
