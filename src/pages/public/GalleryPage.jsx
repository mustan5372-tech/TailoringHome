import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  MessageCircle,
  CheckCircle2,
  ExternalLink,
  Layers,
  Scissors,
  Filter,
  ArrowRight,
  Camera,
  Share2,
  Check,
} from 'lucide-react';

import {
  Button,
  Card,
  Badge,
  ImageContainer,
  ScrollReveal,
  Pagination,
} from '../../components/common';

import { galleryContent } from '../../data/galleryContent';
import { ROUTES, BRAND_INFO } from '../../constants/navigation';
import { fetchPublishedGallery } from '../../services/firebase/gallery.service';
import { fetchSiteSettings } from '../../services/firebase/settings.service';

export const GalleryPage = () => {
  const { header, filterTabs, consultationBanner } = galleryContent;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [siteSettings, setSiteSettings] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedItemIndex, setSelectedItemIndex] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [linkCopied, setLinkCopied] = useState(false);
  const [searchParams] = useSearchParams();
  const initialDeepLinkRef = useRef(searchParams.get('item'));
  const lightboxTouchStartRef = useRef(null);
  const ITEMS_PER_PAGE = 6;

  // Load published original uploads from Firebase (zero fake fallback items)
  useEffect(() => {
    let isMounted = true;
    const loadPublicData = async () => {
      try {
        const [galleryRes, settingsRes] = await Promise.all([
          fetchPublishedGallery(),
          fetchSiteSettings(),
        ]);
        if (isMounted) {
          const fetchedItems = Array.isArray(galleryRes?.items) ? galleryRes.items : [];
          setItems(fetchedItems);
          if (settingsRes) {
            setSiteSettings(settingsRes);
          }
          const requestedId = initialDeepLinkRef.current;
          if (requestedId) {
            initialDeepLinkRef.current = null;
            const idx = fetchedItems.findIndex((it) => it.id === requestedId);
            if (idx >= 0) {
              setActiveFilter('all');
              setSelectedItemIndex(idx);
            }
          }
          setLoading(false);
        }
      } catch (err) {
        console.warn('[GalleryPage] Live fetch error:', err);
        if (isMounted) {
          setItems([]);
          setLoading(false);
        }
      }
    };

    loadPublicData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Filtered gallery items based on active primary filter
  const filteredItems = useMemo(() => {
    if (activeFilter === 'all') return items;
    return items.filter((item) => item.category === activeFilter);
  }, [activeFilter, items]);

  const totalPages = Math.ceil(filteredItems.length / ITEMS_PER_PAGE);

  // Paginated items for current page
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredItems.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [currentPage, filteredItems]);

  // Tab counts
  const getTabCount = useCallback(
    (tabId) => {
      if (tabId === 'all') return items.length;
      return items.filter((item) => item.category === tabId).length;
    },
    [items]
  );

  // Currently opened item in the lightbox modal
  const selectedItem =
    selectedItemIndex !== null ? filteredItems[selectedItemIndex] : null;

  // Lightbox navigation helpers
  const handleOpenModal = (index) => {
    setSelectedItemIndex(index);
  };

  const handleCloseModal = () => {
    setSelectedItemIndex(null);
  };

  const handlePrevItem = useCallback(() => {
    if (selectedItemIndex === null) return;
    setSelectedItemIndex((prev) =>
      prev === 0 ? filteredItems.length - 1 : prev - 1
    );
  }, [selectedItemIndex, filteredItems.length]);

  const handleNextItem = useCallback(() => {
    if (selectedItemIndex === null) return;
    setSelectedItemIndex((prev) =>
      prev === filteredItems.length - 1 ? 0 : prev + 1
    );
  }, [selectedItemIndex, filteredItems.length]);

  // Keyboard navigation for the lightbox (Esc to close, Left/Right arrows)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (selectedItemIndex === null) return;
      if (e.key === 'Escape') {
        handleCloseModal();
      } else if (e.key === 'ArrowLeft') {
        handlePrevItem();
      } else if (e.key === 'ArrowRight') {
        handleNextItem();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItemIndex, handlePrevItem, handleNextItem]);

  // Prevent background scrolling while modal is open
  useEffect(() => {
    if (selectedItemIndex !== null) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [selectedItemIndex]);

  // Helper for generating targeted WhatsApp inquiry links
  const getWhatsAppInquiryUrl = (subject) => {
    const phone =
      siteSettings?.tailoringShop?.whatsapp ||
      BRAND_INFO.tailoringShop.whatsapp;
    if (!phone) return null;
    const rawNumber = phone.replace(/[^0-9]/g, '');
    const message = `Hello, I am viewing the online gallery and would like to inquire about: ${subject}.`;
    return `https://wa.me/${rawNumber}?text=${encodeURIComponent(message)}`;
  };

  // Resolved dynamic consultation WhatsApp link
  const bannerWhatsappUrl = useMemo(() => {
    const phone =
      siteSettings?.tailoringShop?.whatsapp ||
      BRAND_INFO.tailoringShop.whatsapp;
    if (!phone) return consultationBanner.whatsappUrl;
    const rawNumber = phone.replace(/[^0-9]/g, '');
    return `https://wa.me/${rawNumber}?text=${encodeURIComponent(
      'Hello, I would like to inquire about an item featured in your online gallery.'
    )}`;
  }, [siteSettings, consultationBanner.whatsappUrl]);

  return (
    <div className="space-y-16 md:space-y-24 pb-20">
      {/* ====================================================================== */}
      {/* 1. EDITORIAL GALLERY HERO SECTION                                      */}
      {/* ====================================================================== */}
      <section
        id="gallery-hero"
        className="relative bg-forest-950 text-ivory overflow-hidden border-b border-gold/30 scroll-mt-24 md:scroll-mt-28"
      >
        {/* Background Gradient & Geometric Texture */}
        <div className="absolute inset-0 z-0 pointer-events-none">
          <div className="absolute inset-0 bg-gradient-to-br from-forest-950 via-chocolate-950/92 to-maroon-950/90" />
          <div className="absolute top-0 right-12 w-80 h-80 rounded-full bg-gold/10 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(var(--color-gold)_1px,transparent_1px)] [background-size:24px_24px] opacity-10" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-5">
              {/* Boutique Eyebrow Badge */}
              <div className="inline-flex items-center gap-2.5 animate-hero-badge">
                <span className="h-px w-8 bg-gold-light" />
                <Badge variant="gold" size="sm" icon={Sparkles}>
                  {header.badge}
                </Badge>
              </div>

              {/* Headline */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold text-ivory tracking-tight leading-[1.13] animate-hero-headline headline-masked">
                {header.headline}
              </h1>

              {/* Subheadline */}
              <p className="text-base sm:text-lg text-cream/90 leading-relaxed font-sans max-w-2xl animate-hero-subtitle">
                {header.subheadline}
              </p>

              {/* Transparency Notice */}
              <p className="text-xs text-gold-light/90 italic font-sans max-w-xl animate-hero-highlights border-l-2 border-gold/60 pl-3">
                {header.notice}
              </p>
            </div>

            {/* Right Floating Archive Counter Glass Plate */}
            <div className="lg:col-span-4 spatial-perspective-stage">
              <div className="spatial-tilt-right boutique-glass-ivory rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-cream-border pb-3">
                  <span className="editorial-kicker">Visual Archive</span>
                  <Badge variant="forest" size="xs">Original Photography</Badge>
                </div>
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="bg-cream/90 rounded-xl p-3 border border-cream-border">
                    <span className="block font-serif font-bold text-2xl text-chocolate-900 tabular-nums">
                      {loading ? '—' : items.length}
                    </span>
                    <span className="text-[11px] text-chocolate-600 font-sans">
                      Published Works
                    </span>
                  </div>
                  <div className="bg-cream/90 rounded-xl p-3 border border-cream-border">
                    <span className="block font-serif font-bold text-2xl text-forest-800 tabular-nums">
                      {loading ? '—' : filteredItems.length}
                    </span>
                    <span className="text-[11px] text-chocolate-600 font-sans">
                      In Current View
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-chocolate-600 font-sans leading-relaxed">
                  Click any showcase frame below to open the full-resolution lightbox inspector.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 2. GALLERY FILTER TABS & SHOWCASE GRID                                 */}
      {/* ====================================================================== */}
      <section
        id="gallery-showcase"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        {/* Primary Filter Tabs: All, Tailoring Home, Fabric Home */}
        <ScrollReveal>
          <div className="flex flex-wrap items-center justify-center gap-2 mb-10">
            {filterTabs.map((tab) => {
              const isActive = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveFilter(tab.id);
                    setCurrentPage(1);
                    setSelectedItemIndex(null);
                  }}
                  type="button"
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-sans transition-all duration-200 cursor-pointer shadow-2xs ${
                    isActive
                      ? 'bg-maroon-800 text-ivory font-semibold shadow-xs ring-2 ring-maroon-800/30'
                      : 'bg-ivory hover:bg-cream text-chocolate-700 hover:text-chocolate-900 border border-cream-border font-medium'
                  }`}
                >
                  {tab.id === 'tailoring' && (
                    <Scissors className="h-3.5 w-3.5 text-maroon-700" />
                  )}
                  {tab.id === 'fabric' && (
                    <Layers className="h-3.5 w-3.5 text-chocolate-700" />
                  )}
                  {tab.id === 'all' && (
                    <Filter className="h-3.5 w-3.5 text-gold-dark" />
                  )}
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md font-sans tabular-nums ${
                      isActive
                        ? 'bg-maroon-950 text-ivory'
                        : 'bg-cream-border/70 text-chocolate-600'
                    }`}
                  >
                    {getTabCount(tab.id)}
                  </span>
                </button>
              );
            })}
          </div>
        </ScrollReveal>

        {/* Gallery Image Grid with Consistent Spacing & Aspect Ratios */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="spatial-plane rounded-2xl overflow-hidden animate-pulse"
              >
                <div className="aspect-video bg-cream/80" />
                <div className="p-6 space-y-3">
                  <div className="h-4 bg-cream rounded w-1/3" />
                  <div className="h-5 bg-cream/90 rounded w-3/4" />
                  <div className="h-3 bg-cream/70 rounded w-full" />
                  <div className="h-3 bg-cream/70 rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="spatial-plane rounded-2xl py-14 px-6 text-center max-w-2xl mx-auto space-y-4">
            <div className="h-14 w-14 spatial-tile bg-cream border border-gold/40 flex items-center justify-center mx-auto text-forest-800">
              <Camera className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-serif text-xl font-bold text-chocolate-900">
                Gallery Showcase Being Curated
              </h3>
              <p className="text-xs sm:text-sm text-chocolate-600 font-sans leading-relaxed">
                Only original workshop photographs are displayed here. Fresh uploads from Tailoring Home and Fabric Home will appear automatically as they are published.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button to={ROUTES.TAILORING} variant="forest" size="sm">
                Explore Tailoring Home
              </Button>
              <Button to={ROUTES.FABRIC} variant="outline" size="sm">
                Explore Fabric Home
              </Button>
            </div>
          </div>
        ) : (
        <div
          key={`${activeFilter}-${currentPage}`}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 animate-tab-fade"
        >
          {paginatedItems.map((item, idx) => {
            const globalIndex = (currentPage - 1) * ITEMS_PER_PAGE + idx;
            const itemDetails = Array.isArray(item.details) ? item.details : [];
            const itemTags = Array.isArray(item.tags) ? item.tags : [];
            return (
              <ScrollReveal key={item.id} delay={(idx % 3) * 80}>
                <Card
                  variant="default"
                  padding="none"
                  className={`card-hover-boutique overflow-hidden flex flex-col justify-between group h-full ${
                    item.isCommunitySpecial
                      ? 'border-2 border-gold/50 shadow-xs hover:border-gold ring-1 ring-gold/20'
                      : 'border border-cream-border hover:border-gold/60'
                  }`}
                >
                  <div>
                    {/* Clickable Image Container with Hover Inspect Overlay */}
                    <div
                      onClick={() => handleOpenModal(globalIndex)}
                      className="relative cursor-pointer overflow-hidden block"
                      title="Click to view full photograph"
                    >
                      <ImageContainer
                        src={item.image}
                        alt={item.title}
                        aspectRatio="landscape"
                        category={item.category}
                        gradient={item.gradient}
                        badge={item.shop}
                        title={item.title}
                      />

                      {/* Subtle Hover Overlay with Magnifying Eye Icon */}
                      <div className="absolute inset-0 bg-chocolate-950/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center gap-2 text-ivory p-4 text-center z-10">
                        <div className="h-11 w-11 rounded-xl bg-gold text-chocolate-950 flex items-center justify-center shadow-md transform scale-90 group-hover:scale-100 transition-transform duration-300">
                          <Eye className="h-5 w-5" />
                        </div>
                        <span className="text-xs font-semibold tracking-wider uppercase font-sans text-gold-light">
                          Click to Inspect Image
                        </span>
                      </div>
                    </div>

                  {/* Card Content */}
                <div className="p-5 sm:p-6">
                  {/* Shop Entity and Badge Indicators */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <Badge
                      variant={item.badgeVariant || (item.isCommunitySpecial ? 'gold' : 'chocolate')}
                      size="xs"
                      icon={item.isCommunitySpecial ? Sparkles : undefined}
                    >
                      {item.badge}
                    </Badge>

                    <span className="text-[10px] text-maroon-700 font-sans font-semibold tracking-wide">
                      Original Photo
                    </span>
                  </div>

                  <h3 className="font-serif font-bold text-lg text-chocolate-900 mb-2 group-hover:text-maroon-900 transition-colors">
                    {item.title}
                  </h3>

                  <p className="text-xs text-chocolate-600 leading-relaxed font-sans mb-4 line-clamp-3">
                    {item.description}
                  </p>

                  {/* Highlights Checklist */}
                  {itemDetails.length > 0 && (
                    <div className="space-y-1.5 pt-3 border-t border-cream-border text-[11px] text-chocolate-700 font-sans">
                      {itemDetails.slice(0, 3).map((detail, dIdx) => (
                        <div key={dIdx} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-gold-dark shrink-0 mt-0.5" />
                          <span>{detail}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Tags */}
                  {itemTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-4 mt-3 border-t border-cream-border">
                      {itemTags.map((tag, tIdx) => (
                        <span
                          key={tIdx}
                          className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-cream text-chocolate-700 border border-cream-border"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Footer */}
              <div className="p-5 sm:p-6 pt-0 flex items-center justify-between gap-3 border-t border-cream-border/60 mt-2">
                <button
                  type="button"
                  onClick={() => handleOpenModal(globalIndex)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-chocolate-800 hover:text-maroon-900 transition-colors cursor-pointer py-1"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Inspect Photo</span>
                </button>

                {getWhatsAppInquiryUrl(item.inquirySubject) ? (
                  <a
                    href={getWhatsAppInquiryUrl(item.inquirySubject)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-800 hover:text-maroon-900 transition-colors py-1"
                  >
                    <span>Inquire</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <Link
                    to={ROUTES.CONTACT}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-800 hover:text-maroon-900 transition-colors py-1"
                  >
                    <span>Inquire</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            </Card>
          </ScrollReveal>
        );
      })}
        </div>
        )}

        {/* Pagination Controls */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredItems.length}
          itemsPerPage={ITEMS_PER_PAGE}
          onPageChange={setCurrentPage}
          targetId="gallery-showcase"
          className="mt-8"
        />
      </section>

      {/* ====================================================================== */}
      {/* 3. LIGHTBOX IMAGE-VIEWING MODAL                                        */}
      {/* ====================================================================== */}
      {selectedItem !== null &&
        (() => {
          const lightboxModal = (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={selectedItem.title}
              className="fixed inset-0 z-50 bg-chocolate-950/92 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 lg:p-10 animate-modal-backdrop"
              onClick={handleCloseModal}
            >
          {/* Modal Container */}
          <div
            className="bg-ivory-50 rounded-2xl border border-gold/45 shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto relative z-10 flex flex-col lg:flex-row animate-modal-panel"
            onClick={(e) => e.stopPropagation()} // Prevent backdrop click when clicking inside modal
          >
            {/* Top Close Button (Frosted Glass, Visible on all viewports) */}
            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="Close image viewer"
              className="absolute top-3 right-3 z-30 h-9 w-9 rounded-lg boutique-glass-control text-ivory hover:bg-maroon-800 transition-colors flex items-center justify-center cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Left Column: High-Resolution Image Presentation (Supports Touch Swipe) */}
            <div
              onTouchStart={(e) => {
                const t = e.touches?.[0];
                if (t && filteredItems.length > 1) {
                  lightboxTouchStartRef.current = { x: t.clientX, y: t.clientY };
                }
              }}
              onTouchEnd={(e) => {
                if (!lightboxTouchStartRef.current || filteredItems.length <= 1) return;
                const t = e.changedTouches?.[0];
                if (t) {
                  const dx = t.clientX - lightboxTouchStartRef.current.x;
                  const dy = t.clientY - lightboxTouchStartRef.current.y;
                  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
                    if (dx < 0) handleNextItem();
                    else handlePrevItem();
                  }
                }
                lightboxTouchStartRef.current = null;
              }}
              className="lg:w-3/5 bg-chocolate-950 relative flex items-center justify-center min-h-[300px] lg:min-h-[500px]"
            >
              {selectedItem.image ? (
                <img
                  key={selectedItem.id || selectedItem.image}
                  src={selectedItem.image}
                  alt={selectedItem.title}
                  className="w-full h-full object-cover max-h-[550px] animate-photo-fade"
                />
              ) : (
                <div className="w-full h-full min-h-[300px] lg:min-h-[500px] flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-chocolate-900 via-chocolate-950 to-maroon-950">
                  <div className="h-16 w-16 rounded-xl bg-forest-900 flex items-center justify-center mb-4 border border-gold/35">
                    {selectedItem.category === 'tailoring' ? (
                      <Scissors className="h-8 w-8 text-gold-light" />
                    ) : (
                      <Layers className="h-8 w-8 text-gold-light" />
                    )}
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-ivory mb-2">
                    {selectedItem.title}
                  </h3>
                  <p className="text-xs text-cream/70 max-w-xs font-sans">
                    Authentic workshop photography under preparation for our permanent archive.
                  </p>
                </div>
              )}

              {/* Watermark Tag */}
              <div className="absolute bottom-3 left-3 z-10">
                <Badge variant="gold" size="xs">
                  Actual Boutique Creation
                </Badge>
              </div>

              {/* Prev / Next Navigation Arrows (Frosted Glass Controls) */}
              <button
                type="button"
                onClick={handlePrevItem}
                aria-label="Previous photograph"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-xl boutique-glass-control hover:bg-forest-800/85 text-ivory flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleNextItem}
                aria-label="Next photograph"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-xl boutique-glass-control hover:bg-forest-800/85 text-ivory flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            {/* Right Column: Detailed Craftsmanship & Inquiry Panel */}
            <div className="lg:w-2/5 p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                {/* Shop Origin & Badge */}
                <div className="flex items-center justify-between gap-2 border-b border-cream-border pb-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-chocolate-800 font-sans">
                    {selectedItem.category === 'tailoring' ? (
                      <Scissors className="h-4 w-4 text-maroon-800" />
                    ) : (
                      <Layers className="h-4 w-4 text-chocolate-700" />
                    )}
                    <span>{selectedItem.shop}</span>
                  </div>

                  <span className="text-[11px] text-chocolate-400 font-sans">
                    Item {selectedItemIndex + 1} of {filteredItems.length}
                  </span>
                </div>

                <Badge
                  variant={selectedItem.badgeVariant || (selectedItem.isCommunitySpecial ? 'gold' : 'chocolate')}
                  size="sm"
                  icon={selectedItem.isCommunitySpecial ? Sparkles : undefined}
                >
                  {selectedItem.badge}
                </Badge>

                {/* Title */}
                <h2 className="text-2xl font-serif font-bold text-chocolate-900 leading-tight">
                  {selectedItem.title}
                </h2>

                {/* Description */}
                <p className="text-xs sm:text-sm text-chocolate-600 leading-relaxed font-sans">
                  {selectedItem.description}
                </p>

                {/* Craftsmanship Specifications Checklist */}
                {Array.isArray(selectedItem.details) && selectedItem.details.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-cream-border text-xs text-chocolate-700 font-sans">
                    <div className="text-[11px] uppercase tracking-wider font-semibold text-chocolate-900">
                      Craftsmanship Highlights:
                    </div>
                    {selectedItem.details.map((detail, dIdx) => (
                      <div key={dIdx} className="flex items-start gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-gold-dark shrink-0 mt-0.5" />
                        <span>{detail}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Tags */}
                {Array.isArray(selectedItem.tags) && selectedItem.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-3 border-t border-cream-border">
                    {selectedItem.tags.map((tag, tIdx) => (
                      <span
                        key={tIdx}
                        className="text-[10px] font-medium px-2 py-0.5 rounded bg-cream text-chocolate-700 border border-cream-border"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom Actions */}
              <div className="pt-4 border-t border-cream-border space-y-2.5">
                {selectedItem?.id && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (typeof window === 'undefined') return;
                      const url = `${window.location.origin}${window.location.pathname}?item=${encodeURIComponent(selectedItem.id)}`;
                      try {
                        if (navigator?.clipboard?.writeText) {
                          await navigator.clipboard.writeText(url);
                        }
                        setLinkCopied(true);
                        setTimeout(() => setLinkCopied(false), 2000);
                      } catch {
                        // Clipboard blocked cleanly
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-cream hover:bg-cream-muted text-chocolate-800 border border-cream-border text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {linkCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        <span className="text-emerald-800">Direct Link Copied</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="h-3.5 w-3.5 text-forest-800" />
                        <span>Copy Link to Share</span>
                      </>
                    )}
                  </button>
                )}

                <Button
                  to={getWhatsAppInquiryUrl(selectedItem.inquirySubject) ? undefined : ROUTES.CONTACT}
                  href={getWhatsAppInquiryUrl(selectedItem.inquirySubject) || undefined}
                  variant="gold"
                  size="md"
                  fullWidth
                  icon={MessageCircle}
                  target={getWhatsAppInquiryUrl(selectedItem.inquirySubject) ? '_blank' : undefined}
                  rel={getWhatsAppInquiryUrl(selectedItem.inquirySubject) ? 'noopener noreferrer' : undefined}
                  className="justify-center"
                >
                  {getWhatsAppInquiryUrl(selectedItem.inquirySubject) ? 'Inquire on WhatsApp' : 'Contact Us'}
                </Button>

                {/* Link to respective dedicated catalogue page */}
                <Button
                  to={
                    selectedItem.category === 'tailoring'
                      ? ROUTES.TAILORING
                      : ROUTES.FABRIC
                  }
                  variant="outline"
                  size="sm"
                  fullWidth
                  icon={ArrowRight}
                  iconPosition="right"
                  className="justify-center text-xs"
                >
                  Explore {selectedItem.shop} Catalogue
                </Button>
              </div>
            </div>
          </div>
        </div>
          );

          return typeof document !== 'undefined'
            ? createPortal(lightboxModal, document.body)
            : lightboxModal;
        })()}

      {/* ====================================================================== */}
      {/* 4. CONSULTATION & INQUIRY BANNER                                       */}
      {/* ====================================================================== */}
      <section
        id="gallery-enquiry"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <div className="spatial-plane-dark text-ivory rounded-2xl p-8 sm:p-11 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center md:text-left">
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-ivory">
                {consultationBanner.title}
              </h3>
              <p className="text-xs sm:text-sm text-cream/85 max-w-xl font-sans leading-relaxed">
                {consultationBanner.desc}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <Button
                to={bannerWhatsappUrl ? undefined : ROUTES.CONTACT}
                href={bannerWhatsappUrl || undefined}
                variant="gold"
                size="md"
                icon={MessageCircle}
                target={bannerWhatsappUrl ? '_blank' : undefined}
                rel={bannerWhatsappUrl ? 'noopener noreferrer' : undefined}
              >
                {bannerWhatsappUrl ? 'WhatsApp Us' : 'Contact Us'}
              </Button>
              <Button
                to={ROUTES.CONTACT}
                variant="outline"
                size="md"
                className="text-ivory border-gold/40 hover:bg-gold/10"
              >
                Contact & Visit
              </Button>
            </div>
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
};

export default GalleryPage;
