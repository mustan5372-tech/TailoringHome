import React, { useState, useEffect } from 'react';
import {
  Scissors,
  Layers,
  Sparkles,
  ArrowRight,
  Phone,
  MapPin,
  User,
  Copy,
  Check,
  ExternalLink,
  ImageIcon,
  MessageCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, ScrollReveal } from '../../components/common';
import { ROUTES, BRAND_INFO, buildWhatsAppUrl } from '../../constants/navigation';
import { fetchSiteSettings } from '../../services/firebase/settings.service';

const ContactBusinessCard = ({
  title,
  badgeText,
  owner,
  specialty,
  phone,
  phoneDisplay,
  whatsapp,
  address,
  mapsUrl,
  icon: Icon,
  copiedBusiness,
  onCopyAddress,
}) => {
  const cleanTelHref = `tel:${String(phone || phoneDisplay || '').replace(/[^+\d]/g, '')}`;
  const whatsappHref = buildWhatsAppUrl(
    whatsapp || phone || phoneDisplay,
    `Hello ${owner}, I would like to connect with ${title}.`
  );
  const isCopied = copiedBusiness === title;

  return (
    <div className="card-hover-boutique liquid-glass rounded-3xl border border-gold/45 overflow-hidden flex flex-col justify-between">
      {/* Top Deep Forest Accent Header */}
      <div className="bg-forest-900/92 backdrop-blur-xl text-ivory px-6 py-5 border-b border-gold/35 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-forest-800/80 border border-gold/50 flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
            <Icon className="h-5 w-5 text-gold-light" />
          </div>
          <div>
            <h2 className="font-serif font-bold text-xl sm:text-2xl text-ivory tracking-tight">
              {title}
            </h2>
            <p className="text-[11px] uppercase tracking-wider text-gold-light font-sans font-semibold">
              {badgeText}
            </p>
          </div>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-6 sm:p-7 space-y-5 flex-1 flex flex-col justify-between">
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-chocolate-600 leading-relaxed font-sans">
            {specialty}
          </p>

          <div className="space-y-3.5 pt-3 border-t border-cream-border text-sm font-sans">
            {/* Owner */}
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-full bg-cream/80 backdrop-blur-md border border-gold/35 flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                <User className="h-4 w-4 text-forest-800" />
              </div>
              <div>
                <span className="block text-[11px] uppercase tracking-wider text-gold-dark font-semibold">
                  Proprietor
                </span>
                <span className="font-serif font-bold text-base text-forest-900">
                  {owner}
                </span>
              </div>
            </div>

            {/* Clickable Phone */}
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-full bg-cream/80 backdrop-blur-md border border-gold/35 flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                <Phone className="h-4 w-4 text-forest-800" />
              </div>
              <div>
                <span className="block text-[11px] uppercase tracking-wider text-gold-dark font-semibold">
                  Mobile
                </span>
                <a
                  href={cleanTelHref}
                  className="font-sans font-bold text-base text-forest-900 hover:text-gold-dark underline decoration-gold/40 underline-offset-4 transition-colors"
                >
                  {phoneDisplay}
                </a>
              </div>
            </div>

            {/* Selectable Shared Address */}
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-full bg-cream/80 backdrop-blur-md border border-gold/35 flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                <MapPin className="h-4 w-4 text-forest-800" />
              </div>
              <div className="space-y-1.5 flex-1">
                <span className="block text-[11px] uppercase tracking-wider text-gold-dark font-semibold">
                  Shop Address
                </span>
                <p className="text-xs sm:text-sm text-chocolate-800 leading-relaxed select-all bg-cream/65 backdrop-blur-md p-3 rounded-2xl border border-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                  {address}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onCopyAddress(title, address)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-800 hover:text-gold-dark transition-colors cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        <span className="text-emerald-700">Address Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Address</span>
                      </>
                    )}
                  </button>

                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-forest-900 transition-colors"
                    >
                      <span>Google Maps Directions</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Call Now & WhatsApp Actions */}
        <div className="pt-4 border-t border-cream-border grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <a
            href={cleanTelHref}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-forest-900/92 hover:bg-forest-800 text-ivory font-sans font-semibold text-sm border border-gold/50 shadow-[inset_0_1px_0_rgba(223,199,143,0.28)] transition-all duration-200"
          >
            <Phone className="h-4 w-4 text-gold-light shrink-0" />
            <span>Call Now ({phoneDisplay})</span>
          </a>

          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-emerald-800/92 hover:bg-emerald-700 text-ivory font-sans font-semibold text-sm border border-gold/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-200"
            >
              <MessageCircle className="h-4 w-4 text-gold-light shrink-0" />
              <span>WhatsApp Us</span>
              <ExternalLink className="h-3.5 w-3.5 text-ivory/80 shrink-0" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};

export const ContactPage = () => {
  const [siteSettings, setSiteSettings] = useState(null);
  const [copiedBusiness, setCopiedBusiness] = useState(null);

  useEffect(() => {
    let isMounted = true;
    fetchSiteSettings()
      .then((res) => {
        if (isMounted && res) {
          setSiteSettings(res);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const handleCopyAddress = async (businessTitle, addressText) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(addressText);
      }
      setCopiedBusiness(businessTitle);
      setTimeout(() => setCopiedBusiness(null), 2500);
    } catch {
      // Fallback: address remains selectable via select-all
    }
  };

  const tailoringInfo = {
    ...BRAND_INFO.tailoringShop,
    ...(siteSettings?.tailoringShop || {}),
    owner: siteSettings?.tailoringShop?.owner || BRAND_INFO.tailoringShop.owner,
    phone: siteSettings?.tailoringShop?.phone || BRAND_INFO.tailoringShop.phone,
    phoneDisplay:
      siteSettings?.tailoringShop?.phoneDisplay || BRAND_INFO.tailoringShop.phoneDisplay,
    whatsapp: siteSettings?.tailoringShop?.whatsapp || BRAND_INFO.tailoringShop.whatsapp,
    location: siteSettings?.tailoringShop?.location || BRAND_INFO.sharedAddress,
  };

  const fabricInfo = {
    ...BRAND_INFO.fabricShop,
    ...(siteSettings?.fabricShop || {}),
    owner: siteSettings?.fabricShop?.owner || BRAND_INFO.fabricShop.owner,
    phone: siteSettings?.fabricShop?.phone || BRAND_INFO.fabricShop.phone,
    phoneDisplay:
      siteSettings?.fabricShop?.phoneDisplay || BRAND_INFO.fabricShop.phoneDisplay,
    whatsapp: siteSettings?.fabricShop?.whatsapp || BRAND_INFO.fabricShop.whatsapp,
    location: siteSettings?.fabricShop?.location || BRAND_INFO.sharedAddress,
  };

  return (
    <div className="space-y-14 pb-20 font-sans">
      {/* Hero Banner */}
      <section
        id="contact-hero"
        className="bg-gradient-to-b from-forest-950 via-forest-900 to-forest-950 text-ivory py-14 sm:py-20 border-b border-gold/40 text-center relative overflow-hidden"
      >
        <div className="absolute -top-16 left-1/4 h-72 w-72 rounded-full bg-gold/24 blur-[95px] pointer-events-none" />
        <div className="absolute -bottom-16 right-1/4 h-72 w-72 rounded-full bg-forest-600/25 blur-[95px] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(var(--color-gold)_1px,transparent_1px)] [background-size:24px_24px] opacity-10 pointer-events-none" />

        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="liquid-glass-dark glass-sheen rounded-[2rem] border border-white/25 p-7 sm:p-10 space-y-4">
            <Badge variant="gold" size="sm" icon={Sparkles} className="mb-2 animate-hero-badge">
              Indore Boutique Showroom & Atelier
            </Badge>

            <h1 className="text-3xl sm:text-5xl font-serif font-bold text-ivory tracking-tight leading-tight animate-hero-headline headline-masked">
              Official Contact Details
            </h1>

            <p className="text-sm sm:text-base text-cream/85 max-w-2xl mx-auto leading-relaxed animate-hero-subtitle">
              Tailoring Home &amp; Fabric Home operate side by side at our Saifee Nagar boutique in Indore. Reach each department directly by phone, WhatsApp, or visit us in person.
            </p>
          </div>
        </div>
      </section>

      {/* Separate Elegant Contact Cards */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
            <ContactBusinessCard
              title="Tailoring Home"
              badgeText="Bespoke Stitching Atelier"
              owner={tailoringInfo.owner}
              specialty="Bespoke stitching, Dawoodi Bohra attire, school uniforms, formal suiting & precision alterations."
              phone={tailoringInfo.phone}
              phoneDisplay={tailoringInfo.phoneDisplay}
              whatsapp={tailoringInfo.whatsapp}
              address={tailoringInfo.location}
              mapsUrl={BRAND_INFO.mapsUrl}
              icon={Scissors}
              copiedBusiness={copiedBusiness}
              onCopyAddress={handleCopyAddress}
            />

            <ContactBusinessCard
              title="Fabric Home"
              badgeText="Curated Textile Showroom"
              owner={fabricInfo.owner}
              specialty="Pure natural silks, Swiss lawns, Rida prints, breathable cottons, linens & school uniform weaves."
              phone={fabricInfo.phone}
              phoneDisplay={fabricInfo.phoneDisplay}
              whatsapp={fabricInfo.whatsapp}
              address={fabricInfo.location}
              mapsUrl={BRAND_INFO.mapsUrl}
              icon={Layers}
              copiedBusiness={copiedBusiness}
              onCopyAddress={handleCopyAddress}
            />
          </div>
        </ScrollReveal>
      </section>

      {/* Explore Collections Quick Links */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="liquid-glass-cream rounded-3xl border border-gold/35 p-6 sm:p-8 space-y-5">
            <div className="text-center max-w-xl mx-auto space-y-1">
              <span className="text-[11px] uppercase font-semibold tracking-wider text-gold-dark block">
                Two Businesses Under One Roof
              </span>
              <h3 className="font-serif font-bold text-xl text-forest-900">
                Explore Our Collections
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
              <Link
                to={ROUTES.TAILORING}
                className="p-4 rounded-3xl border border-white/80 bg-ivory/75 backdrop-blur-md hover:bg-gold-faint hover:border-forest-700 hover:shadow-boutique-sm transition-all group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="h-9 w-9 rounded-full bg-forest-50 border border-forest-200/70 flex items-center justify-center">
                    <Scissors className="h-4 w-4 text-forest-800" />
                  </span>
                  <ArrowRight className="h-4 w-4 text-chocolate-400 group-hover:text-forest-800 group-hover:translate-x-0.5 transition-all" />
                </div>
                <h4 className="font-serif font-bold text-sm text-forest-900">
                  Tailoring Home
                </h4>
                <p className="text-[11px] text-chocolate-600 mt-1 leading-snug">
                  Kurta-Saya, Ridas, MSB/ABN uniforms &amp; bespoke suiting.
                </p>
              </Link>

              <Link
                to={ROUTES.FABRIC}
                className="p-4 rounded-3xl border border-white/80 bg-ivory/75 backdrop-blur-md hover:bg-gold-faint hover:border-forest-700 hover:shadow-boutique-sm transition-all group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="h-9 w-9 rounded-full bg-chocolate-50 border border-chocolate-200/70 flex items-center justify-center">
                    <Layers className="h-4 w-4 text-forest-800" />
                  </span>
                  <ArrowRight className="h-4 w-4 text-chocolate-400 group-hover:text-forest-800 group-hover:translate-x-0.5 transition-all" />
                </div>
                <h4 className="font-serif font-bold text-sm text-forest-900">
                  Fabric Home
                </h4>
                <p className="text-[11px] text-chocolate-600 mt-1 leading-snug">
                  Swiss lawns, Rida prints, silks, linens &amp; suiting wools.
                </p>
              </Link>

              <Link
                to={ROUTES.GALLERY}
                className="p-4 rounded-3xl border border-white/80 bg-ivory/75 backdrop-blur-md hover:bg-gold-faint hover:border-gold-dark hover:shadow-boutique-sm transition-all group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="h-9 w-9 rounded-full bg-gold-faint border border-gold/40 flex items-center justify-center">
                    <ImageIcon className="h-4 w-4 text-gold-dark" />
                  </span>
                  <ArrowRight className="h-4 w-4 text-chocolate-400 group-hover:text-gold-dark group-hover:translate-x-0.5 transition-all" />
                </div>
                <h4 className="font-serif font-bold text-sm text-forest-900">
                  Creation Gallery
                </h4>
                <p className="text-[11px] text-chocolate-600 mt-1 leading-snug">
                  Craftsmanship showcase &amp; textile reference gallery.
                </p>
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
};

export default ContactPage;
