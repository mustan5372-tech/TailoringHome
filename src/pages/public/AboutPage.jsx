import React from 'react';
import {
  Scissors,
  Layers,
  Sparkles,
  ArrowRight,
  MapPin,
  ShieldCheck,
  ImageIcon,
  Ruler,
  User,
  ExternalLink,
  MessageCircle,
  Code2,
  ChevronDown,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, ScrollReveal, Button, Card } from '../../components/common';
import { ROUTES, BRAND_INFO } from '../../constants/navigation';

export const AboutPage = () => {
  const [showDeveloperInfo, setShowDeveloperInfo] = React.useState(false);

  return (
    <div className="space-y-16 pb-20 font-sans">
      {/* Editorial Monograph Hero */}
      <section
        id="about-hero"
        className="bg-gradient-to-br from-forest-950 via-chocolate-950 to-maroon-950 text-ivory py-16 sm:py-22 border-b border-gold/30 relative overflow-hidden"
      >
        <div className="absolute top-0 right-16 w-80 h-80 rounded-full bg-gold/10 blur-3xl pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(var(--color-gold)_1px,transparent_1px)] [background-size:24px_24px] opacity-10 pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
            <div className="lg:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-2.5 animate-hero-badge">
                <span className="h-px w-8 bg-gold-light" />
                <Badge variant="gold" size="sm" icon={Sparkles}>
                  Boutique Heritage &amp; Identity
                </Badge>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold text-ivory tracking-tight leading-[1.12] animate-hero-headline headline-masked">
                About Us
              </h1>
            </div>

            <div className="lg:col-span-4 lg:pb-1 animate-hero-subtitle">
              <p className="text-sm sm:text-base text-cream/90 leading-relaxed border-l-2 border-gold/55 pl-4">
                Tailoring Home &amp; Fabric Home • Two bespoke craft traditions harmonized under one Saifee Nagar roof.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Twin-Atelier Heritage & Philosophy */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <ScrollReveal>
          <div className="spatial-plane rounded-2xl p-6 sm:p-10 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-cream-border">
              <div className="max-w-2xl space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="editorial-chapter-num text-xl sm:text-2xl">01</span>
                  <span className="editorial-kicker">
                    Twin-Atelier Heritage Manifesto
                  </span>
                </div>
                <h2 className="font-serif font-bold text-2xl sm:text-4xl text-chocolate-900 leading-tight">
                  Fine Textiles &amp; Master Stitching Under One Saifee Nagar Roof
                </h2>
              </div>
              <p className="text-sm text-chocolate-700 leading-relaxed font-sans max-w-md">
                {BRAND_INFO.name} brings together curated fabric selection and hand-measured tailoring inside a single family-run destination in Indore. Customers choose cloth beside the cutting table so weave, drape, and tailoring alignment work in harmony from the very first measurement.
              </p>
            </div>

            {/* Dual Proprietors & Disciplines */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <Card variant="outlined" padding="lg" className="bg-cream/55 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-maroon-800">
                    <Scissors className="h-4 w-4 text-maroon-700" />
                    <span>{BRAND_INFO.tailoringShop.name}</span>
                  </div>
                  <Badge variant="maroon" size="xs">
                    Bespoke Atelier
                  </Badge>
                </div>
                <p className="text-sm text-chocolate-700 leading-relaxed font-sans">
                  Dedicated to individual pattern drafting and hand-finished garments—covering Dawoodi Bohra Ridas, Kurta-Saya sets, Topi embroidery coordination, regulation school uniforms, formal suits, and thoughtful alterations.
                </p>
                <div className="pt-3 border-t border-cream-border flex flex-wrap items-center justify-between gap-2 text-xs text-chocolate-700">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <User className="h-3.5 w-3.5 text-gold-dark" />
                    Proprietor: <strong>{BRAND_INFO.tailoringShop.owner}</strong>
                  </span>
                  <a
                    href={BRAND_INFO.tailoringShop.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-800 font-semibold hover:underline"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </Card>

              <Card variant="outlined" padding="lg" className="bg-cream/55 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-chocolate-800">
                    <Layers className="h-4 w-4 text-gold-dark" />
                    <span>{BRAND_INFO.fabricShop.name}</span>
                  </div>
                  <Badge variant="gold" size="xs">
                    Curated Textiles
                  </Badge>
                </div>
                <p className="text-sm text-chocolate-700 leading-relaxed font-sans">
                  Offers genuine, tactile yardage chosen for comfort and lasting structure—including breathable Swiss lawns, Rida panel prints, pure silks, linen blends, crisp shirtings, and durable school uniform weaves.
                </p>
                <div className="pt-3 border-t border-cream-border flex flex-wrap items-center justify-between gap-2 text-xs text-chocolate-700">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <User className="h-3.5 w-3.5 text-gold-dark" />
                    Proprietor: <strong>{BRAND_INFO.fabricShop.owner}</strong>
                  </span>
                  <a
                    href={BRAND_INFO.fabricShop.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-800 font-semibold hover:underline"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </Card>
            </div>

            {/* Craftsmanship Pillars */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-5 rounded-xl spatial-plane-cream space-y-2">
                <div className="flex items-center gap-2.5 text-maroon-800 font-serif font-bold text-sm">
                  <span className="h-8 w-8 rounded-lg bg-ivory border border-gold/40 flex items-center justify-center shrink-0 shadow-2xs">
                    <Ruler className="h-4 w-4 text-gold-dark shrink-0" />
                  </span>
                  <span>Personal Patterning</span>
                </div>
                <p className="text-xs text-chocolate-600 leading-relaxed">
                  Every garment starts with posture-aware measurements and allowance planning for long-term comfort.
                </p>
              </div>
              <div className="p-5 rounded-xl spatial-plane-cream space-y-2">
                <div className="flex items-center gap-2.5 text-maroon-800 font-serif font-bold text-sm">
                  <span className="h-8 w-8 rounded-lg bg-ivory border border-emerald-200 flex items-center justify-center shrink-0 shadow-2xs">
                    <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                  </span>
                  <span>Zero Artificial Showcase</span>
                </div>
                <p className="text-xs text-chocolate-600 leading-relaxed">
                  We display unedited workshop photographs and honest descriptions—zero stock imagery or inflated claims.
                </p>
              </div>
              <div className="p-5 rounded-xl spatial-plane-cream space-y-2">
                <div className="flex items-center gap-2.5 text-maroon-800 font-serif font-bold text-sm">
                  <span className="h-8 w-8 rounded-lg bg-ivory border border-maroon-200 flex items-center justify-center shrink-0 shadow-2xs">
                    <MapPin className="h-4 w-4 text-maroon-700 shrink-0" />
                  </span>
                  <span>One Shared Address</span>
                </div>
                <p className="text-xs text-chocolate-600 leading-relaxed">
                  {BRAND_INFO.sharedAddress}
                </p>
              </div>
            </div>

            {/* Shared Location Bar */}
            <div className="p-5 sm:p-6 spatial-plane-dark text-ivory rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="h-9 w-9 rounded-xl bg-forest-800 border border-gold/45 flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                  <MapPin className="h-4 w-4 text-gold" />
                </span>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-gold-light font-semibold block">
                    Visit the Twin Showroom
                  </span>
                  <p className="text-xs sm:text-sm text-cream/90">
                    {BRAND_INFO.sharedAddress}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <Button
                  href={BRAND_INFO.mapsUrl}
                  variant="gold"
                  size="sm"
                  icon={ExternalLink}
                  iconPosition="right"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open Maps
                </Button>
                <Button to={ROUTES.CONTACT} variant="darkOutline" size="sm">
                  Contact Desk
                </Button>
              </div>
            </div>

            {/* Quick Catalogue Access Options */}
            <div className="pt-6 border-t border-cream-border">
              <h3 className="font-serif font-bold text-base text-chocolate-900 mb-4 text-center">
                Explore Active Boutique Collections
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
                <Link
                  to={ROUTES.TAILORING}
                  className="p-4 rounded-xl border border-cream-border bg-ivory spatial-hover hover:bg-cream hover:border-maroon-700 transition-all group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="h-9 w-9 rounded-lg bg-maroon-50 border border-maroon-200 flex items-center justify-center">
                      <Scissors className="h-4 w-4 text-maroon-800" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-chocolate-400 group-hover:text-maroon-800 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="font-serif font-bold text-sm text-chocolate-900">
                    Tailoring Home
                  </h4>
                  <p className="text-[11px] text-chocolate-600 mt-1 leading-snug">
                    Kurta-Saya, Ridas, MSB/ABN uniforms & bespoke suiting.
                  </p>
                </Link>

                <Link
                  to={ROUTES.FABRIC}
                  className="p-4 rounded-xl border border-cream-border bg-ivory spatial-hover hover:bg-cream hover:border-chocolate-700 transition-all group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="h-9 w-9 rounded-lg bg-chocolate-50 border border-chocolate-200 flex items-center justify-center">
                      <Layers className="h-4 w-4 text-chocolate-800" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-chocolate-400 group-hover:text-chocolate-800 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="font-serif font-bold text-sm text-chocolate-900">
                    Fabric Home
                  </h4>
                  <p className="text-[11px] text-chocolate-600 mt-1 leading-snug">
                    Swiss lawns, Rida prints, silks, linens & suiting wools.
                  </p>
                </Link>

                <Link
                  to={ROUTES.GALLERY}
                  className="p-4 rounded-xl border border-cream-border bg-ivory spatial-hover hover:bg-cream hover:border-gold transition-all group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="h-9 w-9 rounded-lg bg-amber-50 border border-gold/40 flex items-center justify-center">
                      <ImageIcon className="h-4 w-4 text-gold-dark" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-chocolate-400 group-hover:text-gold-dark group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h4 className="font-serif font-bold text-sm text-chocolate-900">
                    Creation Gallery
                  </h4>
                  <p className="text-[11px] text-chocolate-600 mt-1 leading-snug">
                    Showcase imagery & retrospective craftsmanship photos.
                  </p>
                </Link>
              </div>
            </div>

            {/* Click-to-Reveal About the Developer Section */}
            <div className="pt-6 border-t border-cream-border">
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowDeveloperInfo((prev) => !prev)}
                  aria-expanded={showDeveloperInfo}
                  aria-controls="about-developer-panel"
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border text-xs font-semibold font-sans transition-all cursor-pointer shadow-xs ${
                    showDeveloperInfo
                      ? 'bg-forest-900 text-gold-light border-gold/50'
                      : 'bg-cream hover:bg-cream-muted text-chocolate-800 border-cream-border hover:border-gold'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5 text-gold-dark shrink-0" />
                  <span>About the Developer</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      showDeveloperInfo ? 'rotate-180 text-gold-light' : 'text-chocolate-500'
                    }`}
                  />
                </button>
              </div>

              {showDeveloperInfo && (
                <div
                  id="about-developer-panel"
                  className="mt-4 max-w-2xl mx-auto spatial-plane-dark text-ivory rounded-2xl p-5 sm:p-6 animate-tab-fade"
                >
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                      <img
                        src="/images/developer/mustansir.jpg"
                        alt="Mustansir Sanawadwala"
                        className="h-14 w-14 rounded-xl object-cover border-2 border-gold/50 shrink-0 shadow-xs"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = '/20261031_102346(1).jpg';
                        }}
                      />
                      <div className="space-y-1">
                        <span className="text-[10px] uppercase tracking-widest text-gold-light/85 font-semibold block">
                          Website Architecture &amp; Engineering
                        </span>
                        <h4 className="font-serif font-bold text-base sm:text-lg text-ivory">
                          Mustansir Sanawadwala
                        </h4>
                        <p className="text-xs text-cream/80 font-sans">
                          Designed and developed by Mustansir Sanawadwala.
                        </p>
                      </div>
                    </div>

                    <a
                      href="https://mustansir.vercel.app"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-chocolate-950 bg-gold hover:bg-gold-light border border-gold-light/60 transition-colors shrink-0 shadow-xs"
                    >
                      <span>Visit Portfolio Website</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
};

export default AboutPage;
