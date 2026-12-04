import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  Bookmark,
  Trash2,
  MessageCircle,
  Scissors,
  Layers,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { useShortlist } from '../../context/useShortlist';
import { BRAND_INFO, ROUTES, buildWhatsAppUrl } from '../../constants/navigation';
import { Button } from './Button';

/**
 * Slide-over Atelier Shortlist Drawer ("Inquiry Tray")
 * Lets customers gather outfits and textiles of interest and inquire together on WhatsApp.
 */
export const ShortlistDrawer = () => {
  const {
    shortlistedItems,
    isDrawerOpen,
    closeDrawer,
    removeFromShortlist,
    clearShortlist,
  } = useShortlist();

  useEffect(() => {
    if (!isDrawerOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow || '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isDrawerOpen, closeDrawer]);

  if (!isDrawerOpen) return null;

  const tailoringSelections = shortlistedItems.filter((i) => i.business === 'tailoring');
  const fabricSelections = shortlistedItems.filter((i) => i.business === 'fabric');

  const formatInquiryMessage = (shopTitle, ownerName, items) => {
    const lines = items.map((item, idx) => `${idx + 1}. ${item.title}`).join('\n');
    return `Hello ${ownerName} (${shopTitle}), I would like to inquire about these shortlisted selections:\n${lines}`;
  };

  const tailoringWhatsappHref =
    tailoringSelections.length > 0
      ? buildWhatsAppUrl(
          BRAND_INFO.tailoringShop.whatsapp || BRAND_INFO.tailoringShop.phone,
          formatInquiryMessage(
            'Tailoring Home',
            BRAND_INFO.tailoringShop.owner,
            tailoringSelections
          )
        )
      : null;

  const fabricWhatsappHref =
    fabricSelections.length > 0
      ? buildWhatsAppUrl(
          BRAND_INFO.fabricShop.whatsapp || BRAND_INFO.fabricShop.phone,
          formatInquiryMessage(
            'Fabric Home',
            BRAND_INFO.fabricShop.owner,
            fabricSelections
          )
        )
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shortlisted Atelier Selections"
      className="fixed inset-0 z-50 bg-chocolate-950/70 backdrop-blur-xs flex justify-end animate-modal-backdrop"
      onClick={closeDrawer}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-ivory/86 backdrop-blur-2xl h-full shadow-2xl border-l border-white/65 flex flex-col animate-modal-panel"
      >
        {/* Header */}
        <div className="bg-forest-900/92 backdrop-blur-xl text-ivory px-5 py-4 border-b border-gold/35 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-forest-800/80 border border-gold/50 flex items-center justify-center text-gold-light shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
              <Bookmark className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-ivory leading-tight">
                Your Shortlist ({shortlistedItems.length})
              </h2>
              <p className="text-[11px] text-gold-light font-sans">
                Save cuts &amp; fabrics to inquire together on WhatsApp
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close shortlist drawer"
            className="h-8 w-8 rounded-full bg-forest-950/60 hover:bg-maroon-800 text-ivory flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {shortlistedItems.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-4">
              <div className="h-14 w-14 mx-auto rounded-full bg-cream border border-gold/40 flex items-center justify-center text-forest-800">
                <Sparkles className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-serif font-bold text-lg text-chocolate-900">
                  No Items Shortlisted Yet
                </h3>
                <p className="text-xs text-chocolate-600 font-sans leading-relaxed">
                  Tap <strong>Save</strong> on any bespoke stitching item or fabric swatch while browsing to build an inquiry list for Mohammed or Maryam Taalwala.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <Button to={ROUTES.TAILORING} onClick={closeDrawer} variant="forest" size="sm">
                  Browse Tailoring
                </Button>
                <Button to={ROUTES.FABRIC} onClick={closeDrawer} variant="outline" size="sm">
                  Browse Fabrics
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {shortlistedItems.map((entry) => {
                const targetPath =
                  entry.business === 'fabric'
                    ? `${ROUTES.FABRIC}?item=${encodeURIComponent(entry.id)}`
                    : `${ROUTES.TAILORING}?item=${encodeURIComponent(entry.id)}`;
                return (
                  <div
                    key={entry.key}
                    className="liquid-glass rounded-2xl p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full backdrop-blur-md ${
                          entry.business === 'fabric'
                            ? 'bg-cream/85 text-chocolate-800 border border-chocolate-200/75'
                            : 'bg-maroon-50/85 text-maroon-800 border border-maroon-200/75'
                        }`}
                      >
                        {entry.business === 'fabric' ? (
                          <Layers className="h-2.5 w-2.5" />
                        ) : (
                          <Scissors className="h-2.5 w-2.5" />
                        )}
                        {entry.business === 'fabric' ? 'Fabric Home' : 'Tailoring Home'}
                      </span>

                      <Link
                        to={targetPath}
                        onClick={closeDrawer}
                        className="block font-serif font-bold text-sm text-chocolate-900 hover:text-maroon-800 transition-colors truncate"
                      >
                        {entry.title}
                      </Link>

                      {entry.categoryLabel && (
                        <p className="text-[11px] text-chocolate-500 font-sans truncate">
                          {entry.categoryLabel}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Link
                        to={targetPath}
                        onClick={closeDrawer}
                        aria-label={`View ${entry.title}`}
                        title="Open item"
                        className="p-2 rounded-full text-forest-800 hover:bg-ivory/90 transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFromShortlist(entry.key)}
                        aria-label={`Remove ${entry.title} from shortlist`}
                        title="Remove"
                        className="p-2 rounded-full text-chocolate-400 hover:text-rose-700 hover:bg-rose-50/80 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {shortlistedItems.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-white/60 bg-cream/75 backdrop-blur-xl space-y-2.5 shrink-0">
            {tailoringWhatsappHref && (
              <a
                href={tailoringWhatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-forest-900/92 hover:bg-forest-800 text-ivory text-xs font-semibold font-sans border border-gold/40 shadow-[inset_0_1px_0_rgba(223,199,143,0.28)] transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-gold-light" />
                <span>
                  WhatsApp Tailoring Home ({tailoringSelections.length})
                </span>
              </a>
            )}

            {fabricWhatsappHref && (
              <a
                href={fabricWhatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-emerald-800/92 hover:bg-emerald-700 text-ivory text-xs font-semibold font-sans border border-gold/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-gold-light" />
                <span>
                  WhatsApp Fabric Home ({fabricSelections.length})
                </span>
              </a>
            )}

            <button
              type="button"
              onClick={clearShortlist}
              className="w-full py-1.5 rounded-full text-[11px] font-medium text-chocolate-500 hover:text-rose-700 hover:bg-rose-50/50 transition-colors cursor-pointer"
            >
              Clear Shortlist
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ShortlistDrawer;

