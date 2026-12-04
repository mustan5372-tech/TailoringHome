import React, { useState } from 'react';
import { Scissors, Layers, ArrowRight, Sparkles, MessageCircle, CheckCircle2 } from 'lucide-react';
import { Card } from './Card';
import { Badge } from './Badge';
import { Button } from './Button';
import { ScrollReveal } from './ScrollReveal';
import { ROUTES, BRAND_INFO, buildWhatsAppUrl } from '../../constants/navigation';

const PAIRINGS = [
  {
    id: 'rida-libas',
    label: 'Rida & Traditional Attire',
    badge: 'Community Bespoke',
    summary:
      'Select breathable Swiss lawn prints or ceremonial silk cloth at Fabric Home, then walk straight across the same roof to Tailoring Home for custom pardi, painel, and scalloped finishing.',
    fabricPick: {
      title: 'Swiss Lawns & Rida Prints',
      detail: 'Cool cotton lawns, tonal borders, matched dupatta sets, and subtle zari accents.',
      to: `${ROUTES.FABRIC}#rida-fabrics`,
      cta: 'Browse Rida Fabrics',
    },
    tailoringPick: {
      title: 'Bespoke Rida & Libas Stitching',
      detail: 'Measured drape, traditional yoke geometry, neat piping, and comfort-first linings.',
      to: `${ROUTES.TAILORING}#bohra-traditional`,
      cta: 'Explore Traditional Cuts',
    },
    highlights: [
      'True colour matching in daylight between Fabric & Tailoring desks',
      'Single visit measurement & yardage calculation (no wasted cloth)',
      'Custom lace, gota, and contrast trim pairing on request',
    ],
  },
  {
    id: 'formal-suiting',
    label: 'Bespoke Formal Suiting',
    badge: 'Precision Tailoring',
    summary:
      'Pair high-twist wool blends, linen-cotton weaves, or Giza shirting from Fabric Home with canvas-structured jackets, waistcoats, and pleated trousers crafted at Tailoring Home.',
    fabricPick: {
      title: 'Suiting Wool, Linen & Poplin',
      detail: 'Wrinkle-resistant tropical weaves, crisp shirtings, and breathable summer linens.',
      to: `${ROUTES.FABRIC}#suiting-formal`,
      cta: 'Browse Suiting Cloth',
    },
    tailoringPick: {
      title: 'Two-Piece, Three-Piece & Shirtings',
      detail: 'Hand-basted chest canvas, balanced shoulder pitch, and personalized pocket layouts.',
      to: `${ROUTES.TAILORING}#formal-bespoke`,
      cta: 'Explore Formal Cuts',
    },
    highlights: [
      'Exact trouser break & jacket drape matched to cloth weight',
      'Coordinated inner lining, horn/corozo buttons & crisp collar interlining',
      'Trial fitting available before final pressing',
    ],
  },
  {
    id: 'festive-silk',
    label: 'Silk & Festive Ensembles',
    badge: 'Celebration Edit',
    summary:
      'Combine luminous pure mulberry silks, brocades, and fine organzas with sculpted Kurta-Saya sets, sherwanis, and occasion silhouettes.',
    fabricPick: {
      title: 'Pure Silks, Brocade & Raw Silk',
      detail: 'Rich selvedge silks, subtle metallic buttis, and festive jewel tones.',
      to: `${ROUTES.FABRIC}#pure-silks`,
      cta: 'Browse Silk Archive',
    },
    tailoringPick: {
      title: 'Saya, Kurta & Occasion Cuts',
      detail: 'French-seamed silk construction, breathable cotton backing & heirloom embroidery alignment.',
      to: `${ROUTES.TAILORING}#bohra-traditional`,
      cta: 'View Occasion Stitching',
    },
    highlights: [
      'Protective mulmul lining paired directly with delicate silk weaves',
      'Motif centering across plackets, sleeves, and hems',
      'Matched groom & family coordinated ensemble planning',
    ],
  },
  {
    id: 'school-uniform',
    label: 'School Uniform Complete Sets',
    badge: 'All-Weather Durability',
    summary:
      'Verify official school shade & check fabric at Fabric Home and have multiple sets stitched to growth-friendly measurements at Tailoring Home in one stop.',
    fabricPick: {
      title: 'Colourfast Uniform Textiles',
      detail: 'Breathable poly-cotton shirtings, sturdy suiting twill, and school-matched checks.',
      to: `${ROUTES.FABRIC}#uniform-materials`,
      cta: 'Browse Uniform Cloth',
    },
    tailoringPick: {
      title: 'Regulation Uniform Stitching',
      detail: 'Reinforced seams, extra grow-room inlay, durable fasteners & crisp pleats.',
      to: `${ROUTES.TAILORING}#school-uniforms`,
      cta: 'Explore Uniform Services',
    },
    highlights: [
      'Shade consistency across siblings & full academic-year sets',
      'Extra seam allowance built into hems & waistbands for growth',
      'Express turn-around during back-to-school terms',
    ],
  },
];

export const EnsemblePairingShowcase = () => {
  const [activeId, setActiveId] = useState(PAIRINGS[0].id);
  const activePairing = PAIRINGS.find((p) => p.id === activeId) || PAIRINGS[0];

  const tailoringWa = buildWhatsAppUrl(
    BRAND_INFO.tailoringShop.phone,
    `Assalamu Alaikum Tailoring Home, I would like to discuss stitching for "${activePairing.label}" paired from Fabric Home.`
  );
  const fabricWa = buildWhatsAppUrl(
    BRAND_INFO.fabricShop.phone,
    `Assalamu Alaikum Fabric Home, I would like cloth availability for "${activePairing.label}".`
  );

  return (
    <section
      id="ensemble-pairing"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24 md:scroll-mt-28"
    >
      <ScrollReveal>
        <div className="liquid-glass rounded-3xl overflow-hidden">
          <div className="bg-forest-900/92 backdrop-blur-xl text-ivory px-6 sm:px-10 py-7 border-b border-gold/30 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1.5">
              <Badge variant="gold" size="xs" icon={Sparkles}>
                One Roof • Complete Ensemble Workflow
              </Badge>
              <h2 className="font-serif font-bold text-2xl sm:text-3xl text-ivory">
                Pair Fabric & Bespoke Stitching Together
              </h2>
              <p className="text-xs sm:text-sm text-cream/85 font-sans max-w-2xl">
                Choose how Fabric Home textiles and Tailoring Home craftsmanship come together seamlessly at our Saifee Nagar twin showroom.
              </p>
            </div>
          </div>

          {/* Interactive Tabs */}
          <div className="px-6 sm:px-10 pt-5 pb-3 border-b border-chocolate-200/35 bg-cream/45 backdrop-blur-md flex flex-wrap gap-2">
            {PAIRINGS.map((pair) => {
              const isActive = pair.id === activePairing.id;
              return (
                <button
                  key={pair.id}
                  type="button"
                  onClick={() => setActiveId(pair.id)}
                  className={`px-4 py-2 rounded-full text-xs font-medium font-sans transition-all cursor-pointer border backdrop-blur-md ${
                    isActive
                      ? 'bg-maroon-800/92 text-ivory border-maroon-700/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                      : 'bg-ivory/75 text-chocolate-800 border-white/80 hover:border-gold hover:text-maroon-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
                  }`}
                >
                  {pair.label}
                </button>
              );
            })}
          </div>

          {/* Active Pairing Content */}
          <div className="p-6 sm:p-10 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <span className="text-[11px] uppercase tracking-widest text-gold-dark font-semibold font-sans">
                  {activePairing.badge}
                </span>
                <h3 className="font-serif font-bold text-xl sm:text-2xl text-chocolate-900 mt-0.5">
                  {activePairing.label}
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-chocolate-700 font-sans leading-relaxed max-w-2xl">
                {activePairing.summary}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Step 1: Fabric Home */}
              <Card variant="outlined" padding="md" className="bg-cream/50 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-chocolate-700">
                      <Layers className="h-3.5 w-3.5 text-gold-dark" />
                      Step 1 • Select Textile at Fabric Home
                    </span>
                  </div>
                  <h4 className="font-serif font-bold text-lg text-chocolate-900">
                    {activePairing.fabricPick.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-chocolate-600 font-sans leading-relaxed">
                    {activePairing.fabricPick.detail}
                  </p>
                </div>
                <div className="pt-4 mt-4 border-t border-cream-border flex flex-wrap gap-2">
                  <Button
                    to={activePairing.fabricPick.to}
                    variant="outline"
                    size="sm"
                    icon={ArrowRight}
                    iconPosition="right"
                    className="text-xs"
                  >
                    {activePairing.fabricPick.cta}
                  </Button>
                  <Button
                    href={fabricWa}
                    variant="gold"
                    size="sm"
                    icon={MessageCircle}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs"
                  >
                    Ask Fabric Desk
                  </Button>
                </div>
              </Card>

              {/* Step 2: Tailoring Home */}
              <Card variant="outlined" padding="md" className="bg-cream/50 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                      <Scissors className="h-3.5 w-3.5 text-maroon-700" />
                      Step 2 • Custom Cut at Tailoring Home
                    </span>
                  </div>
                  <h4 className="font-serif font-bold text-lg text-chocolate-900">
                    {activePairing.tailoringPick.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-chocolate-600 font-sans leading-relaxed">
                    {activePairing.tailoringPick.detail}
                  </p>
                </div>
                <div className="pt-4 mt-4 border-t border-cream-border flex flex-wrap gap-2">
                  <Button
                    to={activePairing.tailoringPick.to}
                    variant="primary"
                    size="sm"
                    icon={ArrowRight}
                    iconPosition="right"
                    className="text-xs"
                  >
                    {activePairing.tailoringPick.cta}
                  </Button>
                  <Button
                    href={tailoringWa}
                    variant="gold"
                    size="sm"
                    icon={MessageCircle}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs"
                  >
                    Book Fitting on WhatsApp
                  </Button>
                </div>
              </Card>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              {activePairing.highlights.map((pt, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 text-xs text-chocolate-700 bg-ivory/70 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
                >
                  <span className="h-5 w-5 rounded-full bg-forest-50 border border-forest-200/70 flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle2 className="h-3 w-3 text-forest-800" />
                  </span>
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </ScrollReveal>
    </section>
  );
};

export default EnsemblePairingShowcase;
