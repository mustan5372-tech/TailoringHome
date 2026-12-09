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
  ParallaxLayer,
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
  const [copiedHomeAddress, setCopiedHomeAddress] = React.useState(false);

  const handleCopyHomeAddress = async (addressText) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(addressText);
      }
      setCopiedHomeAddress(true);
      setTimeout(() => setCopiedHomeAddress(false), 2500);
    } catch {
      // Fallback: address text remains selectable
    }
  };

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
      {/* 1. SPATIAL LAYERED HERO SECTION                                        */}
      {/* ====================================================================== */}
      <section
        id="overview"
        className="relative bg-forest-950 text-ivory overflow-hidden border-b border-gold/35 scroll-mt-24 md:scroll-mt-28"
      >
        {/* Layer 1: Slow Counter-Drift Ambient Studio Lighting & Fine Loom Grid Backdrop */}
        <ParallaxLayer
          speed={-0.16}
          maxOffset={36}
          className="absolute -inset-6 z-0 pointer-events-none"
        >
          {hero.backgroundImage && (
            <img
              src={hero.backgroundImage}
              alt="Tailoring atelier and luxury fabrics backdrop"
              className="animate-hero-bg w-full h-full object-cover object-center opacity-35 scale-105"
            />
          )}
          <div className="animate-hero-bg absolute inset-0 bg-gradient-to-br from-forest-950 via-chocolate-950/92 to-maroon-950/90" />
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-forest-700/20 blur-3xl" />
          <div className="absolute top-12 right-0 w-[30rem] h-[30rem] rounded-full bg-gold/10 blur-3xl" />
          <div
            className="absolute inset-0 opacity-15"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(197, 160, 89, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(197, 160, 89, 0.14) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
          />
        </ParallaxLayer>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 lg:pt-24 pb-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Layer 2: Foreground Left Atelier Hero Card */}
            <ParallaxLayer
              speed={0.04}
              maxOffset={16}
              className="lg:col-span-7 spatial-plane-dark rounded-2xl p-6 sm:p-10 lg:p-11 relative overflow-hidden"
            >
              <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-gold/75 to-transparent" />

              {/* Eyebrow Badge */}
              <div className="animate-hero-badge inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-forest-900 border border-gold/45 text-gold-light mb-6 shadow-xs">
                <Sparkles className="h-3.5 w-3.5 text-gold" />
                <span className="text-[11px] sm:text-xs font-semibold tracking-widest uppercase font-sans text-gold-shimmer">
                  {hero.badge}
                </span>
              </div>

              {/* Serif Display Headline */}
              <h1 className="animate-hero-headline headline-masked text-3xl sm:text-5xl xl:text-[3.35rem] font-serif font-bold tracking-tight leading-[1.12] text-ivory">
                {hero.headline}
              </h1>

              {/* Authentic Description */}
              <p className="animate-hero-subtitle mt-5 text-sm sm:text-base lg:text-[17px] text-ivory/90 max-w-2xl leading-relaxed font-sans">
                {hero.subheadline}
              </p>

              {/* Dual Boutique Navigation Buttons */}
              <div className="animate-hero-cta mt-8 flex flex-wrap items-center gap-3.5">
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

              {/* Highlights Strip */}
              <div className="animate-hero-highlights mt-8 pt-6 border-t border-gold/25 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-ivory/90 font-sans">
                {hero.highlights.map((item, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-chocolate-900/85 border border-gold/25 shadow-2xs"
                  >
                    <span className="h-1.5 w-1.5 rounded-xs rotate-45 bg-gold shrink-0" />
                    <span className="leading-snug">{item}</span>
                  </div>
                ))}
              </div>
            </ParallaxLayer>

            {/* Layer 3: Right Stage Floating Twin-Business Boutique Glass Stack (Different Scroll Speeds) */}
            <ParallaxLayer
              speed={0.12}
              maxOffset={26}
              disableOnMobile
              className="lg:col-span-5 spatial-perspective-stage space-y-4"
            >
              {/* Floating Layer 1: Tailoring Home Frosted Forest-Tinted Glass Slate */}
              <Link
                to={businessIntros.tailoring.ctaTo}
                className="group block spatial-tilt-left boutique-glass-forest rounded-2xl p-5 sm:p-6 hover:border-gold transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 spatial-tile bg-maroon-800 border border-gold/50 text-gold-light flex items-center justify-center shrink-0">
                      <Scissors className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-widest text-gold-light font-semibold block">
                        01 • {businessIntros.tailoring.badge}
                      </span>
                      <h2 className="font-serif font-bold text-xl text-ivory">
                        {businessIntros.tailoring.name}
                      </h2>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-gold-light group-hover:translate-x-1 transition-transform shrink-0 mt-1" />
                </div>

                <p className="mt-3 text-xs text-cream/85 leading-relaxed font-sans">
                  {businessIntros.tailoring.tagline}
                </p>

                <div className="mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans text-gold-light">
                  <span>Kurta-Saya • Ridas • MSB &amp; ABN • Suits</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-ivory group-hover:text-gold-light">
                    <span>Catalogue</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>

              {/* Floating Layer 2: Fabric Home Overlapping Frosted Ivory Glass Slate */}
              <Link
                to={businessIntros.fabric.ctaTo}
                className="group block sm:ml-6 lg:ml-4 lg:-mt-2 relative z-10 spatial-tilt-right boutique-glass-ivory rounded-2xl p-5 sm:p-6 hover:border-gold transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 spatial-tile bg-forest-900 border border-gold/55 text-gold-light flex items-center justify-center shrink-0">
                      <Layers className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-widest text-forest-800 font-semibold block">
                        02 • {businessIntros.fabric.badge}
                      </span>
                      <h2 className="font-serif font-bold text-xl text-chocolate-900">
                        {businessIntros.fabric.name}
                      </h2>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-forest-800 group-hover:translate-x-1 transition-transform shrink-0 mt-1" />
                </div>

                <p className="mt-3 text-xs text-chocolate-700 leading-relaxed font-sans">
                  {businessIntros.fabric.tagline}
                </p>

                <div className="mt-4 pt-3 border-t border-cream-border flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans text-forest-900">
                  <span>Swiss Lawns • Pure Silks • Uniform Weaves</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-maroon-800 group-hover:text-gold-dark">
                    <span>Archive</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>

              {/* Floating Layer 3: Genuine Live Atelier Photo Accent (only when live published photos exist) */}
              {liveGalleryPhotos[0]?.image && (
                <Link
                  to={liveGalleryPhotos[0].to}
                  className="group flex items-center gap-3.5 sm:ml-10 lg:ml-8 rounded-xl boutique-glass-forest p-2.5 shadow-lg hover:border-gold transition-all"
                >
                  <img
                    src={liveGalleryPhotos[0].image}
                    alt={liveGalleryPhotos[0].title}
                    className="h-14 w-16 rounded-lg object-cover border border-gold/30 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] uppercase tracking-widest text-gold-light font-semibold block">
                      Latest Atelier Creation
                    </span>
                    <p className="font-serif font-bold text-sm text-ivory truncate">
                      {liveGalleryPhotos[0].title}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-gold shrink-0 mr-1 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              )}
            </ParallaxLayer>
          </div>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 1B. FLOATING GLASS CONCIERGE BRIDGE DOCK                               */}
      {/* ====================================================================== */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 !-mt-8 sm:!-mt-10 relative z-20">
        <div className="boutique-glass-ivory rounded-2xl px-4 py-3.5 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-chocolate-800 font-sans">
            <span className="inline-flex items-center gap-1.5 font-semibold text-forest-900">
              <MapPin className="h-3.5 w-3.5 text-gold-dark shrink-0" />
              <span>Saifee Nagar, Indore • Twin Showroom</span>
            </span>
            <span className="text-cream-dark hidden sm:inline">|</span>
            <a
              href={`tel:${contact.tailoringContact.phone}`}
              className="inline-flex items-center gap-1 text-chocolate-800 hover:text-maroon-800 font-medium transition-colors"
            >
              <Phone className="h-3 w-3 text-maroon-700" />
              <span>Tailoring: {contact.tailoringContact.phoneDisplay}</span>
            </a>
            <span className="text-cream-dark hidden sm:inline">|</span>
            <a
              href={`tel:${contact.fabricContact.phone}`}
              className="inline-flex items-center gap-1 text-chocolate-800 hover:text-forest-900 font-medium transition-colors"
            >
              <Phone className="h-3 w-3 text-forest-800" />
              <span>Fabric: {contact.fabricContact.phoneDisplay}</span>
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="#tailoring-highlights"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cream hover:bg-cream-soft border border-cream-border text-xs font-medium text-chocolate-800 transition-colors"
            >
              <Scissors className="h-3 w-3 text-maroon-700" />
              <span>Tailoring Highlights</span>
            </a>
            <a
              href="#fabric-highlights"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cream hover:bg-cream-soft border border-cream-border text-xs font-medium text-chocolate-800 transition-colors"
            >
              <Layers className="h-3 w-3 text-forest-800" />
              <span>Fabric Collections</span>
            </a>
            <Link
              to={ROUTES.CONTACT}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-forest-900 hover:bg-forest-800 text-ivory border border-gold/40 text-xs font-semibold transition-colors shadow-2xs"
            >
              <MessageCircle className="h-3 w-3 text-gold-light" />
              <span>Direct Contact</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ====================================================================== */}
      {/* 2. EDITORIAL TWIN-ATELIER STORYTELLING (Tailoring Home & Fabric Home)  */}
      {/* ====================================================================== */}
      <section
        id="boutiques"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end pb-4 border-b border-cream-border">
            <div className="lg:col-span-7">
              <SectionHeading
                chapter="01"
                eyebrow="Two Distinct Entities"
                title="Curated Under One Prestigious Roof"
                align="left"
                className="!mb-0"
              />
            </div>
            <div className="lg:col-span-5 lg:pb-1">
              <p className="text-sm sm:text-base text-chocolate-600 leading-relaxed font-sans">
                Explore the separate disciplines of our master bespoke tailoring studio and our premier repository of certified fine textiles—connected side by side in Saifee Nagar.
              </p>
            </div>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 mt-12">
          {/* Card 1: Tailoring Home */}
          <ScrollReveal delay={100} className="h-full spatial-layer-frame">
            <Card
              variant="default"
              padding="none"
              className="relative z-10 group overflow-hidden border-2 border-maroon-200 hover:border-maroon-400 transition-all duration-300 flex flex-col justify-between h-full"
            >
            <div>
              {/* Image Showcase (Uses approved uploaded photography when available) */}
              <ImageContainer
                src={
                  businessIntros.tailoring.image ||
                  liveGalleryPhotos.find((p) => p.shop === 'Tailoring Home')?.image ||
                  null
                }
                alt="Tailoring Home atelier showcase"
                aspectRatio="landscape"
                category="tailoring"
                badge={businessIntros.tailoring.badge}
                title={businessIntros.tailoring.name}
                subtitle={`Proprietor: ${contact.tailoringContact.owner}`}
              />

              <div className="p-7 sm:p-9 space-y-6">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 spatial-tile bg-maroon-800 text-gold flex items-center justify-center border border-gold/45">
                      <Scissors className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="font-serif text-2xl sm:text-3xl font-bold text-chocolate-900">
                        {businessIntros.tailoring.name}
                      </h3>
                      <p className="text-xs uppercase tracking-wider text-maroon-700 font-semibold font-sans">
                        Proprietor: {contact.tailoringContact.owner}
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

          {/* Card 2: Fabric Home (Subtle Offset Scroll Speed on Desktop) */}
          <ParallaxLayer
            speed={0.07}
            maxOffset={20}
            disableOnMobile
            className="h-full"
          >
            <ScrollReveal delay={200} className="h-full spatial-layer-frame">
            <Card
              variant="default"
              padding="none"
              className="relative z-10 group overflow-hidden border-2 border-gold/45 hover:border-gold transition-all duration-300 flex flex-col justify-between h-full"
            >
            <div>
              {/* Image Showcase (Uses approved uploaded photography when available) */}
              <ImageContainer
                src={
                  businessIntros.fabric.image ||
                  liveGalleryPhotos.find((p) => p.shop === 'Fabric Home')?.image ||
                  null
                }
                alt="Fabric Home luxury textiles showcase"
                aspectRatio="landscape"
                category="fabric"
                badge={businessIntros.fabric.badge}
                title={businessIntros.fabric.name}
                subtitle={`Proprietor: ${contact.fabricContact.owner}`}
              />

              <div className="p-7 sm:p-9 space-y-6">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 spatial-tile bg-chocolate-800 text-gold flex items-center justify-center border border-gold/45">
                      <Layers className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="font-serif text-2xl sm:text-3xl font-bold text-chocolate-900">
                        {businessIntros.fabric.name}
                      </h3>
                      <p className="text-xs uppercase tracking-wider text-chocolate-600 font-semibold font-sans">
                        Proprietor: {contact.fabricContact.owner}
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
        </ParallaxLayer>
        </div>
      </section>

      {/* ====================================================================== */}
      {/* 2B. TWIN-ATELIER ENSEMBLE PAIRING SHOWCASE                             */}
      {/* ====================================================================== */}
      <EnsemblePairingShowcase />

      {/* ====================================================================== */}
      {/* 3. EDITORIAL CHAPTER 02: TAILORING HIGHLIGHTS                          */}
      {/* ====================================================================== */}
      <section
        id="tailoring-highlights"
        className="bg-cream py-20 md:py-26 border-y border-cream-border scroll-mt-24 md:scroll-mt-28"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-cream-border">
              <SectionHeading
                chapter="02"
                eyebrow="Sartorial Offerings"
                title="Tailoring Home Specialities"
                subtitle="Bespoke craftsmanship for Dawoodi Bohra traditional attire, official school uniforms, gentlemen's suits and fine alterations."
                align="left"
                className="!mb-0"
              />
              <Button
                to={ROUTES.TAILORING}
                variant="forestOutline"
                size="sm"
                icon={ArrowRight}
                iconPosition="right"
                className="shrink-0 self-start lg:self-auto"
              >
                Full Tailoring Catalogue
              </Button>
            </div>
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
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-sans transition-all duration-200 cursor-pointer shadow-2xs ${
                      isActive
                        ? 'bg-maroon-800 text-ivory font-semibold shadow-xs ring-2 ring-maroon-800/30'
                        : tab.isFeatured
                        ? 'bg-amber-50 text-gold-dark hover:bg-amber-100 border border-gold/45 font-medium'
                        : 'bg-ivory hover:bg-cream text-chocolate-700 hover:text-chocolate-900 border border-cream-border font-medium'
                    }`}
                  >
                    {tab.isFeatured && <Sparkles className="h-3.5 w-3.5 text-gold-dark" />}
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-md font-sans tabular-nums ${
                        isActive
                          ? 'bg-maroon-900/70 text-ivory'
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
                      <p className="text-[11px] text-chocolate-600 bg-cream p-3 rounded-xl border border-cream-border mb-3 font-sans leading-relaxed italic shadow-2xs">
                        {item.notice}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-3 border-t border-cream-border">
                      {item.tags.map((tag, tagIdx) => (
                        <span
                          key={tagIdx}
                          className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-cream text-chocolate-700 border border-cream-border"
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
      {/* 4. EDITORIAL CHAPTER 03: FABRIC HIGHLIGHTS                             */}
      {/* ====================================================================== */}
      <section
        id="fabric-highlights"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-cream-border">
            <SectionHeading
              chapter="03"
              eyebrow="Textile Repository"
              title="Curated Fabric Varieties"
              subtitle="Specialized Rida materials, Kurta-Saya Swiss lawns and cambrics, approved MSB & ABN uniform textiles alongside pure silks, Irish linens and luxury wools."
              align="left"
              className="!mb-0"
            />
            <Button
              to={ROUTES.FABRIC}
              variant="forestOutline"
              size="sm"
              icon={ArrowRight}
              iconPosition="right"
              className="shrink-0 self-start lg:self-auto"
            >
              Full Fabric Archive
            </Button>
          </div>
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
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-sans transition-all duration-200 cursor-pointer shadow-2xs ${
                      isActive
                        ? 'bg-chocolate-800 text-ivory font-semibold shadow-xs ring-2 ring-chocolate-800/30'
                        : tab.isFeatured
                        ? 'bg-amber-50 text-gold-dark hover:bg-amber-100 border border-gold/45 font-medium'
                        : 'bg-ivory hover:bg-cream text-chocolate-700 hover:text-chocolate-900 border border-cream-border font-medium'
                    }`}
                  >
                    {tab.isFeatured && <Sparkles className="h-3.5 w-3.5 text-gold-dark" />}
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-md font-sans tabular-nums ${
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

                  <div className="bg-cream p-3 rounded-xl border border-cream-border text-[11px] text-chocolate-700 mb-3 shadow-2xs">
                    <span className="font-semibold text-chocolate-900">Recommended For: </span>
                    <span>{fabric.idealFor}</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-3 border-t border-cream-border">
                    {fabric.tags.map((tag, tagIdx) => (
                      <span
                        key={tagIdx}
                        className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-cream text-chocolate-700 border border-cream-border"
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
      {/* 5. EDITORIAL CHAPTER 04: GALLERY PREVIEW                               */}
      {/* ====================================================================== */}
      <section
        id="gallery-preview"
        className="bg-cream py-20 md:py-26 border-y border-cream-border scroll-mt-24 md:scroll-mt-28"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-cream-border">
              <SectionHeading
                chapter="04"
                eyebrow="Visual Retrospective"
                title="Craftsmanship & Textile Gallery"
                subtitle="A curated glimpse of completed bespoke creations from Tailoring Home alongside distinct fabric weaves from Fabric Home."
                align="left"
                className="!mb-0"
              />
              <Button
                to={ROUTES.GALLERY}
                variant="outline"
                size="sm"
                icon={ExternalLink}
                iconPosition="right"
                className="shrink-0 self-start lg:self-auto"
              >
                Open Gallery Archive
              </Button>
            </div>
          </ScrollReveal>

          {!liveGalleryLoaded ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-12">
              {[0, 1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className="spatial-plane rounded-2xl overflow-hidden animate-pulse"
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
            <div className="mt-12 spatial-plane rounded-2xl p-8 sm:p-10 text-center max-w-3xl mx-auto space-y-4">
              <div className="inline-flex h-12 w-12 items-center justify-center spatial-tile bg-maroon-50 border border-maroon-200 text-maroon-800 mx-auto">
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
      {/* 6. EDITORIAL CHAPTER 05: WHY CHOOSE US (Atelier Standards)             */}
      {/* ====================================================================== */}
      <section
        id="standards"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
      >
        <ScrollReveal>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end pb-8 border-b border-cream-border">
            <div className="lg:col-span-7">
              <SectionHeading
                chapter="05"
                eyebrow="Craftsmanship Values"
                title="Why Choose Tailoring Home & Fabric Home"
                align="left"
                className="!mb-0"
              />
            </div>
            <div className="lg:col-span-5 lg:pb-1">
              <p className="text-sm sm:text-base text-chocolate-600 leading-relaxed font-sans">
                Our services combine individual pattern drafting, certified natural fiber sourcing, and direct consultation with our tailoring and fabric proprietors.
              </p>
            </div>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8 mt-12">
          {whyChooseUs.map((pillar, idx) => {
            const Icon = iconMap[pillar.icon] || Scissors;

            return (
              <ScrollReveal key={pillar.id} delay={((idx % 3) + 1) * 90} className="h-full">
                <Card
                  variant="default"
                  className="flex flex-col justify-between h-full"
                >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="h-12 w-12 spatial-tile bg-forest-50 text-forest-800 flex items-center justify-center border border-forest-200">
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="editorial-chapter-num text-2xl">
                      0{idx + 1}
                    </span>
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
          <div className="spatial-plane-dark text-ivory rounded-2xl p-8 sm:p-12 lg:p-14 relative overflow-hidden">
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
            <div className="bg-forest-900/90 p-6 rounded-2xl border border-gold/35 space-y-4 shadow-[0_12px_28px_-8px_rgba(9,27,19,0.55)]">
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gold hover:bg-gold-light text-chocolate-950 transition-colors shadow-xs"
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-ivory transition-colors shadow-xs"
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
            <div className="bg-forest-900/90 p-6 rounded-2xl border border-gold/35 space-y-4 shadow-[0_12px_28px_-8px_rgba(9,27,19,0.55)]">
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gold hover:bg-gold-light text-chocolate-950 transition-colors shadow-xs"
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-ivory transition-colors shadow-xs"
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

          <div className="mt-6 pt-5 border-t border-white/15 relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-ivory/85">
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={contact.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gold hover:bg-gold-light text-chocolate-950 font-semibold transition-colors shadow-xs"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>Get Directions</span>
                <ExternalLink className="h-3 w-3" />
              </a>

              <button
                type="button"
                onClick={() => handleCopyHomeAddress(contact.tailoringContact.location)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-forest-900 hover:bg-forest-800 border border-gold/40 text-gold-light font-medium transition-colors cursor-pointer"
              >
                <span>{copiedHomeAddress ? 'Address Copied' : 'Copy Address'}</span>
              </button>
            </div>

            <Link
              to={ROUTES.CONTACT}
              className="inline-flex items-center gap-1 text-gold-light hover:text-gold font-semibold transition-colors"
            >
              <span>Full Contact &amp; Store Location Page</span>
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
