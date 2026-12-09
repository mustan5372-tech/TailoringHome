import React from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Scissors,
  Ruler,
  ShieldCheck,
  Sparkles,
  Phone,
  MessageCircle,
  MapPin,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Layers,
  GraduationCap,
  Sparkle,
  AlertTriangle,
  RefreshCw,
  User,
  Search,
  ChevronDown,
} from 'lucide-react';

import {
  Button,
  SectionHeading,
  Badge,
  ScrollReveal,
  CatalogueItemCard,
  PhotoViewerModal,
  CatalogueToolbar,
  MobileDepartmentBar,
  ParallaxLayer,
} from '../../components/common';

import { tailoringContent } from '../../data/tailoringContent';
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
const CatalogueCardSkeleton = () => (
  <div className="spatial-plane rounded-2xl p-5 animate-pulse space-y-4">
    <div className="h-1.5 bg-forest-800/30 rounded w-full" />
    <div className="space-y-2.5">
      <div className="h-4 bg-cream/80 rounded w-1/3" />
      <div className="h-5 bg-cream/90 rounded w-3/4" />
      <div className="h-3 bg-cream/60 rounded w-full" />
      <div className="h-3 bg-cream/60 rounded w-5/6" />
    </div>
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
      Offerings for {categoryTitle} are currently being curated.
    </p>
    <p className="text-xs text-chocolate-600 mt-1 font-sans">
      Our master tailors accept bespoke orders on consultation. Please contact our atelier directly.
    </p>
  </div>
);

export const TailoringHomePage = () => {
  const {
    hero,
    bohraMenswear,
    bohraWomenswear,
    schoolUniforms,
    mensWear,
    womensWear,
    childrenAndAlterations,
    process,
    contact,
  } = tailoringContent;

  // Firebase catalogue state
  const [items, setItems] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);
  const [viewerItem, setViewerItem] = React.useState(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [photosOnly, setPhotosOnly] = React.useState(false);
  const [expandedProcessStep, setExpandedProcessStep] = React.useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedItemParam = searchParams.get('item');

  const loadCatalogue = React.useCallback(async () => {
    try {
      setError(null);
      const data = await fetchPublishedCatalogue({ business: BUSINESS_TYPES.TAILORING });
      setItems(data);
      setLoading(false);
    } catch (err) {
      console.error('[TailoringHomePage] Failed to fetch published catalogue:', err);
      setError(err.message || 'Unable to load published offerings from the atelier database.');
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
    fetchPublishedCatalogue({ business: BUSINESS_TYPES.TAILORING })
      .then((data) => {
        if (isMounted) {
          setItems(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('[TailoringHomePage] Failed to fetch published catalogue:', err);
          setError(err.message || 'Unable to load published offerings from the atelier database.');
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

  // Partition filtered items by category
  const bohraMenItems = React.useMemo(
    () => filteredItems.filter((i) => i.category === 'bohra_menswear'),
    [filteredItems]
  );
  const bohraWomenItems = React.useMemo(
    () => filteredItems.filter((i) => i.category === 'bohra_womenswear'),
    [filteredItems]
  );
  const schoolUniformItems = React.useMemo(
    () => filteredItems.filter((i) => i.category === 'school_uniforms'),
    [filteredItems]
  );
  const menItems = React.useMemo(
    () => filteredItems.filter((i) => i.category === 'mens_wear'),
    [filteredItems]
  );
  const womenItems = React.useMemo(
    () => filteredItems.filter((i) => i.category === 'womens_wear'),
    [filteredItems]
  );
  const childrenItems = React.useMemo(
    () => filteredItems.filter((i) => i.category === 'children_alterations'),
    [filteredItems]
  );

  const sectionIds = React.useMemo(
    () => hero.quickNav.map((link) => (link.href?.startsWith('#') ? link.href.slice(1) : '')).filter(Boolean),
    [hero.quickNav]
  );

  const categoryCounts = React.useMemo(
    () => ({
      [bohraMenswear.id]: bohraMenItems.length,
      [bohraWomenswear.id]: bohraWomenItems.length,
      [schoolUniforms.id]: schoolUniformItems.length,
      [mensWear.id]: menItems.length,
      [womensWear.id]: womenItems.length,
      [childrenAndAlterations.id]: childrenItems.length,
    }),
    [
      bohraMenswear.id,
      bohraWomenswear.id,
      schoolUniforms.id,
      mensWear.id,
      womensWear.id,
      childrenAndAlterations.id,
      bohraMenItems.length,
      bohraWomenItems.length,
      schoolUniformItems.length,
      menItems.length,
      womenItems.length,
      childrenItems.length,
    ]
  );

  const handleClearFilters = () => {
    setSearchQuery('');
    setPhotosOnly(false);
  };

  // Icon mapping for bespoke process
  const processIconMap = {
    Scissors: Scissors,
    Ruler: Ruler,
    ShieldCheck: ShieldCheck,
    Sparkles: Sparkles,
  };

  // Helper for generating targeted WhatsApp inquiry links
  const getWhatsAppInquiryUrl = (subject) => {
    if (!contact.whatsapp) return null;
    const rawNumber = contact.whatsapp.replace(/[^0-9]/g, '');
    const message = `Hello Tailoring Home, I would like to inquire about bespoke tailoring for: ${subject}.`;
    return `https://wa.me/${rawNumber}?text=${encodeURIComponent(message)}`;
  };

  return (
    <div className="space-y-18 md:space-y-28 pb-24 md:pb-20">
      {/* ====================================================================== */}
      {/* 1. SPATIAL HERO SECTION                                                */}
      {/* ====================================================================== */}
      <section
        id="tailoring-hero"
        className="relative bg-chocolate-950 text-ivory overflow-hidden border-b border-gold/30 scroll-mt-24 md:scroll-mt-28"
      >
        <ParallaxLayer
          speed={-0.15}
          maxOffset={34}
          className="absolute -inset-6 z-0 pointer-events-none"
        >
          {hero.backgroundImage && (
            <img
              src={hero.backgroundImage}
              alt="Tailoring Home atelier workshop"
              className="animate-hero-bg w-full h-full object-cover object-center opacity-30 scale-105"
            />
          )}
          <div className="animate-hero-bg absolute inset-0 bg-gradient-to-br from-chocolate-950 via-maroon-950/88 to-forest-950/92" />
          <div className="absolute -top-20 right-10 w-80 h-80 rounded-full bg-maroon-800/20 blur-3xl" />
          <div className="absolute bottom-0 left-0 w-96 h-96 rounded-full bg-gold/10 blur-3xl" />
        </ParallaxLayer>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 lg:pt-24 pb-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
            <ParallaxLayer
              speed={0.04}
              maxOffset={14}
              className="lg:col-span-8 spatial-plane-dark rounded-2xl p-6 sm:p-10 relative overflow-hidden"
            >
              <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-gold/75 to-transparent" />

              <div className="animate-hero-badge inline-flex items-center gap-2 mb-5">
                <span className="h-px w-8 bg-gold-light" />
                <Badge variant="gold" size="sm" icon={Sparkles}>
                  {hero.badge}
                </Badge>
              </div>

              <h1 className="animate-hero-headline headline-masked text-3xl sm:text-5xl lg:text-[3.25rem] font-serif font-bold text-ivory tracking-tight leading-[1.13]">
                {hero.headline}
              </h1>

              <p className="animate-hero-subtitle mt-5 text-sm sm:text-base lg:text-[17px] text-cream/90 leading-relaxed font-sans max-w-2xl">
                {hero.subheadline}
              </p>

              <div className="animate-hero-cta mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                <Button
                  to={contact.whatsappUrl ? undefined : ROUTES.CONTACT}
                  href={contact.whatsappUrl || undefined}
                  variant="gold"
                  size="lg"
                  icon={MessageCircle}
                  target={contact.whatsappUrl ? '_blank' : undefined}
                  rel={contact.whatsappUrl ? 'noopener noreferrer' : undefined}
                >
                  {contact.whatsappUrl ? 'Inquire on WhatsApp' : 'Contact Atelier'}
                </Button>
                <Button
                  to="#bohra-men"
                  variant="darkOutline"
                  size="lg"
                  icon={Scissors}
                >
                  Browse Catalogue Sections
                </Button>
              </div>

              <div className="animate-hero-highlights mt-8 pt-6 border-t border-white/15 flex flex-wrap gap-2 text-xs font-sans text-cream/90">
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

            {/* Right Column: Floating Atelier Index Glass Slate with Parallax */}
            <ParallaxLayer
              speed={0.12}
              maxOffset={26}
              disableOnMobile
              className="lg:col-span-4 spatial-perspective-stage"
            >
              <div className="spatial-tilt-right boutique-glass-ivory rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between pb-3.5 border-b border-cream-border">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 spatial-tile bg-maroon-800 border border-gold/45 text-gold-light flex items-center justify-center shrink-0">
                      <Scissors className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-widest text-maroon-700 font-bold block">
                        Atelier Index
                      </span>
                      <h2 className="font-serif font-bold text-lg text-chocolate-900 leading-tight">
                        Tailoring Home
                      </h2>
                    </div>
                  </div>
                  <Badge variant="maroon" size="xs">
                    Live Catalogue
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="bg-cream rounded-xl p-3 border border-cream-border">
                    <span className="block font-serif font-bold text-2xl text-chocolate-900 tabular-nums">
                      {loading ? '—' : items.length}
                    </span>
                    <span className="text-[11px] text-chocolate-600 font-sans">
                      Published Cuts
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
                    href="#bohra-men"
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-cream/80 hover:bg-maroon-50 border border-cream-border hover:border-maroon-200 transition-colors"
                  >
                    <span className="font-medium">Bohra Men&apos;s Wear</span>
                    <ArrowRight className="h-3.5 w-3.5 text-maroon-700" />
                  </a>
                  <a
                    href="#bohra-women"
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-cream/80 hover:bg-maroon-50 border border-cream-border hover:border-maroon-200 transition-colors"
                  >
                    <span className="font-medium">Rida, Pardi &amp; Ghagra</span>
                    <ArrowRight className="h-3.5 w-3.5 text-maroon-700" />
                  </a>
                  <a
                    href="#school-uniforms"
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-cream/80 hover:bg-maroon-50 border border-cream-border hover:border-maroon-200 transition-colors"
                  >
                    <span className="font-medium">MSB &amp; ABN Uniforms</span>
                    <ArrowRight className="h-3.5 w-3.5 text-maroon-700" />
                  </a>
                </div>

                <p className="text-[11px] text-chocolate-600 font-sans border-t border-cream-border pt-3">
                  Click <strong className="text-forest-900">View Photo</strong> on any catalogue card to inspect original uploaded photographs.
                </p>
              </div>
            </ParallaxLayer>
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* STICKY SMART CATEGORY NAVIGATION, SEARCH & PHOTO FILTER TOOLBAR        */}
      {/* ====================================================================== */}
      <CatalogueToolbar
        title="Catalogue Jump Navigation"
        icon={Scissors}
        quickNav={hero.quickNav}
        sectionIds={sectionIds}
        categoryCounts={categoryCounts}
        isLoadingCatalogue={loading}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        photosOnly={photosOnly}
        onTogglePhotosOnly={() => setPhotosOnly((prev) => !prev)}
        totalCount={items.length}
        filteredCount={filteredItems.length}
        withPhotoCount={withPhotoCount}
        accentVariant="maroon"
        searchPlaceholder="Search Kurta, Rida, Uniforms, Suits..."
        onClearFilters={handleClearFilters}
      />

      {isFiltering && !loading && filteredItems.length === 0 && (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 animate-tab-fade">
          <div className="spatial-plane rounded-2xl border-dashed border-gold/60 p-8 text-center space-y-3">
            <Search className="h-7 w-7 text-gold-dark mx-auto opacity-80" />
            <h3 className="font-serif font-bold text-lg text-chocolate-900">
              No Matching Tailoring Offerings
            </h3>
            <p className="text-xs sm:text-sm text-chocolate-600 font-sans">
              No items matched your current search or photo filter. Reset filters to view all published atelier offerings.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={handleClearFilters}>
              Show All Tailoring Offerings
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
                  Atelier Catalogue Connection Notice
                </h4>
                <p className="text-xs text-chocolate-700 mt-1 font-sans leading-relaxed">
                  We are currently refreshing our live bespoke offering records. If items do not load below, please contact our master tailor directly by phone for full bespoke consultations.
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
      {/* 2. BOHRA MEN'S WEAR: KURTA, SAYA & IZAAR                                */}
      {/* ====================================================================== */}
      <section
        id={bohraMenswear.id}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-cream-border">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <span className="editorial-chapter-num text-xl sm:text-2xl">01</span>
                <Badge variant="gold" size="xs" icon={Sparkles}>
                  {bohraMenswear.communityBadge}
                </Badge>
                <Badge variant="maroon" size="xs">
                  Prominent Visibility
                </Badge>
              </div>
              <h2 className="text-3xl sm:text-4xl font-serif font-bold text-chocolate-900 tracking-tight">
                {bohraMenswear.title}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-chocolate-600 max-w-2xl font-sans leading-relaxed">
                {bohraMenswear.subtitle}
              </p>
            </div>

            <div className="shrink-0">
              <Button
                href={getWhatsAppInquiryUrl("Bohra Men's Wear (Kurta, Saya, Izaar)")}
                variant="gold"
                size="sm"
                icon={MessageCircle}
                target="_blank"
                rel="noopener noreferrer"
              >
                Inquire Bohra Men's Wear
              </Button>
            </div>
          </div>

          <div className="editorial-notice-strip p-3.5 mb-8 text-xs text-chocolate-700 font-sans flex items-start gap-2.5">
            <Sparkle className="h-4 w-4 text-gold-dark shrink-0 mt-0.5" />
            <span>{bohraMenswear.notice}</span>
          </div>
        </ScrollReveal>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <CatalogueCardSkeleton />
            <CatalogueCardSkeleton />
            <CatalogueCardSkeleton />
            <CatalogueCardSkeleton />
          </div>
        ) : bohraMenItems.length === 0 ? (
          <EmptyCategoryNotice categoryTitle={bohraMenswear.title} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {bohraMenItems.map((item, idx) => (
              <ScrollReveal key={item.id} delay={((idx % 4) + 1) * 70} className="h-full">
                <CatalogueItemCard
                  item={item}
                  business="tailoring"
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
      {/* 3. BOHRA WOMEN'S WEAR: RIDA, PARDI & GHAGRA                            */}
      {/* ====================================================================== */}
      <section
        id={bohraWomenswear.id}
        className="bg-cream py-16 md:py-24 border-y border-cream-border scroll-mt-24 md:scroll-mt-28"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-cream-border">
              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <span className="editorial-chapter-num text-xl sm:text-2xl">02</span>
                  <Badge variant="gold" size="xs" icon={Sparkles}>
                    {bohraWomenswear.communityBadge}
                  </Badge>
                  <Badge variant="maroon" size="xs">
                    Artisanal Craftsmanship
                  </Badge>
                </div>
                <h2 className="text-3xl sm:text-4xl font-serif font-bold text-chocolate-900 tracking-tight">
                  {bohraWomenswear.title}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-chocolate-600 max-w-2xl font-sans leading-relaxed">
                  {bohraWomenswear.subtitle}
                </p>
              </div>

              <div className="shrink-0">
                <Button
                  href={getWhatsAppInquiryUrl("Bohra Women's Wear (Rida, Pardi, Ghagra)")}
                  variant="gold"
                  size="sm"
                  icon={MessageCircle}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Inquire Rida Stitching
                </Button>
              </div>
            </div>

            <div className="editorial-notice-strip p-3.5 mb-8 text-xs text-chocolate-700 font-sans flex items-start gap-2.5">
              <Sparkle className="h-4 w-4 text-gold-dark shrink-0 mt-0.5" />
              <span>{bohraWomenswear.notice}</span>
            </div>
          </ScrollReveal>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <CatalogueCardSkeleton />
              <CatalogueCardSkeleton />
              <CatalogueCardSkeleton />
              <CatalogueCardSkeleton />
            </div>
          ) : bohraWomenItems.length === 0 ? (
            <EmptyCategoryNotice categoryTitle={bohraWomenswear.title} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {bohraWomenItems.map((item, idx) => (
                <ScrollReveal key={item.id} delay={((idx % 4) + 1) * 70} className="h-full">
                  <CatalogueItemCard
                    item={item}
                    business="tailoring"
                    isHighlighted
                    inquiryHref={getWhatsAppInquiryUrl(item.inquirySubject || item.title)}
                    onViewPhoto={setViewerItem}
                  />
                </ScrollReveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 4. SCHOOL UNIFORMS (SEPARATE MSB AND ABN CATEGORIES)                   */}
      {/* ====================================================================== */}
      <section
        id={schoolUniforms.id}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <SectionHeading
            chapter="03"
            eyebrow={schoolUniforms.eyebrow}
            title={schoolUniforms.title}
            subtitle={schoolUniforms.subtitle}
            align="left"
          />

          <div className="mt-4 mb-10 editorial-notice-strip p-4 sm:p-5 text-xs text-chocolate-700 font-sans leading-relaxed flex items-start gap-3">
            <GraduationCap className="h-5 w-5 text-maroon-800 shrink-0 mt-0.5" />
            <div>
              <strong className="text-maroon-900 block mb-1">
                Official Dress Code Compliance:
              </strong>
              {schoolUniforms.notice}
            </div>
          </div>
        </ScrollReveal>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <CatalogueCardSkeleton />
            <CatalogueCardSkeleton />
          </div>
        ) : schoolUniformItems.length === 0 ? (
          <EmptyCategoryNotice categoryTitle={schoolUniforms.title} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {schoolUniformItems.map((school, idx) => (
              <ScrollReveal key={school.id} delay={(idx + 1) * 100} className="h-full">
                <CatalogueItemCard
                  item={school}
                  business="tailoring"
                  isSchool
                  detailsHeading="Key Tailoring Standards:"
                  inquiryHref={getWhatsAppInquiryUrl(school.inquirySubject || school.title)}
                  inquiryLabel={`Inquire for ${school.title}`}
                  onViewPhoto={setViewerItem}
                />
              </ScrollReveal>
            ))}
          </div>
        )}
      </section>

      {/* ====================================================================== */}
      {/* 5. MEN'S WEAR: SHIRTS, TROUSERS, SUITS & BLAZERS                       */}
      {/* ====================================================================== */}
      <section
        id={mensWear.id}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-cream-border">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <span className="editorial-chapter-num text-xl sm:text-2xl">04</span>
                <Badge variant="chocolate" size="xs">
                  Gentlemen's Atelier
                </Badge>
              </div>
              <h2 className="text-3xl sm:text-4xl font-serif font-bold text-chocolate-900 tracking-tight">
                {mensWear.title}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-chocolate-600 max-w-2xl font-sans leading-relaxed">
                {mensWear.subtitle}
              </p>
            </div>

            <div className="shrink-0">
              <Button
                href={getWhatsAppInquiryUrl("Gentlemen's Suiting & Menswear")}
                variant="outline"
                size="sm"
                icon={MessageCircle}
                target="_blank"
                rel="noopener noreferrer"
              >
                Inquire Men's Formals
              </Button>
            </div>
          </div>
        </ScrollReveal>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <CatalogueCardSkeleton />
            <CatalogueCardSkeleton />
            <CatalogueCardSkeleton />
            <CatalogueCardSkeleton />
          </div>
        ) : menItems.length === 0 ? (
          <EmptyCategoryNotice categoryTitle={mensWear.title} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {menItems.map((item, idx) => (
              <ScrollReveal key={item.id} delay={idx * 80} className="h-full">
                <CatalogueItemCard
                  item={item}
                  business="tailoring"
                  inquiryHref={getWhatsAppInquiryUrl(item.inquirySubject || item.title)}
                  onViewPhoto={setViewerItem}
                />
              </ScrollReveal>
            ))}
          </div>
        )}
      </section>

      {/* ====================================================================== */}
      {/* 6. WOMEN'S WEAR: BLOUSES, DRESSES & OTHER STITCHING                    */}
      {/* ====================================================================== */}
      <section
        id={womensWear.id}
        className="bg-cream py-16 md:py-24 border-y border-cream-border scroll-mt-24 md:scroll-mt-28"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-cream-border">
              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <span className="editorial-chapter-num text-xl sm:text-2xl">05</span>
                  <Badge variant="maroon" size="xs">
                    Ladies' Couture
                  </Badge>
                </div>
                <h2 className="text-3xl sm:text-4xl font-serif font-bold text-chocolate-900 tracking-tight">
                  {womensWear.title}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-chocolate-600 max-w-2xl font-sans leading-relaxed">
                  {womensWear.subtitle}
                </p>
              </div>

              <div className="shrink-0">
                <Button
                  href={getWhatsAppInquiryUrl("Women's Tailoring & Blouse Fitting")}
                  variant="maroonOutline"
                  size="sm"
                  icon={MessageCircle}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Inquire Women's Wear
                </Button>
              </div>
            </div>
          </ScrollReveal>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <CatalogueCardSkeleton />
              <CatalogueCardSkeleton />
              <CatalogueCardSkeleton />
              <CatalogueCardSkeleton />
            </div>
          ) : womenItems.length === 0 ? (
            <EmptyCategoryNotice categoryTitle={womensWear.title} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {womenItems.map((item, idx) => (
                <ScrollReveal key={item.id} delay={idx * 80} className="h-full">
                  <CatalogueItemCard
                    item={item}
                    business="tailoring"
                    inquiryHref={getWhatsAppInquiryUrl(item.inquirySubject || item.title)}
                    onViewPhoto={setViewerItem}
                  />
                </ScrollReveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 7. CHILDREN'S WEAR AND ALTERATIONS                                     */}
      {/* ====================================================================== */}
      <section
        id={childrenAndAlterations.id}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-cream-border">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <span className="editorial-chapter-num text-xl sm:text-2xl">06</span>
                <Badge variant="chocolate" size="xs">
                  Youth Tailoring & Restyling
                </Badge>
              </div>
              <h2 className="text-3xl sm:text-4xl font-serif font-bold text-chocolate-900 tracking-tight">
                {childrenAndAlterations.title}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-chocolate-600 max-w-2xl font-sans leading-relaxed">
                {childrenAndAlterations.subtitle}
              </p>
            </div>

            <div className="shrink-0">
              <Button
                href={getWhatsAppInquiryUrl("Children's Tailoring or Alterations")}
                variant="outline"
                size="sm"
                icon={MessageCircle}
                target="_blank"
                rel="noopener noreferrer"
              >
                Inquire Alterations
              </Button>
            </div>
          </div>
        </ScrollReveal>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <CatalogueCardSkeleton />
            <CatalogueCardSkeleton />
            <CatalogueCardSkeleton />
            <CatalogueCardSkeleton />
          </div>
        ) : childrenItems.length === 0 ? (
          <EmptyCategoryNotice categoryTitle={childrenAndAlterations.title} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {childrenItems.map((item, idx) => (
              <ScrollReveal key={item.id} delay={idx * 80} className="h-full">
                <CatalogueItemCard
                  item={item}
                  business="tailoring"
                  inquiryHref={getWhatsAppInquiryUrl(item.inquirySubject || item.title)}
                  onViewPhoto={setViewerItem}
                />
              </ScrollReveal>
            ))}
          </div>
        )}
      </section>

      {/* ====================================================================== */}
      {/* 8. THE 4-STEP BESPOKE TAILORING PROCESS (Parallax Storytelling)        */}
      {/* ====================================================================== */}
      <section
        id="process"
        className="relative overflow-hidden bg-cream py-16 md:py-24 border-y border-cream-border shadow-inner scroll-mt-24 md:scroll-mt-28"
      >
        <ParallaxLayer
          speed={-0.1}
          maxOffset={24}
          className="absolute -inset-6 pointer-events-none opacity-45"
        >
          <div className="absolute top-6 right-12 w-72 h-72 rounded-full bg-gold/15 blur-3xl" />
          <div className="absolute bottom-6 left-12 w-72 h-72 rounded-full bg-maroon-200/35 blur-3xl" />
        </ParallaxLayer>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionHeading
              chapter="07"
              eyebrow="Atelier Standards"
              title="The Bespoke Crafting Journey"
              subtitle="Every bespoke piece passes through four meticulous stages to ensure poise, comfort, and an enduring hand-tailored fit."
              align="left"
            />
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-12">
            {process.map((item, idx) => {
              const IconComponent = processIconMap[item.icon] || Scissors;
              const isExpanded = expandedProcessStep === idx;
              const stageChecklist = [
                ['Occasion, drape & silhouette discussion', 'Cloth & lining pairing recommendation', 'Clear stitch timeline estimate'],
                ['Shoulder slope & posture notation', 'Comfort allowance & hem inlay planning', 'Saved profile for effortless re-orders'],
                ['Single-piece master pattern chalking', 'Matched seam tension & pressed canvas', 'Daylight thread-tone inspection'],
                ['Live mirror balance & sleeve pitch check', 'Micro-adjustments prior to final finish', 'Steam press & garment care briefing'],
              ][idx] || [];

              return (
                <ScrollReveal key={idx} delay={idx * 80}>
                  <div
                    className={`spatial-plane p-6 sm:p-7 rounded-2xl flex flex-col justify-between h-full transition-all duration-300 ${
                      isExpanded
                        ? 'border-gold/80 shadow-[0_18px_36px_-10px_rgba(46,28,20,0.16)] ring-1 ring-gold/40'
                        : 'spatial-hover hover:border-gold/60'
                    }`}
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => setExpandedProcessStep((prev) => (prev === idx ? -1 : idx))}
                        aria-expanded={isExpanded}
                        className="w-full text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between mb-4">
                          <span className="font-serif text-3xl font-bold text-gold-dark tabular-nums">
                            {item.step}
                          </span>
                          <div className="flex items-center gap-2">
                            <div className="h-10 w-10 spatial-tile bg-cream text-maroon-800 flex items-center justify-center border border-cream-border">
                              <IconComponent className="h-5 w-5" />
                            </div>
                            <ChevronDown
                              className={`h-4 w-4 text-chocolate-500 transition-transform duration-200 ${
                                isExpanded ? 'rotate-180 text-maroon-800' : ''
                              }`}
                            />
                          </div>
                        </div>

                        <h3 className="font-serif font-bold text-lg text-chocolate-900 mb-2">
                          {item.title}
                        </h3>
                        <p className="text-xs text-chocolate-600 leading-relaxed font-sans">
                          {item.desc}
                        </p>
                      </button>

                      {isExpanded && stageChecklist.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-cream-border space-y-2">
                          <span className="text-[10px] uppercase tracking-wider font-bold text-maroon-800 block">
                            Inside Stage {item.step}
                          </span>
                          <ul className="space-y-1.5">
                            {stageChecklist.map((point, pIdx) => (
                              <li
                                key={pIdx}
                                className="flex items-start gap-2 text-[11px] text-chocolate-700 font-sans"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 text-forest-800 shrink-0 mt-0.5" />
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                          <a
                            href={getWhatsAppInquiryUrl(`Fitting Stage ${item.step} — ${item.title}`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 hover:underline pt-1"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Book Fitting Step on WhatsApp</span>
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="pt-4 mt-4 border-t border-cream-border flex items-center justify-between text-[11px] text-chocolate-500 font-sans">
                      <span>Stage {item.step} of 04</span>
                      <button
                        type="button"
                        onClick={() => setExpandedProcessStep((prev) => (prev === idx ? -1 : idx))}
                        className="text-maroon-800 font-semibold hover:underline cursor-pointer"
                      >
                        {isExpanded ? 'Hide Details' : 'Fitting Details'}
                      </button>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 9. OFFICIAL ATELIER CONTACT DETAILS                                    */}
      {/* ====================================================================== */}
      <section
        id="consultation"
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
                      <span className="text-cream/65 block text-[11px]">Shared Boutique Address</span>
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
        shopName="Tailoring Home"
        ownerName={contact.owner}
        phone={contact.phone}
        whatsapp={contact.whatsapp}
        whatsappMessage={`Hello ${contact.owner}, I would like to inquire about Tailoring Home offerings.`}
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

export default TailoringHomePage;
