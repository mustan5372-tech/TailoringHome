import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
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
  Share2,
  Check,
  Search,
  Bookmark,
} from 'lucide-react';
import { Badge } from './Badge';
import { Button } from './Button';
import { getCatalogueItemPhotos } from '../../utils/cataloguePhotos';
import { useShortlist } from '../../context/useShortlist';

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
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [loupeActive, setLoupeActive] = useState(false);
  const [loupePos, setLoupePos] = useState(null);
  const [loadedTick, setLoadedTick] = useState(0);
  const [erroredKey, setErroredKey] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  const { isShortlisted, toggleShortlist } = useShortlist();
  const inferredBusiness =
    item?.business === 'fabric' ||
    Boolean(item?.weave) ||
    Boolean(item?.origin) ||
    String(inquiryHref || '').includes('9753978052')
      ? 'fabric'
      : 'tailoring';
  const isSaved = item?.id ? isShortlisted(item.id, inferredBusiness) : false;

  const touchSwipeStartRef = useRef(null);
  const panStartRef = useRef(null);
  const didDragRef = useRef(false);
  const imgRef = useRef(null);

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
    setPanOffset({ x: 0, y: 0 });
    setLoupePos(null);
    setCurrentIndex((prev) => (prev === 0 ? photos.length - 1 : prev - 1));
  }, [photos.length]);

  const handleNext = useCallback(() => {
    if (photos.length <= 1) return;
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
    setLoupePos(null);
    setCurrentIndex((prev) => (prev === photos.length - 1 ? 0 : prev + 1));
  }, [photos.length]);

  const handleZoomIn = useCallback(() => {
    setLoupeActive(false);
    setLoupePos(null);
    setZoomLevel((prev) => Math.min(2.5, Number((prev + 0.5).toFixed(2))));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoomLevel((prev) => {
      const next = Math.max(1, Number((prev - 0.5).toFixed(2)));
      if (next <= 1) {
        setPanOffset({ x: 0, y: 0 });
      }
      return next;
    });
  }, []);

  const handleResetZoom = useCallback(() => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  }, []);

  // Keyboard navigation: Escape closes, Left/Right switches photos, +/-/0 controls zoom
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        handleResetZoom();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, handlePrev, handleNext, handleZoomIn, handleZoomOut, handleResetZoom]);

  const handleToggleLoupe = () => {
    setLoupeActive((prev) => {
      const next = !prev;
      if (next) {
        setZoomLevel(1);
        setPanOffset({ x: 0, y: 0 });
      }
      setLoupePos(null);
      return next;
    });
  };

  const updateLoupePosition = (clientX, clientY) => {
    const rect = imgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
      setLoupePos(null);
      return;
    }
    setLoupePos({ x, y, width: rect.width, height: rect.height });
  };

  const handleImageToggleZoom = () => {
    if (loupeActive) return;
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    setZoomLevel((prev) => {
      if (prev > 1) {
        setPanOffset({ x: 0, y: 0 });
        return 1;
      }
      return 1.75;
    });
  };

  const handleStageMouseDown = (e) => {
    if (loupeActive || zoomLevel <= 1) return;
    e.preventDefault();
    didDragRef.current = false;
    setIsDragging(true);
    panStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: panOffset.x,
      originY: panOffset.y,
    };
  };

  const handleStageMouseMove = (e) => {
    if (loupeActive) {
      updateLoupePosition(e.clientX, e.clientY);
      return;
    }
    if (!panStartRef.current || zoomLevel <= 1) return;
    const dx = e.clientX - panStartRef.current.startX;
    const dy = e.clientY - panStartRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      didDragRef.current = true;
    }
    setPanOffset({
      x: panStartRef.current.originX + dx,
      y: panStartRef.current.originY + dy,
    });
  };

  const handleStageMouseUp = () => {
    panStartRef.current = null;
    setIsDragging(false);
  };

  const handleStageTouchStart = (e) => {
    const touch = e.touches?.[0];
    if (!touch) return;
    if (loupeActive) {
      updateLoupePosition(touch.clientX, touch.clientY);
      return;
    }
    if (zoomLevel > 1) {
      didDragRef.current = false;
      panStartRef.current = {
        startX: touch.clientX,
        startY: touch.clientY,
        originX: panOffset.x,
        originY: panOffset.y,
      };
    } else if (photos.length > 1) {
      touchSwipeStartRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  const handleStageTouchMove = (e) => {
    const touch = e.touches?.[0];
    if (!touch) return;
    if (loupeActive) {
      updateLoupePosition(touch.clientX, touch.clientY);
      return;
    }
    if (!panStartRef.current || zoomLevel <= 1) return;
    const dx = touch.clientX - panStartRef.current.startX;
    const dy = touch.clientY - panStartRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      didDragRef.current = true;
    }
    setPanOffset({
      x: panStartRef.current.originX + dx,
      y: panStartRef.current.originY + dy,
    });
  };

  const handleStageTouchEnd = (e) => {
    panStartRef.current = null;
    if (loupeActive) {
      setLoupePos(null);
      return;
    }
    if (zoomLevel <= 1 && touchSwipeStartRef.current && photos.length > 1) {
      const touch = e.changedTouches?.[0];
      if (touch) {
        const dx = touch.clientX - touchSwipeStartRef.current.x;
        const dy = touch.clientY - touchSwipeStartRef.current.y;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
          if (dx < 0) handleNext();
          else handlePrev();
        }
      }
    }
    touchSwipeStartRef.current = null;
  };

  const handleCopyItemLink = async () => {
    if (typeof window === 'undefined' || !item?.id) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?item=${encodeURIComponent(item.id)}`;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Ignore clipboard failures cleanly
    }
  };

  const displayTitle = item.title || item.name || 'Boutique Item';
  const categoryLabel = item.categoryLabel || item.subcategory || item.badge || 'Catalogue';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photograph viewer for ${displayTitle}`}
      className="fixed inset-0 z-50 bg-forest-950/92 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 lg:p-8 animate-modal-backdrop"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-5xl bg-ivory rounded-none sm:rounded-2xl border-0 sm:border sm:border-gold/45 shadow-[0_28px_64px_-16px_rgba(9,27,19,0.65)] flex flex-col overflow-hidden animate-modal-panel"
      >
        {/* Top Control Bar */}
        <div className="boutique-glass-forest text-ivory px-4 sm:px-6 py-3.5 border-b border-gold/30 flex items-center justify-between gap-3 shrink-0 rounded-none border-x-0 border-t-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-widest text-gold-light font-semibold font-sans truncate">
                {categoryLabel}
              </span>
              {photos.length > 1 && (
                <span className="text-[10px] font-mono bg-forest-950/75 text-gold-light px-2.5 py-0.5 rounded-md border border-gold/30">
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
              <>
                <button
                  type="button"
                  onClick={handleToggleLoupe}
                  aria-pressed={loupeActive}
                  aria-label="Toggle Tailor Loupe Magnifier"
                  title="Inspect weave & stitching detail (2.2x Loupe)"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    loupeActive
                      ? 'bg-gold text-chocolate-950 border-gold-light font-semibold shadow-xs'
                      : 'boutique-glass-control text-ivory/95 hover:text-gold-light hover:bg-forest-800/80'
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{loupeActive ? 'Loupe On' : 'Loupe'}</span>
                </button>

                <div className="flex items-center gap-1 boutique-glass-control rounded-lg p-1">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoomLevel <= 1}
                  aria-label="Zoom out"
                  title="Zoom out"
                  className="p-1.5 rounded-md text-ivory/90 hover:text-gold-light hover:bg-forest-800 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="text-[11px] font-mono text-gold-light min-w-[38px] text-center select-none tabular-nums">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoomLevel >= 2.5}
                  aria-label="Zoom in"
                  title="Zoom in"
                  className="p-1.5 rounded-md text-ivory/90 hover:text-gold-light hover:bg-forest-800 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                {zoomLevel > 1 && (
                  <button
                    type="button"
                    onClick={handleResetZoom}
                    aria-label="Reset zoom"
                    title="Reset zoom to fit"
                    className="p-1.5 rounded-md text-ivory/80 hover:text-gold-light hover:bg-forest-800 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo viewer"
              title="Close (Esc)"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gold/95 hover:bg-gold-light text-chocolate-950 font-semibold text-xs transition-all border border-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] cursor-pointer"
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
              <div className="h-16 w-16 rounded-xl bg-forest-900 border border-gold/35 flex items-center justify-center text-gold-light shadow-sm">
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
              <div className="h-16 w-16 rounded-xl bg-rose-950/75 border border-rose-400/35 flex items-center justify-center text-rose-200">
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
              onMouseDown={handleStageMouseDown}
              onMouseMove={handleStageMouseMove}
              onMouseUp={handleStageMouseUp}
              onMouseLeave={() => {
                handleStageMouseUp();
                setLoupePos(null);
              }}
              onTouchStart={handleStageTouchStart}
              onTouchMove={handleStageTouchMove}
              onTouchEnd={handleStageTouchEnd}
              className={`flex-1 w-full h-full overflow-hidden p-3 sm:p-6 flex items-center justify-center ${
                loupeActive
                  ? 'cursor-crosshair'
                  : zoomLevel > 1
                  ? isDragging
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : ''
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

              <div className="relative inline-flex items-center justify-center max-w-full max-h-[68vh]">
                <img
                  ref={imgRef}
                  key={activeKey}
                  src={activePhoto.url}
                  alt={`${displayTitle} — authentic boutique photograph ${currentIndex + 1}`}
                  onClick={handleImageToggleZoom}
                  draggable={false}
                  onLoad={() => {
                    loadedPhotoCache.add(activePhoto.url);
                    setLoadedTick((t) => t + 1);
                  }}
                  onError={() => {
                    setErroredKey(activeKey);
                  }}
                  style={{
                    maxHeight: '68vh',
                    maxWidth: '100%',
                    transform: `translate3d(${panOffset.x}px, ${panOffset.y}px, 0) scale(${zoomLevel})`,
                    transition: isDragging ? 'none' : 'transform 200ms ease-out, opacity 220ms ease-out',
                  }}
                  className={`object-contain rounded-xs shadow-2xl mx-auto select-none animate-photo-fade ${
                    !loupeActive && zoomLevel === 1 ? 'cursor-zoom-in' : ''
                  } ${isLoading ? 'opacity-0' : 'opacity-100'}`}
                />

                {loupeActive && loupePos && !isLoading && (
                  <div
                    aria-hidden="true"
                    data-testid="tailor-loupe-lens"
                    className="pointer-events-none absolute rounded-full border-2 border-gold shadow-2xl ring-2 ring-forest-950/70 z-30 flex items-center justify-center"
                    style={{
                      width: '148px',
                      height: '148px',
                      left: `${loupePos.x - 74}px`,
                      top: `${loupePos.y - 74}px`,
                      backgroundImage: `url("${activePhoto.url}")`,
                      backgroundRepeat: 'no-repeat',
                      backgroundSize: `${loupePos.width * 2.2}px ${loupePos.height * 2.2}px`,
                      backgroundPosition: `${74 - loupePos.x * 2.2}px ${74 - loupePos.y * 2.2}px`,
                    }}
                  >
                    <span className="h-2 w-2 rounded-full border border-gold/80 bg-transparent" />
                  </div>
                )}
              </div>
            </div>
          )}

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous photograph"
                className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-30 h-10 w-10 sm:h-11 sm:w-11 rounded-xl boutique-glass-control hover:bg-forest-800/85 text-ivory flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next photograph"
                className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-30 h-10 w-10 sm:h-11 sm:w-11 rounded-xl boutique-glass-control hover:bg-forest-800/85 text-ivory flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
          {photos.length > 1 && (
            <div className="bg-chocolate-950/95 border-t border-gold/25 px-4 py-2 flex items-center justify-center gap-2 overflow-x-auto no-scrollbar shrink-0">
              {photos.map((photo, idx) => (
                <button
                  key={`${photo.url}-${idx}`}
                  type="button"
                  onClick={() => {
                    setZoomLevel(1);
                    setPanOffset({ x: 0, y: 0 });
                    setLoupePos(null);
                    setCurrentIndex(idx);
                  }}
                  aria-label={`Select photograph ${idx + 1} of ${photos.length}`}
                  className={`relative h-11 w-11 sm:h-12 sm:w-12 rounded-lg overflow-hidden border transition-all shrink-0 cursor-pointer ${
                    idx === currentIndex
                      ? 'border-gold ring-2 ring-gold/45 scale-105 opacity-100'
                      : 'border-white/20 opacity-60 hover:opacity-100 hover:border-gold/60'
                  }`}
                >
                  <img
                    src={photo.url}
                    alt={`${displayTitle} thumbnail ${idx + 1}`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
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
              {zoomLevel > 1
                ? 'Drag to inspect details • Click Reset or tap to fit'
                : 'Unaltered original photograph • Tap image to zoom or swipe'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {photos.length > 1 && (
              <div className="flex items-center gap-1 mr-1">
                {photos.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setZoomLevel(1);
                      setPanOffset({ x: 0, y: 0 });
                      setCurrentIndex(idx);
                    }}
                    aria-label={`View photo ${idx + 1}`}
                    className={`h-2 rounded-md transition-all cursor-pointer ${
                      idx === currentIndex
                        ? 'w-5 bg-forest-800'
                        : 'w-2 bg-chocolate-300 hover:bg-gold-dark'
                    }`}
                  />
                ))}
              </div>
            )}

            {item?.id && (
              <button
                type="button"
                onClick={() => toggleShortlist(item, inferredBusiness)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-medium font-sans transition-colors cursor-pointer ${
                  isSaved
                    ? 'bg-maroon-50 border-maroon-300 text-maroon-800'
                    : 'bg-cream hover:bg-cream-muted text-chocolate-800 border-cream-border'
                }`}
                title={isSaved ? 'Remove from Atelier Shortlist' : 'Save to Atelier Shortlist'}
              >
                <Bookmark
                  className={`h-3.5 w-3.5 ${
                    isSaved ? 'fill-maroon-700 text-maroon-700' : 'text-gold-dark'
                  }`}
                />
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            )}

            {item?.id && (
              <button
                type="button"
                onClick={handleCopyItemLink}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cream hover:bg-cream-muted text-chocolate-800 border border-cream-border text-xs font-medium font-sans transition-colors cursor-pointer"
                title="Copy direct link to this item"
              >
                {linkCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span className="text-emerald-800">Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5 text-forest-800" />
                    <span>Share Link</span>
                  </>
                )}
              </button>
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

  const content = (
    <PhotoViewerContent
      key={item.id || item.title || 'viewer'}
      item={item}
      onClose={onClose}
      inquiryHref={inquiryHref}
    />
  );

  return typeof document !== 'undefined'
    ? createPortal(content, document.body)
    : content;
};

export default PhotoViewerModal;
