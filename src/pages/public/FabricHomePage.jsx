import React from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Layers,
  ShieldCheck,
  Sparkles,
  Phone,
  MessageCircle,
  MapPin,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Droplet,
  Feather,
  GraduationCap,
  Sparkle,
  AlertTriangle,
  RefreshCw,
  User,
  Search,
} from 'lucide-react';

import {
  Button,
  SectionHeading,
  Badge,
  ScrollReveal,
  Pagination,
  CatalogueItemCard,
  PhotoViewerModal,
  CatalogueToolbar,
  MobileDepartmentBar,
  ParallaxLayer,
} from '../../components/common';

import { fabricContent } from '../../data/fabricContent';
import { ROUTES } from '../../constants/navigation';
import { fetchPublishedCatalogue } from '../../services/firebase/catalogue.service';
import { BUSINESS_TYPES } from '../../constants/catalogue';
import {
  getCatalogueItemPhotos,
  filterCatalogueItems,
} from '../../utils/cataloguePhotos';

/**
 * Boutique Skeleton Card for text-first loading states
 */
const FabricCardSkeleton = () => (
  <div className="spatial-plane rounded-2xl p-5 animate-pulse space-y-4">
    <div className="h-1.5 bg-forest-800/30 rounded w-full" />
    <div className="space-y-2.5">
      <div className="h-4 bg-cream/80 rounded w-1/3" />
      <div className="h-3 bg-cream/50 rounded w-1/2" />
      <div className="h-5 bg-cream/90 rounded w-3/4" />
      <div className="h-3 bg-cream/60 rounded w-full" />
    </div>
    <div className="h-8 bg-cream/50 rounded-lg w-full" />
    <div className="pt-3 border-t border-cream-border space-y-2">
      <div className="h-3 bg-cream/60 rounded w-2/3" />
      <div className="h-3 bg-cream/60 rounded w-1/2" />
    </div>
    <div className="space-y-2 pt-2">
      <div className="h-9 bg-forest-800/20 rounded-lg w-full" />
      <div className="h-9 bg-cream/80 rounded-lg w-full" />
    </div>
  </div>
);

/**
 * Category Empty State Notice
 */
const EmptyCategoryNotice = ({ categoryTitle }) => (
  <div className="spatial-plane-cream rounded-2xl border-dashed p-8 text-center my-4">
    <Sparkles className="h-6 w-6 text-gold mx-auto mb-2 opacity-60" />
    <p className="text-sm font-serif font-medium text-chocolate-900">
      Collections for {categoryTitle} are currently being curated.
    </p>
    <p className="text-xs text-chocolate-600 mt-1 font-sans">
      Our showroom carries a wider selection in-store. Please contact us for swatches and custom yardage inquiries.
    </p>
  </div>
);

export const FabricHomePage = () => {
  const {
    hero,
    bohraFabrics,
    schoolUniformFabrics,
    generalFabrics,
    purityStandards,
    contact,
  } = fabricContent;

  // Firebase catalogue state
  const [items, setItems] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);
  const [viewerItem, setViewerItem] = React.useState(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [photosOnly, setPhotosOnly] = React.useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedItemParam = searchParams.get('item');

  // Active filter state for general fabric collections
  const [activeGeneralFilter, setActiveGeneralFilter] = React.useState('all');
  const [generalPage, setGeneralPage] = React.useState(1);
  const GENERAL_ITEMS_PER_PAGE = 6;

  const loadCatalogue = React.useCallback(async () => {
    try {
      setError(null);
      const data = await fetchPublishedCatalogue({ business: BUSINESS_TYPES.FABRIC });
      setItems(data);
      setLoading(false);
    } catch (err) {
      console.error('[FabricHomePage] Failed to fetch published catalogue:', err);
      setError(err.message || 'Unable to load published fabric collections from the showroom database.');
      setItems([]);
      setLoading(false);
    }
  }, []);

  const handleRetry = React.useCallback(() => {
    setLoading(true);
    loadCatalogue();
  }, [loadCatalogue]);

  React.useEffect(() => {
    let isMounted = true;
    fetchPublishedCatalogue({ business: BUSINESS_TYPES.FABRIC })
      .then((data) => {
        if (isMounted) {
          setItems(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('[FabricHomePage] Failed to fetch published catalogue:', err);
          setError(err.message || 'Unable to load published fabric collections from the showroom database.');
          setItems([]);
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Derive active viewer item from explicit user click or `?item=` query param cleanly
  const activeViewerItem = React.useMemo(() => {
    if (viewerItem) return viewerItem;
    if (!requestedItemParam || items.length === 0) return null;
    return items.find((it) => it.id === requestedItemParam) || null;
  }, [viewerItem, requestedItemParam, items]);

  const handleCloseViewer = React.useCallback(() => {
    setViewerItem(null);
    if (requestedItemParam) {
      const next = new URLSearchParams(searchParams);
      next.delete('item');
      setSearchParams(next, { replace: true });
    }
  }, [requestedItemParam, searchParams, setSearchParams]);

  const withPhotoCount = React.useMemo(
    () => items.filter((item) => getCatalogueItemPhotos(item).length > 0).length,
    [items]
  );

  const filteredItems = React.useMemo(
    () => filterCatalogueItems(items, { query: searchQuery, photosOnly }),
    [items, searchQuery, photosOnly]
  );

  const isFiltering = Boolean(searchQuery.trim()) || Boolean(photosOnly);

  // Partition filtered items into sections
  const bohraItems = React.useMemo(
    () => filteredItems.filter((i) => i.category === 'bohra_fabrics'),
    [filteredItems]
  );

  const schoolItems = React.useMemo(
    () => filteredItems.filter((i) => i.category === 'school_uniform_fabrics'),
    [filteredItems]
  );

  const generalItems = React.useMemo(
    () =>
      filteredItems.filter(
        (i) => i.category !== 'bohra_fabrics' && i.category !== 'school_uniform_fabrics'
      ),
    [filteredItems]
  );

  const sectionIds = React.useMemo(
    () => hero.quickNav.map((link) => (link.href?.startsWith('#') ? link.href.slice(1) : '')).filter(Boolean),
    [hero.quickNav]
  );

  const categoryCounts = React.useMemo(
    () => ({
      [bohraFabrics.id]: bohraItems.length,
      [schoolUniformFabrics.id]: schoolItems.length,
      [generalFabrics.id]: generalItems.length,
    }),
    [
      bohraFabrics.id,
      schoolUniformFabrics.id,
      generalFabrics.id,
      bohraItems.length,
      schoolItems.length,
      generalItems.length,
    ]
  );

  const handleClearFilters = () => {
    setSearchQuery('');
    setPhotosOnly(false);
    setGeneralPage(1);
  };

  // Filtered general fabrics
  const filteredGeneralFabrics = React.useMemo(() => {
    if (activeGeneralFilter === 'all') return generalItems;
    return generalItems.filter(
      (item) => item.category === activeGeneralFilter || item.group === activeGeneralFilter
    );
  }, [activeGeneralFilter, generalItems]);

  const totalGeneralPages = Math.ceil(filteredGeneralFabrics.length / GENERAL_ITEMS_PER_PAGE);

  // Paginated general fabrics
  const paginatedGeneralFabrics = React.useMemo(() => {
    const startIndex = (generalPage - 1) * GENERAL_ITEMS_PER_PAGE;
    return filteredGeneralFabrics.slice(startIndex, startIndex + GENERAL_ITEMS_PER_PAGE);
  }, [generalPage, filteredGeneralFabrics]);

  // Tab count helper
  const getGeneralCount = (tabId) => {
    if (tabId === 'all') return generalItems.length;
    return generalItems.filter(
      (item) => item.category === tabId || item.group === tabId
    ).length;
  };

  // Icon mapping for purity standards
  const purityIconMap = {
    ShieldCheck: ShieldCheck,
    Feather: Feather,
    Droplet: Droplet,
  };

  // Helper for generating targeted WhatsApp inquiry links
  const getWhatsAppInquiryUrl = (subject) => {
    if (!contact.whatsapp) return null;
    const rawNumber = contact.whatsapp.replace(/[^0-9]/g, '');
    const message = `Hello Fabric Home, I would like to inquire about fabric swatches and varieties for: ${subject}.`;
    return `https://wa.me/${rawNumber}?text=${encodeURIComponent(message)}`;
  };

  return (
    <div className="space-y-18 md:space-y-28 pb-24 md:pb-20">
      {/* ====================================================================== */}
      {/* 1. SPATIAL HERO SECTION                                                */}
      {/* ====================================================================== */}
      <section
        id="fabric-hero"
        className="relative bg-forest-950 text-ivory overflow-hidden border-b border-gold/30 scroll-mt-24 md:scroll-mt-28"
      >
        <ParallaxLayer
          speed={-0.16}
          maxOffset={34}
          className="absolute -inset-6 z-0 pointer-events-none"
        >
          {hero.backgroundImage && (
            <img
              src={hero.backgroundImage}
              alt="Fabric Home luxury textiles collection"
              className="w-full h-full object-cover object-center opacity-30 scale-105 animate-hero-bg will-change-transform"
            />
          )}
          <div className="animate-hero-bg absolute inset-0 bg-gradient-to-br from-forest-950 via-chocolate-950/90 to-forest-900/92" />
          <div className="absolute -top-20 left-8 w-80 h-80 rounded-full bg-forest-700/25 blur-3xl" />
          <div className="absolute bottom-0 right-0 w-96 h-96 rounded-full bg-gold/10 blur-3xl" />
        </ParallaxLayer>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 lg:pt-24 pb-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
            <ParallaxLayer
              speed={0.04}
              maxOffset={14}
              className="lg:col-span-8 spatial-plane-dark rounded-2xl p-6 sm:p-10 relative overflow-hidden"
            >
              <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-gold/75 to-transparent" />

              <div className="inline-flex items-center gap-2 mb-5 animate-hero-badge">
                <span className="h-px w-8 bg-gold-light" />
                <Badge variant="gold" size="sm" icon={Sparkles}>
                  {hero.badge}
                </Badge>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-serif font-bold text-ivory tracking-tight leading-[1.13] animate-hero-headline headline-masked">
                {hero.headline}
              </h1>

              <p className="mt-5 text-sm sm:text-base lg:text-[17px] text-cream/90 leading-relaxed font-sans max-w-2xl animate-hero-subtitle">
                {hero.subheadline}
              </p>

              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 animate-hero-cta">
                <Button
                  to={contact.whatsappUrl ? undefined : ROUTES.CONTACT}
                  href={contact.whatsappUrl || undefined}
                  variant="gold"
                  size="lg"
                  icon={MessageCircle}
                  target={contact.whatsappUrl ? '_blank' : undefined}
                  rel={contact.whatsappUrl ? 'noopener noreferrer' : undefined}
                >
                  {contact.whatsappUrl ? 'Inquire on WhatsApp' : 'Contact Showroom'}
                </Button>
                <Button
                  to="#bohra-fabrics"
                  variant="darkOutline"
                  size="lg"
                  icon={Layers}
                >
                  Browse Fabric Collections
                </Button>
              </div>

              <div className="mt-8 pt-6 border-t border-white/15 flex flex-wrap gap-2 text-xs font-sans text-cream/90 animate-hero-highlights">
                {hero.highlights.map((highlight, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-chocolate-900/85 border border-gold/30 shadow-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-gold-light shrink-0" />
                    <span>{highlight}</span>
                  </div>
                ))}
              </div>
            </ParallaxLayer>

            {/* Right Column: Floating Showroom Archive Glass Slate with Parallax */}
            <ParallaxLayer
              speed={0.12}
              maxOffset={26}
              disableOnMobile
              className="lg:col-span-4 spatial-perspective-stage"
            >
              <div className="spatial-tilt-right boutique-glass-ivory rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between pb-3.5 border-b border-cream-border">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 spatial-tile bg-forest-900 border border-gold/50 text-gold-light flex items-center justify-center shrink-0">
                      <Layers className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-widest text-forest-800 font-bold block">
                        Textile Archive
                      </span>
                      <h2 className="font-serif font-bold text-lg text-chocolate-900 leading-tight">
                        Fabric Home
                      </h2>
                    </div>
                  </div>
                  <Badge variant="forest" size="xs">
                    Live Swatches
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="bg-cream rounded-xl p-3 border border-cream-border">
                    <span className="block font-serif font-bold text-2xl text-chocolate-900 tabular-nums">
                      {loading ? '—' : items.length}
                    </span>
                    <span className="text-[11px] text-chocolate-600 font-sans">
                      Fabric Varieties
                    </span>
                  </div>
                  <div className="bg-cream rounded-xl p-3 border border-cream-border">
                    <span className="block font-serif font-bold text-2xl text-forest-800 tabular-nums">
                      {loading ? '—' : withPhotoCount}
                    </span>
                    <span className="text-[11px] text-chocolate-600 font-sans">
                      With Photos
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs font-sans text-chocolate-700">
                  <a
                    href="#bohra-fabrics"
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-cream/80 hover:bg-forest-50 border border-cream-border hover:border-forest-200 transition-colors"
                  >
                    <span className="font-medium">Bohra Speciality Fabrics</span>
                    <ArrowRight className="h-3.5 w-3.5 text-forest-800" />
                  </a>
                  <a
                    href="#uniform-fabrics"
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-cream/80 hover:bg-forest-50 border border-cream-border hover:border-forest-200 transition-colors"
                  >
                    <span className="font-medium">School Uniform Textiles</span>
                    <ArrowRight className="h-3.5 w-3.5 text-forest-800" />
                  </a>
                  <a
                    href="#general-fabrics"
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-cream/80 hover:bg-forest-50 border border-cream-border hover:border-forest-200 transition-colors"
                  >
                    <span className="font-medium">Silks, Linens &amp; Suitings</span>
                    <ArrowRight className="h-3.5 w-3.5 text-forest-800" />
                  </a>
                </div>

                <p className="text-[11px] text-chocolate-600 font-sans border-t border-cream-border pt-3">
                  Click <strong className="text-forest-900">View Photo</strong> on any textile card to open original showroom photographs.
                </p>
              </div>
            </ParallaxLayer>
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* STICKY SMART FABRIC NAVIGATION, SEARCH & PHOTO FILTER TOOLBAR          */}
      {/* ====================================================================== */}
      <CatalogueToolbar
        title="Fabric Catalogue Navigation"
        icon={Layers}
        quickNav={hero.quickNav}
        sectionIds={sectionIds}
        categoryCounts={categoryCounts}
        isLoadingCatalogue={loading}
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setGeneralPage(1);
        }}
        photosOnly={photosOnly}
        onTogglePhotosOnly={() => {
          setPhotosOnly((prev) => !prev);
          setGeneralPage(1);
        }}
        totalCount={items.length}
        filteredCount={filteredItems.length}
        withPhotoCount={withPhotoCount}
        accentVariant="chocolate"
        searchPlaceholder="Search Swiss lawn, Silk, Linen, Rida, Uniform weaves..."
        onClearFilters={handleClearFilters}
      />

      {isFiltering && !loading && filteredItems.length === 0 && (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 animate-tab-fade">
          <div className="spatial-plane rounded-2xl border-dashed border-gold/60 p-8 text-center space-y-3">
            <Search className="h-7 w-7 text-gold-dark mx-auto opacity-80" />
            <h3 className="font-serif font-bold text-lg text-chocolate-900">
              No Matching Fabric Collections
            </h3>
            <p className="text-xs sm:text-sm text-chocolate-600 font-sans">
              No textiles matched your current search or photo filter. Reset filters to view all published showroom collections.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={handleClearFilters}>
              Show All Fabrics
            </Button>
          </div>
        </div>
      )}

      {/* Error Banner when Firebase fetch fails */}
      {error && (
        <ScrollReveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="editorial-notice-strip p-5 text-chocolate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-serif font-bold text-sm text-chocolate-900">
                  Showroom Catalogue Notice
                </h4>
                <p className="text-xs text-chocolate-700 mt-1 font-sans leading-relaxed">
                  We are currently refreshing our live fabric collection records. If textiles do not appear below, please contact our textile experts directly by phone for swatch samples and yardage availability.
                </p>
              </div>
            </div>
            <button
              onClick={handleRetry}
              type="button"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-forest-900 hover:bg-forest-800 text-ivory text-xs font-sans font-medium transition-colors shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry Connection</span>
            </button>
          </div>
        </ScrollReveal>
      )}

      {/* ====================================================================== */}
      {/* 2. BOHRA SPECIALITY FABRICS (RIDA, KURTA-SAYA & IZAAR)                  */}
      {/* ====================================================================== */}
      <section
        id={bohraFabrics.id}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-cream-border">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <span className="editorial-chapter-num text-xl sm:text-2xl">01</span>
                <Badge variant="gold" size="xs" icon={Sparkles}>
                  {bohraFabrics.communityBadge}
                </Badge>
                <Badge variant="maroon" size="xs">
                  Prominent Visibility
                </Badge>
              </div>
              <h2 className="text-3xl sm:text-4xl font-serif font-bold text-chocolate-900 tracking-tight">
                {bohraFabrics.title}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-chocolate-600 max-w-2xl font-sans leading-relaxed">
                {bohraFabrics.subtitle}
              </p>
            </div>

            <div className="shrink-0">
              <Button
                href={getWhatsAppInquiryUrl('Bohra Speciality Fabrics (Rida, Kurta-Saya, Izaar)')}
                variant="gold"
                size="sm"
                icon={MessageCircle}
                target="_blank"
                rel="noopener noreferrer"
              >
                Inquire Bohra Fabrics
              </Button>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={100}>
          <div className="editorial-notice-strip p-3.5 mb-8 text-xs text-chocolate-700 font-sans flex items-start gap-2.5">
            <Sparkle className="h-4 w-4 text-gold-dark shrink-0 mt-0.5" />
            <span>{bohraFabrics.notice}</span>
          </div>
        </ScrollReveal>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <FabricCardSkeleton />
            <FabricCardSkeleton />
            <FabricCardSkeleton />
            <FabricCardSkeleton />
          </div>
        ) : bohraItems.length === 0 ? (
          <EmptyCategoryNotice categoryTitle={bohraFabrics.title} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {bohraItems.map((item, idx) => (
              <ScrollReveal key={item.id} delay={idx * 80} className="h-full">
                <CatalogueItemCard
                  item={item}
                  business="fabric"
                  isHighlighted
                  inquiryHref={getWhatsAppInquiryUrl(item.inquirySubject || item.title)}
                  onViewPhoto={setViewerItem}
                />
              </ScrollReveal>
            ))}
          </div>
        )}
      </section>

      {/* ====================================================================== */}
      {/* 3. SCHOOL UNIFORM FABRICS (SEPARATE MSB AND ABN CATEGORIES)            */}
      {/* ====================================================================== */}
      <section
        id={schoolUniformFabrics.id}
        className="bg-cream py-16 md:py-24 border-y border-cream-border scroll-mt-24 md:scroll-mt-28"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionHeading
              chapter="02"
              eyebrow={schoolUniformFabrics.eyebrow}
              title={schoolUniformFabrics.title}
              subtitle={schoolUniformFabrics.subtitle}
              align="left"
            />

            <div className="mt-4 mb-10 editorial-notice-strip p-4 sm:p-5 text-xs text-chocolate-700 font-sans leading-relaxed flex items-start gap-3">
              <GraduationCap className="h-5 w-5 text-maroon-800 shrink-0 mt-0.5" />
              <div>
                <strong className="text-maroon-900 block mb-1">
                  Official Dress Code Adherence Notice:
                </strong>
                {schoolUniformFabrics.notice}
              </div>
            </div>
          </ScrollReveal>

          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <FabricCardSkeleton />
              <FabricCardSkeleton />
            </div>
          ) : schoolItems.length === 0 ? (
            <EmptyCategoryNotice categoryTitle={schoolUniformFabrics.title} />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {schoolItems.map((school, idx) => (
                <ScrollReveal key={school.id} delay={idx * 100} className="h-full">
                  <CatalogueItemCard
                    item={school}
                    business="fabric"
                    isSchool
                    detailsHeading="Textile Specifications:"
                    inquiryHref={getWhatsAppInquiryUrl(school.inquirySubject || school.title)}
                    inquiryLabel={`Inquire for ${school.title}`}
                    onViewPhoto={setViewerItem}
                  />
                </ScrollReveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 4. GENERAL FABRIC COLLECTIONS                                          */}
      {/* ====================================================================== */}
      <section
        id={generalFabrics.id}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <SectionHeading
            chapter="03"
            eyebrow={generalFabrics.eyebrow}
            title={generalFabrics.title}
            subtitle={generalFabrics.subtitle}
            align="left"
          />

          {/* Interactive Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-8 mb-10">
            {generalFabrics.filterTabs.map((tab) => {
              const isActive = activeGeneralFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveGeneralFilter(tab.id);
                    setGeneralPage(1);
                  }}
                  type="button"
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-sans transition-all duration-200 cursor-pointer shadow-2xs ${
                    isActive
                      ? 'bg-chocolate-800 text-ivory font-semibold shadow-xs ring-2 ring-chocolate-800/30'
                      : 'bg-ivory hover:bg-cream text-chocolate-700 hover:text-chocolate-900 border border-cream-border font-medium'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md font-sans tabular-nums ${
                      isActive
                        ? 'bg-chocolate-950 text-ivory'
                        : 'bg-cream-border/70 text-chocolate-600'
                    }`}
                  >
                    {getGeneralCount(tab.id)}
                  </span>
                </button>
              );
            })}
          </div>
        </ScrollReveal>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            <FabricCardSkeleton />
            <FabricCardSkeleton />
            <FabricCardSkeleton />
            <FabricCardSkeleton />
          </div>
        ) : filteredGeneralFabrics.length === 0 ? (
          <EmptyCategoryNotice categoryTitle="Selected Fabric Group" />
        ) : (
          <div
            key={`${activeGeneralFilter}-${generalPage}`}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-tab-fade"
          >
            {paginatedGeneralFabrics.map((item, idx) => (
              <ScrollReveal key={item.id} delay={(idx % 4) * 60} className="h-full">
                <CatalogueItemCard
                  item={item}
                  business="fabric"
                  inquiryHref={getWhatsAppInquiryUrl(item.inquirySubject || item.title)}
                  onViewPhoto={setViewerItem}
                />
              </ScrollReveal>
            ))}
          </div>
        )}

        {/* Pagination Controls */}
        <Pagination
          currentPage={generalPage}
          totalPages={totalGeneralPages}
          totalItems={filteredGeneralFabrics.length}
          itemsPerPage={GENERAL_ITEMS_PER_PAGE}
          onPageChange={setGeneralPage}
          targetId={generalFabrics.id}
          className="mt-8"
        />
      </section>

      {/* ====================================================================== */}
      {/* 5. TEXTILE PURITY STANDARDS (Parallax Showroom Showcase Band)          */}
      {/* ====================================================================== */}
      <section
        id="purity-pledge"
        className="relative overflow-hidden bg-cream py-16 md:py-24 border-y border-cream-border scroll-mt-24 md:scroll-mt-28"
      >
        <ParallaxLayer
          speed={-0.1}
          maxOffset={24}
          className="absolute -inset-6 pointer-events-none opacity-45"
        >
          <div className="absolute top-6 left-10 w-80 h-80 rounded-full bg-forest-200/35 blur-3xl" />
          <div className="absolute bottom-6 right-10 w-72 h-72 rounded-full bg-gold/15 blur-3xl" />
        </ParallaxLayer>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionHeading
              chapter="04"
              eyebrow="Integrity of the Loom"
              title="The Fabric Home Purity Guarantee"
              subtitle="We examine thread tension, yarn authenticity, and colorfastness before any textile enters our boutique."
              align="left"
            />
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 mt-12">
            {purityStandards.map((item, idx) => {
              const IconComponent = purityIconMap[item.icon] || ShieldCheck;
              return (
                <ScrollReveal key={idx} delay={idx * 100}>
                  <div
                    className="text-center p-8 spatial-plane spatial-hover rounded-2xl flex flex-col items-center justify-between h-full"
                  >
                    <div>
                      <div className="h-14 w-14 spatial-tile bg-amber-50 text-gold-dark mx-auto flex items-center justify-center mb-5 border border-gold/40">
                        <IconComponent className="h-7 w-7" />
                      </div>
                      <h3 className="font-serif font-bold text-xl text-chocolate-900 mb-3">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-chocolate-600 leading-relaxed font-sans">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 6. OFFICIAL SHOWROOM CONTACT DETAILS                                   */}
      {/* ====================================================================== */}
      <section
        id="swatch-consultation"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <div className="spatial-plane-dark text-ivory rounded-2xl p-8 sm:p-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <Badge variant="gold" size="sm" icon={Sparkles}>
                  {contact.badge}
                </Badge>

                <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ivory">
                  {contact.title}
                </h2>

                <p className="text-sm sm:text-base text-cream/85 leading-relaxed font-sans">
                  {contact.subtitle}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 text-xs font-sans text-cream/90">
                  <div className="flex items-start gap-2.5">
                    <User className="h-4 w-4 text-gold shrink-0 mt-0.5" />
                    <div>
                      <span className="text-cream/65 block text-[11px]">Proprietor</span>
                      <span className="font-semibold text-sm text-ivory">{contact.owner}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Phone className="h-4 w-4 text-gold shrink-0 mt-0.5" />
                    <div>
                      <span className="text-cream/65 block text-[11px]">Direct Mobile</span>
                      <a
                        href={`tel:${contact.phone}`}
                        className="hover:text-gold transition-colors font-semibold text-sm text-gold-light underline decoration-gold/30 underline-offset-2"
                      >
                        {contact.phoneDisplay}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <MapPin className="h-4 w-4 text-gold shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <span className="text-cream/65 block text-[11px]">Shared Showroom Address</span>
                      <p className="select-all leading-relaxed text-cream/90">{contact.location}</p>
                      <a
                        href={contact.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-gold-light hover:text-gold font-medium"
                      >
                        <span>Directions in Google Maps</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="bg-forest-900 border border-gold/35 p-6 rounded-2xl space-y-4 shadow-[0_12px_28px_-8px_rgba(9,27,19,0.55)]">
                  <div className="flex items-center gap-2 text-gold">
                    <Layers className="h-5 w-5" />
                    <h4 className="font-serif font-bold text-lg text-ivory">
                      {contact.companionShop.title}
                    </h4>
                  </div>
                  <p className="text-xs text-cream/80 leading-relaxed font-sans">
                    {contact.companionShop.desc}
                  </p>
                  <Button
                    to={contact.companionShop.ctaTo}
                    variant="gold"
                    size="md"
                    fullWidth
                    icon={ArrowRight}
                    iconPosition="right"
                  >
                    {contact.companionShop.ctaText}
                  </Button>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    href={`tel:${contact.phone}`}
                    variant="gold"
                    size="md"
                    fullWidth
                    icon={Phone}
                  >
                    Call Now
                  </Button>
                  <Button
                    to={ROUTES.CONTACT}
                    variant="darkOutline"
                    size="md"
                    fullWidth
                  >
                    Contact Page
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* Mobile Quick Call & WhatsApp Sticky Bar */}
      <MobileDepartmentBar
        shopName="Fabric Home"
        ownerName={contact.owner}
        phone={contact.phone}
        whatsapp={contact.whatsapp}
        whatsappMessage={`Hello ${contact.owner}, I would like to inquire about Fabric Home textiles.`}
      />

      {/* On-Demand Photograph Viewer Modal */}
      <PhotoViewerModal
        isOpen={Boolean(activeViewerItem)}
        item={activeViewerItem}
        onClose={handleCloseViewer}
        inquiryHref={
          activeViewerItem
            ? getWhatsAppInquiryUrl(activeViewerItem.inquirySubject || activeViewerItem.title)
            : null
        }
      />
    </div>
  );
};

export default FabricHomePage;
