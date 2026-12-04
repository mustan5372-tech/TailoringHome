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
      {/* Hero Banner */}
      <section
        id="about-hero"
        className="bg-gradient-to-b from-chocolate-950 via-chocolate-900 to-maroon-950 text-ivory py-16 sm:py-24 border-b border-gold/30 text-center relative overflow-hidden"
      >
        <div className="absolute -top-16 left-1/4 h-72 w-72 rounded-full bg-gold/24 blur-[95px] pointer-events-none" />
        <div className="absolute -bottom-16 right-1/4 h-72 w-72 rounded-full bg-maroon-600/28 blur-[100px] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(var(--color-gold)_1px,transparent_1px)] [background-size:24px_24px] opacity-10 pointer-events-none" />

        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="liquid-glass-dark glass-sheen rounded-[2rem] border border-white/25 p-7 sm:p-10 space-y-4">
            <Badge variant="gold" size="sm" icon={Sparkles} className="mb-2 animate-hero-badge">
              Boutique Heritage & Identity
            </Badge>

            <h1 className="text-3xl sm:text-5xl font-serif font-bold text-ivory tracking-tight leading-tight animate-hero-headline headline-masked">
              About Us
            </h1>

            <p className="text-sm sm:text-base text-cream/85 max-w-2xl mx-auto leading-relaxed animate-hero-subtitle">
              Tailoring Home & Fabric Home • Two bespoke craft traditions harmonized under one roof.
            </p>
          </div>
        </div>
      </section>

      {/* Twin-Atelier Heritage & Philosophy */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <ScrollReveal>
          <div className="liquid-glass rounded-3xl p-6 sm:p-10 space-y-8">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <span className="text-xs uppercase font-semibold tracking-widest text-gold-dark font-sans block">
                Twin-Atelier Heritage Manifesto
              </span>
              <h2 className="font-serif font-bold text-2xl sm:text-4xl text-chocolate-900">
                Fine Textiles &amp; Master Stitching Under One Saifee Nagar Roof
              </h2>
              <p className="text-sm sm:text-base text-chocolate-700 leading-relaxed font-sans">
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
              <div className="p-5 rounded-3xl bg-cream/65 backdrop-blur-md border border-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] space-y-2">
                <div className="flex items-center gap-2.5 text-maroon-800 font-serif font-bold text-sm">
                  <span className="h-8 w-8 rounded-full bg-ivory/85 border border-gold/35 flex items-center justify-center shrink-0">
                    <Ruler className="h-4 w-4 text-gold-dark shrink-0" />
                  </span>
                  <span>Personal Patterning</span>
                </div>
                <p className="text-xs text-chocolate-600 leading-relaxed">
                  Every garment starts with posture-aware measurements and allowance planning for long-term comfort.
                </p>
              </div>
              <div className="p-5 rounded-3xl bg-cream/65 backdrop-blur-md border border-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] space-y-2">
                <div className="flex items-center gap-2.5 text-maroon-800 font-serif font-bold text-sm">
                  <span className="h-8 w-8 rounded-full bg-ivory/85 border border-emerald-200 flex items-center justify-center shrink-0">
                    <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                  </span>
                  <span>Zero Artificial Showcase</span>
                </div>
                <p className="text-xs text-chocolate-600 leading-relaxed">
                  We display unedited workshop photographs and honest descriptions—zero stock imagery or inflated claims.
                </p>
              </div>
              <div className="p-5 rounded-3xl bg-cream/65 backdrop-blur-md border border-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] space-y-2">
                <div className="flex items-center gap-2.5 text-maroon-800 font-serif font-bold text-sm">
                  <span className="h-8 w-8 rounded-full bg-ivory/85 border border-maroon-200 flex items-center justify-center shrink-0">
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
            <div className="p-5 sm:p-6 liquid-glass-dark bg-forest-950/90 text-ivory rounded-3xl border border-gold/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="h-9 w-9 rounded-full bg-forest-800/80 border border-gold/40 flex items-center justify-center shrink-0 mt-0.5">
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
                  className="p-4 rounded-3xl border border-white/80 bg-ivory/75 backdrop-blur-md hover:bg-cream hover:border-maroon-700 hover:shadow-boutique-sm transition-all group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="h-9 w-9 rounded-full bg-maroon-50 border border-maroon-200/70 flex items-center justify-center">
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
                  className="p-4 rounded-3xl border border-white/80 bg-ivory/75 backdrop-blur-md hover:bg-cream hover:border-chocolate-700 hover:shadow-boutique-sm transition-all group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="h-9 w-9 rounded-full bg-chocolate-50 border border-chocolate-200/70 flex items-center justify-center">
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
                  className="p-4 rounded-3xl border border-white/80 bg-ivory/75 backdrop-blur-md hover:bg-cream hover:border-gold hover:shadow-boutique-sm transition-all group"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="h-9 w-9 rounded-full bg-gold-faint border border-gold/40 flex items-center justify-center">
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
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full border text-xs font-semibold font-sans backdrop-blur-md transition-all cursor-pointer ${
                    showDeveloperInfo
                      ? 'bg-forest-900/92 text-gold-light border-gold/50 shadow-[inset_0_1px_0_rgba(223,199,143,0.3)]'
                      : 'bg-ivory/75 hover:bg-cream text-chocolate-800 border-white/80 hover:border-gold shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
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
                  className="mt-4 max-w-2xl mx-auto liquid-glass-dark bg-chocolate-950/90 text-ivory rounded-3xl border border-gold/35 p-5 sm:p-6 animate-tab-fade"
                >
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                      <img
                        src="/images/developer/mustansir.jpg"
                        alt="Mustansir Sanawadwala"
                        className="h-14 w-14 rounded-full object-cover border-2 border-gold/50 shrink-0 shadow-xs"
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
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-chocolate-950 bg-gold hover:bg-gold-light border border-gold-light/60 transition-colors shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]"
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
