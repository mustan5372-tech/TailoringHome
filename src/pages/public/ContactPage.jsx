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
    <div className="card-hover-boutique spatial-plane spatial-hover rounded-2xl border-gold/45 overflow-hidden flex flex-col justify-between">
      {/* Top Deep Forest Accent Header */}
      <div className="bg-forest-900 text-ivory px-6 py-5 border-b border-gold/35 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-forest-800 border border-gold/50 flex items-center justify-center shrink-0 shadow-xs">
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
              <div className="h-9 w-9 rounded-lg bg-cream border border-gold/35 flex items-center justify-center shrink-0 shadow-2xs">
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
              <div className="h-9 w-9 rounded-lg bg-cream border border-gold/35 flex items-center justify-center shrink-0 shadow-2xs">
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
              <div className="h-9 w-9 rounded-lg bg-cream border border-gold/35 flex items-center justify-center shrink-0 shadow-2xs">
                <MapPin className="h-4 w-4 text-forest-800" />
              </div>
              <div className="space-y-1.5 flex-1">
                <span className="block text-[11px] uppercase tracking-wider text-gold-dark font-semibold">
                  Shop Address
                </span>
                <p className="text-xs sm:text-sm text-chocolate-800 leading-relaxed select-all bg-cream p-3 rounded-xl border border-cream-border">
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
                      aria-label="Google Maps Directions"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-forest-900 transition-colors"
                    >
                      <span>Get Directions</span>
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
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-forest-900 hover:bg-forest-800 text-ivory font-sans font-semibold text-sm border border-gold/50 shadow-sm transition-all duration-200"
          >
            <Phone className="h-4 w-4 text-gold-light shrink-0" />
            <span>Call Now ({phoneDisplay})</span>
          </a>

          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-ivory font-sans font-semibold text-sm border border-gold/40 shadow-sm transition-all duration-200"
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
      {/* Editorial Twin-Showroom Contact Hero */}
      <section
        id="contact-hero"
        className="bg-gradient-to-br from-forest-950 via-forest-900 to-chocolate-950 text-ivory py-14 sm:py-20 border-b border-gold/40 relative overflow-hidden"
      >
        <div className="absolute -bottom-16 right-8 w-80 h-80 rounded-full bg-gold/10 blur-3xl pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(var(--color-gold)_1px,transparent_1px)] [background-size:24px_24px] opacity-10 pointer-events-none" />

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2.5 animate-hero-badge">
                <span className="h-px w-8 bg-gold-light" />
                <Badge variant="gold" size="sm" icon={Sparkles}>
                  Indore Boutique Showroom &amp; Atelier
                </Badge>
              </div>

              <h1 className="text-3xl sm:text-5xl font-serif font-bold text-ivory tracking-tight leading-[1.13] animate-hero-headline headline-masked">
                Official Contact Details
              </h1>
            </div>

            <div className="lg:col-span-5 lg:pb-1 animate-hero-subtitle">
              <p className="text-sm sm:text-base text-cream/90 leading-relaxed border-l-2 border-gold/55 pl-4">
                Tailoring Home &amp; Fabric Home operate side by side at our Saifee Nagar boutique in Indore. Reach each department directly by phone, WhatsApp, or visit us in person.
              </p>
            </div>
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
          <div className="spatial-plane-cream rounded-2xl border-gold/35 p-6 sm:p-8 space-y-5">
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
                className="p-4 rounded-xl border border-cream-border bg-ivory spatial-hover hover:bg-gold-faint hover:border-forest-700 transition-all group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="h-9 w-9 rounded-lg bg-forest-50 border border-forest-200 flex items-center justify-center">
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
                className="p-4 rounded-xl border border-cream-border bg-ivory spatial-hover hover:bg-gold-faint hover:border-forest-700 transition-all group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="h-9 w-9 rounded-lg bg-chocolate-50 border border-chocolate-200 flex items-center justify-center">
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
                className="p-4 rounded-xl border border-cream-border bg-ivory spatial-hover hover:bg-gold-faint hover:border-gold-dark transition-all group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="h-9 w-9 rounded-lg bg-amber-50 border border-gold/40 flex items-center justify-center">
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
