import React from 'react';
import { Link } from 'react-router-dom';
import {
  Scissors,
  Layers,
  ArrowRight,
  ShieldCheck,
  Ruler,
  Eye,
  Clock,
  Phone,
  MapPin,
  Sparkles,
  CheckCircle2,
  ExternalLink,
  User,
  MessageCircle,
  Camera,
} from 'lucide-react';

import {
  Button,
  Card,
  SectionHeading,
  Badge,
  ImageContainer,
  ScrollReveal,
  Pagination,
  EnsemblePairingShowcase,
} from '../../components/common';

import { homeContent } from '../../data/homeContent';
import { ROUTES, buildWhatsAppUrl } from '../../constants/navigation';
import { fetchPublishedGallery } from '../../services/firebase/gallery.service';
import { fetchPublishedCatalogue } from '../../services/firebase/catalogue.service';
import { BUSINESS_TYPES } from '../../constants/catalogue';
import { getCatalogueItemPhotos } from '../../utils/cataloguePhotos';

export const HomePage = () => {
  const {
    hero,
    businessIntros,
    tailoringHighlights,
    tailoringFilterTabs = [],
    fabricHighlights,
    fabricFilterTabs = [],
    whyChooseUs,
    contact,
  } = homeContent;

  const [liveGalleryPhotos, setLiveGalleryPhotos] = React.useState([]);
  const [liveGalleryLoaded, setLiveGalleryLoaded] = React.useState(false);

  React.useEffect(() => {
    let isMounted = true;
    Promise.allSettled([
      fetchPublishedGallery(),
      fetchPublishedCatalogue({ business: BUSINESS_TYPES.TAILORING }),
      fetchPublishedCatalogue({ business: BUSINESS_TYPES.FABRIC }),
    ]).then(([galleryRes, tailoringRes, fabricRes]) => {
      if (!isMounted) return;
      const seenUrls = new Set();
      const collected = [];

      const galleryItems =
        galleryRes.status === 'fulfilled' && Array.isArray(galleryRes.value?.items)
          ? galleryRes.value.items
          : [];

      galleryItems.forEach((it) => {
        if (collected.length >= 4) return;
        const url = it.image || it.url;
        if (!url || seenUrls.has(url)) return;
        seenUrls.add(url);
        collected.push({
          id: it.id || `gal-${collected.length}`,
          image: url,
          title: it.title || 'Atelier Creation',
          shop: it.shop || 'Gallery Archive',
          tag: it.tag || it.category || 'Published Photo',
          category: it.category || 'Gallery',
          description: it.description || 'Original photograph from Saifee Nagar atelier.',
          to: `${ROUTES.GALLERY}${it.id ? `?item=${encodeURIComponent(it.id)}` : ''}`,
        });
      });

      const addCataloguePhotos = (res, businessLabel, baseRoute) => {
        const list = res.status === 'fulfilled' && Array.isArray(res.value) ? res.value : [];
        list.forEach((it) => {
          if (collected.length >= 4) return;
          const photos = getCatalogueItemPhotos(it);
          const url = photos[0]?.url;
          if (!url || seenUrls.has(url)) return;
          seenUrls.add(url);
          collected.push({
            id: `${baseRoute}-${it.id || collected.length}`,
            image: url,
            title: it.title || it.name || 'Catalogue Piece',
            shop: businessLabel,
            tag: it.categoryLabel || it.subcategory || businessLabel,
            category: it.category || businessLabel,
            description: it.description || it.craftNote || 'Published boutique catalogue photograph.',
            to: `${baseRoute}${it.id ? `?item=${encodeURIComponent(it.id)}` : ''}`,
          });
        });
      };

      if (collected.length < 4) {
        addCataloguePhotos(tailoringRes, 'Tailoring Home', ROUTES.TAILORING);
      }
      if (collected.length < 4) {
        addCataloguePhotos(fabricRes, 'Fabric Home', ROUTES.FABRIC);
      }

      setLiveGalleryPhotos(collected.slice(0, 4));
      setLiveGalleryLoaded(true);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  // Active filter state for category tabs
  const [activeTailoringFilter, setActiveTailoringFilter] = React.useState('all');
  const [activeFabricFilter, setActiveFabricFilter] = React.useState('all');
  const [tailoringPage, setTailoringPage] = React.useState(1);
  const TAILORING_PAGE_SIZE = 4;
  const [fabricPage, setFabricPage] = React.useState(1);
  const FABRIC_PAGE_SIZE = 4;

  // Filtered lists
  const filteredTailoring = React.useMemo(() => {
    if (activeTailoringFilter === 'all') return tailoringHighlights;
    return tailoringHighlights.filter((item) => item.group === activeTailoringFilter);
  }, [activeTailoringFilter, tailoringHighlights]);

  const totalTailoringPages = Math.ceil(filteredTailoring.length / TAILORING_PAGE_SIZE);

  const paginatedTailoring = React.useMemo(() => {
    const start = (tailoringPage - 1) * TAILORING_PAGE_SIZE;
    return filteredTailoring.slice(start, start + TAILORING_PAGE_SIZE);
  }, [tailoringPage, filteredTailoring]);

  const filteredFabric = React.useMemo(() => {
    if (activeFabricFilter === 'all') return fabricHighlights;
    return fabricHighlights.filter((item) => item.group === activeFabricFilter);
  }, [activeFabricFilter, fabricHighlights]);

  const totalFabricPages = Math.ceil(filteredFabric.length / FABRIC_PAGE_SIZE);

  const paginatedFabric = React.useMemo(() => {
    const start = (fabricPage - 1) * FABRIC_PAGE_SIZE;
    return filteredFabric.slice(start, start + FABRIC_PAGE_SIZE);
  }, [fabricPage, filteredFabric]);

  // Tab counts
  const getTailoringCount = (tabId) => {
    if (tabId === 'all') return tailoringHighlights.length;
    return tailoringHighlights.filter((item) => item.group === tabId).length;
  };

  const getFabricCount = (tabId) => {
    if (tabId === 'all') return fabricHighlights.length;
    return fabricHighlights.filter((item) => item.group === tabId).length;
  };

  // Icon mapping for Why Choose Us section
  const iconMap = {
    Scissors: Scissors,
    ShieldCheck: ShieldCheck,
    Layers: Layers,
    Ruler: Ruler,
    Eye: Eye,
    Clock: Clock,
  };

  return (
    <div className="space-y-20 md:space-y-28 pb-20">
      {/* ====================================================================== */}
      {/* 1. HERO SECTION                                                        */}
      {/* ====================================================================== */}
      <section
        id="overview"
        className="relative bg-chocolate-950 text-ivory overflow-hidden border-b border-gold/30 scroll-mt-24 md:scroll-mt-28"
      >
        {/* Background Image with Dark Chocolate / Maroon Gradient Overlay */}
        <div className="absolute inset-0 z-0">
          {hero.backgroundImage && (
            <img
              src={hero.backgroundImage}
              alt="Tailoring atelier and luxury fabrics backdrop"
              className="animate-hero-bg w-full h-full object-cover object-center opacity-40 scale-105"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-chocolate-950/85 via-chocolate-900/75 to-chocolate-950/92" />
          <div className="absolute -top-24 left-1/4 h-96 w-96 rounded-full bg-gold/25 blur-[110px]" />
          <div className="absolute bottom-0 right-1/5 h-96 w-96 rounded-full bg-maroon-600/30 blur-[110px]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-80 w-80 rounded-full bg-forest-600/20 blur-[120px]" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-18 sm:py-26 lg:py-30">
          <div className="max-w-4xl mx-auto liquid-glass-dark glass-sheen rounded-[2rem] border border-white/25 p-7 sm:p-12 lg:p-14 text-center">
            {/* Eyebrow Badge */}
            <div className="animate-hero-badge inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/12 backdrop-blur-xl border border-white/30 text-gold-light mb-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]">
              <Sparkles className="h-3.5 w-3.5 text-gold" />
              <span className="text-xs font-semibold tracking-widest uppercase font-sans text-gold-shimmer">
                {hero.badge}
              </span>
            </div>

            {/* Premium Headline */}
            <h1 className="animate-hero-headline headline-masked text-4xl sm:text-5xl lg:text-6xl font-serif font-bold tracking-tight leading-tight max-w-4xl mx-auto text-ivory">
              {hero.headline}
            </h1>

            {/* Introduction */}
            <p className="animate-hero-subtitle mt-6 text-base sm:text-lg text-ivory/90 max-w-2xl mx-auto leading-relaxed font-sans">
              {hero.subheadline}
            </p>

            {/* Dual Navigation Buttons */}
            <div className="animate-hero-cta mt-9 flex flex-wrap items-center justify-center gap-4">
              <Button
                to={hero.primaryCta.to}
                variant="primary"
                size="lg"
                icon={Scissors}
                className="shadow-md hover:shadow-lg"
              >
                {hero.primaryCta.label}
              </Button>
              <Button
                to={hero.secondaryCta.to}
                variant="gold"
                size="lg"
                icon={Layers}
                className="shadow-md hover:shadow-lg text-chocolate-950 font-semibold"
              >
                {hero.secondaryCta.label}
              </Button>
            </div>

            {/* Highlights Liquid Glass Pill Dock */}
            <div className="animate-hero-highlights mt-10 pt-7 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto text-xs sm:text-sm text-ivory/90 font-sans">
              {hero.highlights.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-gold shrink-0"></span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 2. BUSINESS INTRODUCTION (Tailoring Home & Fabric Home)                */}
      {/* ====================================================================== */}
      <section
        id="boutiques"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <SectionHeading
            eyebrow="Two Distinct Entities"
            title="Curated Under One Prestigious Roof"
            subtitle="Explore the separate disciplines of our master bespoke tailoring studio and our premier repository of certified fine textiles."
          />
        </ScrollReveal>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 mt-12">
          {/* Card 1: Tailoring Home */}
          <ScrollReveal delay={100} className="h-full">
            <Card
              variant="default"
              padding="none"
              className="group overflow-hidden border-2 border-maroon-100 hover:border-maroon-300 transition-all duration-300 flex flex-col justify-between h-full"
            >
            <div>
              {/* Image Showcase */}
              <ImageContainer
                src={businessIntros.tailoring.image}
                alt="Tailoring Home master tailoring studio"
                aspectRatio="landscape"
                category="tailoring"
                badge={businessIntros.tailoring.badge}
                title={businessIntros.tailoring.name}
                subtitle={businessIntros.tailoring.tagline}
              />

              <div className="p-7 sm:p-9 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-maroon-800/92 backdrop-blur-md text-gold flex items-center justify-center border border-gold/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]">
                      <Scissors className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="font-serif text-2xl sm:text-3xl font-bold text-chocolate-900">
                        {businessIntros.tailoring.name}
                      </h3>
                      <p className="text-xs uppercase tracking-wider text-maroon-700 font-semibold font-sans">
                        {businessIntros.tailoring.tagline}
                      </p>
                    </div>
                  </div>
                  <Badge variant="maroon" size="sm">
                    {businessIntros.tailoring.badge}
                  </Badge>
                </div>

                <p className="text-sm text-chocolate-600 leading-relaxed font-sans">
                  {businessIntros.tailoring.description}
                </p>

                <div className="space-y-2.5 pt-2 border-t border-cream-border text-xs sm:text-sm text-chocolate-700">
                  {businessIntros.tailoring.features.map((feature, i) => (
                    <div key={i} className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-maroon-700 shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-7 sm:p-9 pt-0">
              <Button
                to={businessIntros.tailoring.ctaTo}
                variant="maroonOutline"
                fullWidth
                icon={ArrowRight}
                iconPosition="right"
                className="justify-between"
              >
                {businessIntros.tailoring.ctaText}
              </Button>
            </div>
          </Card>
        </ScrollReveal>

          {/* Card 2: Fabric Home */}
          <ScrollReveal delay={200} className="h-full">
            <Card
              variant="default"
              padding="none"
              className="group overflow-hidden border-2 border-chocolate-200 hover:border-chocolate-400 transition-all duration-300 flex flex-col justify-between h-full"
            >
            <div>
              {/* Image Showcase */}
              <ImageContainer
                src={businessIntros.fabric.image}
                alt="Fabric Home luxury textiles collection"
                aspectRatio="landscape"
                category="fabric"
                badge={businessIntros.fabric.badge}
                title={businessIntros.fabric.name}
                subtitle={businessIntros.fabric.tagline}
              />

              <div className="p-7 sm:p-9 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-chocolate-800/92 backdrop-blur-md text-gold flex items-center justify-center border border-gold/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
                      <Layers className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="font-serif text-2xl sm:text-3xl font-bold text-chocolate-900">
                        {businessIntros.fabric.name}
                      </h3>
                      <p className="text-xs uppercase tracking-wider text-chocolate-600 font-semibold font-sans">
                        {businessIntros.fabric.tagline}
                      </p>
                    </div>
                  </div>
                  <Badge variant="chocolate" size="sm">
                    {businessIntros.fabric.badge}
                  </Badge>
                </div>

                <p className="text-sm text-chocolate-600 leading-relaxed font-sans">
                  {businessIntros.fabric.description}
                </p>

                <div className="space-y-2.5 pt-2 border-t border-cream-border text-xs sm:text-sm text-chocolate-700">
                  {businessIntros.fabric.features.map((feature, i) => (
                    <div key={i} className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-chocolate-700 shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-7 sm:p-9 pt-0">
              <Button
                to={businessIntros.fabric.ctaTo}
                variant="outline"
                fullWidth
                icon={ArrowRight}
                iconPosition="right"
                className="justify-between"
              >
                {businessIntros.fabric.ctaText}
              </Button>
            </div>
          </Card>
        </ScrollReveal>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 2B. TWIN-ATELIER ENSEMBLE PAIRING SHOWCASE                             */}
      {/* ====================================================================== */}
      <EnsemblePairingShowcase />

      {/* ====================================================================== */}
      {/* 3. TAILORING HIGHLIGHTS (Stitching & Tailoring Service Categories)      */}
      {/* ====================================================================== */}
      <section
        id="tailoring-highlights"
        className="bg-cream/35 backdrop-blur-xs py-18 md:py-24 border-y border-white/60 scroll-mt-24 md:scroll-mt-28"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionHeading
              eyebrow="Sartorial Offerings"
              title="Tailoring Home Specialities"
              subtitle="Bespoke craftsmanship for Dawoodi Bohra traditional attire, official school uniforms, gentlemen's suits and fine alterations."
            />
          </ScrollReveal>

          {/* Category Filter Tabs */}
          {tailoringFilterTabs.length > 0 && (
            <ScrollReveal delay={100}>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-8 mb-10">
              {tailoringFilterTabs.map((tab) => {
                const isActive = activeTailoringFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTailoringFilter(tab.id);
                      setTailoringPage(1);
                    }}
                    type="button"
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-sans backdrop-blur-md transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-maroon-800/92 text-ivory font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] ring-2 ring-maroon-800/30'
                        : tab.isFeatured
                        ? 'bg-gold-faint/80 text-gold-dark hover:bg-amber-100/80 border border-gold/45 font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
                        : 'bg-ivory/75 hover:bg-ivory text-chocolate-700 hover:text-chocolate-900 border border-white/80 font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
                    }`}
                  >
                    {tab.isFeatured && <Sparkles className="h-3.5 w-3.5 text-gold-dark" />}
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-sans tabular-nums ${
                        isActive
                          ? 'bg-maroon-900/60 text-ivory'
                          : 'bg-cream-border/70 text-chocolate-600'
                      }`}
                    >
                      {getTailoringCount(tab.id)}
                    </span>
                  </button>
                );
              })}
            </div>
            </ScrollReveal>
          )}

          {/* Tailoring Category Cards Grid */}
          <div
            key={`${activeTailoringFilter}-${tailoringPage}`}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-tab-fade"
          >
            {paginatedTailoring.map((item, idx) => (
              <ScrollReveal key={item.id} delay={((idx % 4) + 1) * 70} className="h-full">
                <Card
                  variant="default"
                  padding="none"
                  className={`card-hover-boutique overflow-hidden flex flex-col justify-between h-full ${
                    item.isCommunitySpecial
                      ? 'border-2 border-gold/50 shadow-xs hover:border-gold ring-1 ring-gold/20'
                      : 'border border-cream-border hover:border-gold/60'
                  }`}
                >
                <div>
                  <ImageContainer
                    src={item.image}
                    alt={item.title}
                    aspectRatio="landscape"
                    category="tailoring"
                    gradient={item.gradient}
                    badge={item.category}
                    title={item.title}
                  />

                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <Badge
                        variant={item.badgeVariant || (item.isCommunitySpecial ? 'gold' : 'maroon')}
                        size="xs"
                        icon={item.isCommunitySpecial ? Sparkles : undefined}
                      >
                        {item.badge}
                      </Badge>
                      {item.isRepresentativeImage && (
                        <span className="text-[10px] text-chocolate-400 font-sans tracking-wide">
                          Sample Preview
                        </span>
                      )}
                    </div>

                    <h4 className="font-serif font-bold text-lg text-chocolate-900 mb-2">
                      {item.title}
                    </h4>
                    <p className="text-xs text-chocolate-600 leading-relaxed font-sans mb-3 line-clamp-3">
                      {item.description}
                    </p>

                    {item.notice && (
                      <p className="text-[11px] text-chocolate-600 bg-cream/65 backdrop-blur-md p-3 rounded-2xl border border-white/75 mb-3 font-sans leading-relaxed italic shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                        {item.notice}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-3 border-t border-cream-border">
                      {item.tags.map((tag, tagIdx) => (
                        <span
                          key={tagIdx}
                          className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-ivory/75 backdrop-blur-sm text-chocolate-700 border border-white/80"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-5 pt-0">
                  <Link
                    to={ROUTES.TAILORING}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-800 hover:text-maroon-900 transition-colors pt-2"
                  >
                    <span>View Service Details</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </Card>
            </ScrollReveal>
            ))}
          </div>

          {/* Pagination Controls */}
          <Pagination
            currentPage={tailoringPage}
            totalPages={totalTailoringPages}
            totalItems={filteredTailoring.length}
            itemsPerPage={TAILORING_PAGE_SIZE}
            onPageChange={setTailoringPage}
            targetId="tailoring-highlights"
            className="mt-8"
          />

          <ScrollReveal delay={150} className="mt-12 text-center">
            <Button
              to={ROUTES.TAILORING}
              variant="primary"
              size="md"
              icon={Scissors}
            >
              Explore Complete Tailoring Catalogue
            </Button>
          </ScrollReveal>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 4. FABRIC HIGHLIGHTS (Curated Fabric Varieties Preview)                */}
      {/* ====================================================================== */}
      <section
        id="fabric-highlights"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <SectionHeading
            eyebrow="Textile Repository"
            title="Curated Fabric Varieties"
            subtitle="Specialized Rida materials, Kurta-Saya Swiss lawns and cambrics, approved MSB & ABN uniform textiles alongside pure silks, Irish linens and luxury wools."
          />
        </ScrollReveal>

        {/* Category Filter Tabs */}
        {fabricFilterTabs.length > 0 && (
          <ScrollReveal delay={100}>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-8 mb-10">
              {fabricFilterTabs.map((tab) => {
                const isActive = activeFabricFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveFabricFilter(tab.id);
                      setFabricPage(1);
                    }}
                    type="button"
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-sans backdrop-blur-md transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-chocolate-800/92 text-ivory font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] ring-2 ring-chocolate-800/30'
                        : tab.isFeatured
                        ? 'bg-gold-faint/80 text-gold-dark hover:bg-amber-100/80 border border-gold/45 font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
                        : 'bg-ivory/75 hover:bg-ivory text-chocolate-700 hover:text-chocolate-900 border border-white/80 font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
                    }`}
                  >
                    {tab.isFeatured && <Sparkles className="h-3.5 w-3.5 text-gold-dark" />}
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-sans tabular-nums ${
                        isActive
                          ? 'bg-chocolate-950 text-ivory'
                          : 'bg-cream-border/70 text-chocolate-600'
                      }`}
                    >
                      {getFabricCount(tab.id)}
                    </span>
                  </button>
                );
              })}
            </div>
          </ScrollReveal>
        )}

        {/* Fabric Category Cards Grid */}
        <div
          key={`${activeFabricFilter}-${fabricPage}`}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-tab-fade"
        >
          {paginatedFabric.map((fabric, idx) => (
            <ScrollReveal key={fabric.id} delay={((idx % 4) + 1) * 70} className="h-full">
              <Card
                variant="default"
                padding="none"
                className={`card-hover-boutique overflow-hidden flex flex-col justify-between h-full ${
                  fabric.isCommunitySpecial
                    ? 'border-2 border-gold/50 shadow-xs hover:border-gold ring-1 ring-gold/20'
                    : 'border border-cream-border hover:border-gold/60'
                }`}
              >
              <div>
                <ImageContainer
                  src={fabric.image}
                  alt={fabric.name}
                  aspectRatio="landscape"
                  category="fabric"
                  gradient={fabric.gradient}
                  badge={fabric.origin}
                  title={fabric.name}
                />

                <div className="p-5">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <Badge
                      variant={fabric.badgeVariant || (fabric.isCommunitySpecial ? 'gold' : 'chocolate')}
                      size="xs"
                      icon={fabric.isCommunitySpecial ? Sparkles : undefined}
                    >
                      {fabric.badge}
                    </Badge>
                    {fabric.isRepresentativeImage && (
                      <span className="text-[10px] text-chocolate-400 font-sans tracking-wide">
                        Sample Preview
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] text-chocolate-500 font-sans mb-1 font-medium">
                    Weave: {fabric.weaveType}
                  </div>
                  <h4 className="font-serif font-bold text-lg text-chocolate-900 mb-2">
                    {fabric.name}
                  </h4>
                  <p className="text-xs text-chocolate-600 leading-relaxed font-sans mb-3 line-clamp-3">
                    {fabric.description}
                  </p>

                  <div className="bg-cream/65 backdrop-blur-md p-3 rounded-2xl border border-white/75 text-[11px] text-chocolate-700 mb-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                    <span className="font-semibold text-chocolate-900">Recommended For: </span>
                    <span>{fabric.idealFor}</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-3 border-t border-cream-border">
                    {fabric.tags.map((tag, tagIdx) => (
                      <span
                        key={tagIdx}
                        className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-ivory/75 backdrop-blur-sm text-chocolate-700 border border-white/80"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-5 pt-0">
                <Link
                  to={ROUTES.FABRIC}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-chocolate-800 hover:text-chocolate-900 transition-colors pt-2"
                >
                  <span>Explore Textile Specs</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </Card>
          </ScrollReveal>
          ))}
        </div>

        {/* Pagination Controls */}
        <Pagination
          currentPage={fabricPage}
          totalPages={totalFabricPages}
          totalItems={filteredFabric.length}
          itemsPerPage={FABRIC_PAGE_SIZE}
          onPageChange={setFabricPage}
          targetId="fabric-highlights"
          className="mt-8"
        />

        <ScrollReveal delay={150} className="mt-12 text-center">
          <Button
            to={ROUTES.FABRIC}
            variant="secondary"
            size="md"
            icon={Layers}
          >
            Explore Complete Fabric Archive
          </Button>
        </ScrollReveal>
      </section>

      {/* ====================================================================== */}
      {/* 5. GALLERY PREVIEW (Selection of Sample Photographs)                   */}
      {/* ====================================================================== */}
      <section
        id="gallery-preview"
        className="bg-cream/35 backdrop-blur-xs py-18 md:py-24 border-y border-white/60 scroll-mt-24 md:scroll-mt-28"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionHeading
              eyebrow="Visual Retrospective"
              title="Craftsmanship & Textile Gallery"
              subtitle="A curated glimpse of completed bespoke creations from Tailoring Home alongside distinct fabric weaves from Fabric Home."
            />
          </ScrollReveal>

          {!liveGalleryLoaded ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-12">
              {[0, 1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className="liquid-glass rounded-3xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[3/4] bg-cream-muted/70" />
                  <div className="p-5 space-y-2">
                    <div className="h-3 w-20 bg-cream-muted rounded" />
                    <div className="h-4 w-3/4 bg-cream-muted rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : liveGalleryPhotos.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-12">
              {liveGalleryPhotos.map((item, idx) => (
                <ScrollReveal key={item.id} delay={((idx % 4) + 1) * 70} className="h-full">
                  <Link to={item.to} className="block h-full group">
                    <Card
                      variant="default"
                      padding="none"
                      className="overflow-hidden flex flex-col justify-between h-full group-hover:border-gold transition-colors"
                    >
                      <ImageContainer
                        src={item.image}
                        alt={item.title}
                        aspectRatio="portrait"
                        category={item.category}
                        badge={item.shop}
                        title={item.title}
                      />

                      <div className="p-5">
                        <span className="text-[10px] uppercase tracking-wider text-gold-dark font-semibold block mb-1">
                          {item.tag}
                        </span>
                        <h4 className="font-serif font-bold text-base text-chocolate-900 mb-1 group-hover:text-maroon-800 transition-colors">
                          {item.title}
                        </h4>
                        <p className="text-xs text-chocolate-600 leading-relaxed font-sans line-clamp-2">
                          {item.description}
                        </p>
                      </div>
                    </Card>
                  </Link>
                </ScrollReveal>
              ))}
            </div>
          ) : (
            <div className="mt-12 liquid-glass rounded-3xl p-8 sm:p-10 text-center max-w-3xl mx-auto space-y-4">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-maroon-50/80 border border-maroon-200/70 text-maroon-800 mx-auto shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                <Camera className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <span className="text-[11px] uppercase tracking-widest text-gold-dark font-semibold block">
                  Authentic Original Photography Only
                </span>
                <h3 className="font-serif font-bold text-xl text-chocolate-900">
                  Live Atelier Creations Appear Here As Photos Are Published
                </h3>
                <p className="text-xs sm:text-sm text-chocolate-600 font-sans leading-relaxed max-w-xl mx-auto">
                  We showcase only genuine unedited photographs captured in our Saifee Nagar tailoring workshop and fabric showroom. Browse individual cuts and weaves in our live catalogues anytime.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Button to={ROUTES.TAILORING} variant="primary" size="sm" icon={Scissors}>
                  Tailoring Catalogue
                </Button>
                <Button to={ROUTES.FABRIC} variant="outline" size="sm" icon={Layers}>
                  Fabric Archive
                </Button>
              </div>
            </div>
          )}

          <ScrollReveal delay={150} className="mt-12 text-center">
            <Button
              to={ROUTES.GALLERY}
              variant="outline"
              size="md"
              icon={ExternalLink}
              iconPosition="right"
            >
              View Full Creation Gallery
            </Button>
          </ScrollReveal>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 2B. TWIN-ATELIER ENSEMBLE PAIRING SHOWCASE                             */}
      {/* ====================================================================== */}
      <EnsemblePairingShowcase />

      {/* ====================================================================== */}
      {/* 6. WHY CHOOSE US (Genuine Business Qualities)                          */}
      {/* ====================================================================== */}
      <section
        id="standards"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <SectionHeading
            eyebrow="Craftsmanship Values"
            title="Why Choose Tailoring Home & Fabric Home"
            subtitle="Our principles are anchored in generational pattern mastery, verified natural fiber sourcing, and pressure-free customer consultations."
          />
        </ScrollReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 mt-12">
          {whyChooseUs.map((pillar, idx) => {
            const Icon = iconMap[pillar.icon] || Scissors;

            return (
              <ScrollReveal key={pillar.id} delay={((idx % 3) + 1) * 90} className="h-full">
                <Card
                  variant="default"
                  className="flex flex-col justify-between h-full"
                >
                <div>
                  <div className="h-12 w-12 rounded-full bg-maroon-50/80 backdrop-blur-md text-maroon-800 flex items-center justify-center mb-5 border border-maroon-200/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                    <Icon className="h-6 w-6" />
                  </div>

                  <h4 className="font-serif font-bold text-xl text-chocolate-900 mb-2.5">
                    {pillar.title}
                  </h4>

                  <p className="text-xs sm:text-sm text-chocolate-600 leading-relaxed font-sans">
                    {pillar.description}
                  </p>
                </div>
              </Card>
            </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 7. OFFICIAL CONTACT & SHOP ADDRESS SECTION                             */}
      {/* ====================================================================== */}
      <section
        id="consultation"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <div className="liquid-glass-dark bg-gradient-to-br from-forest-950/92 via-forest-900/88 to-forest-950/92 text-ivory rounded-3xl p-8 sm:p-12 lg:p-14 border border-gold/40 relative overflow-hidden">
          {/* Subtle Background Ornament */}
          <div className="absolute -right-12 -bottom-12 opacity-5 pointer-events-none">
            <Scissors className="h-96 w-96 text-gold" />
          </div>

          <div className="relative z-10 max-w-3xl mb-10">
            <Badge variant="gold" size="xs" className="mb-3 text-chocolate-950 font-semibold">
              {contact.badge}
            </Badge>

            <h3 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold mb-4 text-ivory">
              {contact.title}
            </h3>

            <p className="text-ivory/85 text-sm sm:text-base leading-relaxed font-sans">
              {contact.subtitle}
            </p>
          </div>

          {/* Dual Shop Contact Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
            {/* Tailoring Home Contact Card */}
            <div className="bg-white/10 backdrop-blur-xl p-6 rounded-3xl border border-gold/30 space-y-4 shadow-[inset_0_1px_0_rgba(223,199,143,0.28)]">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <Scissors className="h-5 w-5 text-gold" />
                  <span className="font-serif font-bold text-lg text-ivory">
                    {contact.tailoringContact.shop}
                  </span>
                </div>
                <Badge variant="gold" size="xs">
                  Stitching
                </Badge>
              </div>

              <p className="text-xs text-ivory/75 font-sans">
                {contact.tailoringContact.specialty}
              </p>

              <div className="space-y-2.5 text-xs text-ivory/90 font-sans pt-1">
                <p className="flex items-center gap-2">
                  <User className="h-3.5 w-3.5 text-gold shrink-0" />
                  <span>Owner: <strong>{contact.tailoringContact.owner}</strong></span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-gold shrink-0" />
                  <a
                    href={`tel:${contact.tailoringContact.phone}`}
                    className="font-semibold text-gold-light hover:text-gold transition-colors underline decoration-gold/30 underline-offset-2"
                  >
                    {contact.tailoringContact.phoneDisplay}
                  </a>
                </p>
                <p className="flex items-start gap-2">
                  <MapPin className="h-3.5 w-3.5 text-gold shrink-0 mt-0.5" />
                  <span className="select-all leading-relaxed">{contact.tailoringContact.location}</span>
                </p>
              </div>

              <div className="pt-3 flex flex-wrap items-center gap-3">
                <a
                  href={`tel:${contact.tailoringContact.phone}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-gold hover:bg-gold-light text-chocolate-950 transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Call Now</span>
                </a>
                <a
                  href={buildWhatsAppUrl(
                    contact.tailoringContact.whatsapp || contact.tailoringContact.phone,
                    `Hello ${contact.tailoringContact.owner}, I would like to inquire with Tailoring Home.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-emerald-700/95 hover:bg-emerald-600 text-ivory transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </a>
                <Button
                  to="/tailoring"
                  variant="darkOutline"
                  size="sm"
                >
                  View Tailoring
                </Button>
              </div>
            </div>

            {/* Fabric Home Contact Card */}
            <div className="bg-white/10 backdrop-blur-xl p-6 rounded-3xl border border-gold/30 space-y-4 shadow-[inset_0_1px_0_rgba(223,199,143,0.28)]">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <Layers className="h-5 w-5 text-gold" />
                  <span className="font-serif font-bold text-lg text-ivory">
                    {contact.fabricContact.shop}
                  </span>
                </div>
                <Badge variant="gold" size="xs">
                  Textiles
                </Badge>
              </div>

              <p className="text-xs text-ivory/75 font-sans">
                {contact.fabricContact.specialty}
              </p>

              <div className="space-y-2.5 text-xs text-ivory/90 font-sans pt-1">
                <p className="flex items-center gap-2">
                  <User className="h-3.5 w-3.5 text-gold shrink-0" />
                  <span>Owner: <strong>{contact.fabricContact.owner}</strong></span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-gold shrink-0" />
                  <a
                    href={`tel:${contact.fabricContact.phone}`}
                    className="font-semibold text-gold-light hover:text-gold transition-colors underline decoration-gold/30 underline-offset-2"
                  >
                    {contact.fabricContact.phoneDisplay}
                  </a>
                </p>
                <p className="flex items-start gap-2">
                  <MapPin className="h-3.5 w-3.5 text-gold shrink-0 mt-0.5" />
                  <span className="select-all leading-relaxed">{contact.fabricContact.location}</span>
                </p>
              </div>

              <div className="pt-3 flex flex-wrap items-center gap-3">
                <a
                  href={`tel:${contact.fabricContact.phone}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-gold hover:bg-gold-light text-chocolate-950 transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Call Now</span>
                </a>
                <a
                  href={buildWhatsAppUrl(
                    contact.fabricContact.whatsapp || contact.fabricContact.phone,
                    `Hello ${contact.fabricContact.owner}, I would like to inquire with Fabric Home.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-emerald-700/95 hover:bg-emerald-600 text-ivory transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </a>
                <Button
                  to="/fabric"
                  variant="darkOutline"
                  size="sm"
                >
                  View Fabrics
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-white/15 relative z-10 flex flex-wrap items-center justify-between gap-3 text-xs text-ivory/80">
            <a
              href={contact.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-gold-light hover:text-gold font-medium transition-colors"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Open Shop Directions in Google Maps</span>
              <ExternalLink className="h-3 w-3" />
            </a>
            <Link
              to={ROUTES.CONTACT}
              className="inline-flex items-center gap-1 text-gold-light hover:text-gold font-semibold transition-colors"
            >
              <span>Full Contact Page</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
        </ScrollReveal>
      </section>
    </div>
  );
};

export default HomePage;
