import React from 'react';
import {
  CheckCircle2,
  Eye,
  MessageCircle,
  Sparkles,
  GraduationCap,
  Bookmark,
} from 'lucide-react';
import { Card } from './Card';
import { Badge } from './Badge';
import { Button } from './Button';
import { getCatalogueItemPhotos } from '../../utils/cataloguePhotos';
import { useShortlist } from '../../context/useShortlist';

/**
 * CatalogueItemCard
 *
 * Clean, information-focused boutique catalogue card for Tailoring Home and Fabric Home.
 * STRICT RULE: Never displays actual product photographs directly inside the catalogue card/grid.
 * Customers click the prominent "View Photo" button to load and view photographs on demand.
 */
export const CatalogueItemCard = ({
  item,
  business = 'tailoring', // 'tailoring' | 'fabric'
  isHighlighted = false,
  isSchool = false,
  inquiryHref = null,
  inquiryLabel = 'Inquire on WhatsApp',
  detailsHeading = null,
  onViewPhoto,
}) => {
  const photos = getCatalogueItemPhotos(item);
  const photoCount = photos.length;
  const { isShortlisted, toggleShortlist } = useShortlist();
  const saved = item?.id ? isShortlisted(item.id, business) : false;
  const displayCategory =
    item.categoryLabel || item.subcategory || item.badge || (business === 'fabric' ? 'Fabric' : 'Tailoring');

  const BadgeIcon = item.isCommunitySpecial
    ? Sparkles
    : isSchool
    ? GraduationCap
    : undefined;

  return (
    <Card
      variant="default"
      padding="none"
      className={`card-hover-boutique flex flex-col justify-between h-full overflow-hidden group ${
        isHighlighted
          ? 'border-2 border-gold/60 shadow-xs hover:border-gold ring-1 ring-gold/20'
          : isSchool
          ? 'border-2 border-forest-200 hover:border-forest-600 shadow-xs'
          : 'border border-white/75 hover:border-gold/70'
      }`}
    >
      {/* Top Heritage Accent Bar (Deep Forest Green + Champagne Gold) */}
      <div>
        <div
          className={`h-1.5 w-full ${
            isHighlighted
              ? 'bg-gradient-to-r from-forest-800 via-gold to-forest-800'
              : 'bg-forest-800'
          }`}
        />

        <div className={isSchool ? 'p-6 sm:p-7 space-y-4' : 'p-5 sm:p-6 space-y-3.5'}>
          {/* Category & Badge Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-cream-border">
            <Badge
              variant={item.badgeVariant || (isHighlighted ? 'gold' : 'forest')}
              size={isSchool ? 'sm' : 'xs'}
              icon={BadgeIcon}
            >
              {item.badge || displayCategory}
            </Badge>

            {item.subcategory && (
              <span className="text-[11px] font-sans font-semibold text-forest-800 uppercase tracking-wider">
                {item.subcategory}
              </span>
            )}
          </div>

          {/* Fabric Provenance / Weave Line (Genuine Fabric Metadata Only) */}
          {business === 'fabric' && (item.weave || item.origin) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-chocolate-600 font-sans">
              {item.weave && (
                <span>
                  <strong className="text-forest-900">Weave:</strong> {item.weave}
                </span>
              )}
              {item.origin && (
                <span className="italic text-chocolate-500">Origin: {item.origin}</span>
              )}
            </div>
          )}

          {/* Product or Fabric Title */}
          <h3
            className={`font-serif font-bold text-chocolate-900 leading-snug ${
              isSchool ? 'text-2xl' : 'text-lg sm:text-xl'
            }`}
          >
            {item.title}
          </h3>

          {/* Authentic Description */}
          <p
            className={`text-chocolate-600 leading-relaxed font-sans ${
              isSchool ? 'text-sm' : 'text-xs sm:text-[13px]'
            }`}
          >
            {item.description}
          </p>

          {/* Recommended Use (when provided in Fabric Home data) */}
          {item.idealFor && (
            <div className="bg-cream/65 backdrop-blur-md p-2.5 sm:p-3 rounded-2xl border border-white/70 text-[11px] sm:text-xs text-chocolate-700 font-sans shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
              <strong className="text-forest-900">Recommended For: </strong>
              <span>{item.idealFor}</span>
            </div>
          )}

          {/* Genuine Specifications / Craftsmanship Checklist */}
          {Array.isArray(item.details) && item.details.length > 0 && (
            <div className="space-y-1.5 pt-3 border-t border-cream-border text-[11px] sm:text-xs text-chocolate-700 font-sans">
              {detailsHeading && (
                <div className="text-[11px] uppercase tracking-wider font-semibold text-forest-900 mb-1.5">
                  {detailsHeading}
                </div>
              )}
              {item.details.map((detail, dIdx) => (
                <div key={dIdx} className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-forest-700 shrink-0 mt-0.5" />
                  <span>{detail}</span>
                </div>
              ))}
            </div>
          )}

          {/* Descriptive Tags */}
          {Array.isArray(item.tags) && item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-3 border-t border-cream-border">
              {item.tags.map((tag, tIdx) => (
                <span
                  key={tIdx}
                  className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-ivory/75 backdrop-blur-sm text-chocolate-700 border border-white/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Action Controls: Photo Indicator + Prominent "View Photo" + Inquiry */}
      <div className={`${isSchool ? 'p-6 sm:p-7 pt-0' : 'p-5 sm:p-6 pt-0'} space-y-2.5 mt-auto`}>
        <div className="flex items-center justify-between text-[11px] font-sans px-0.5">
          {photoCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-forest-800 font-medium">
              <span className="h-2 w-2 rounded-full bg-gold ring-2 ring-gold/25 shrink-0" />
              <span>
                {photoCount === 1
                  ? 'Original Photo Available'
                  : `${photoCount} Original Photos`}
              </span>
            </span>
          ) : (
            <span className="text-chocolate-400 italic">Workshop photo pending</span>
          )}

          {item?.id && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleShortlist(item, business);
              }}
              aria-label={
                saved
                  ? `Remove ${item.title || item.name || 'item'} from shortlist`
                  : `Save ${item.title || item.name || 'item'} to shortlist`
              }
              title={saved ? 'Remove from Atelier Shortlist' : 'Save to Atelier Shortlist'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-medium backdrop-blur-md transition-all cursor-pointer ${
                saved
                  ? 'bg-maroon-50/85 text-maroon-800 border-maroon-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
                  : 'bg-ivory/75 text-chocolate-700 border-white/80 hover:border-gold hover:text-maroon-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
              }`}
            >
              <Bookmark
                className={`h-3 w-3 ${saved ? 'fill-maroon-700 text-maroon-700' : 'text-gold-dark'}`}
              />
              <span>{saved ? 'Saved' : 'Save'}</span>
            </button>
          )}
        </div>

        <Button
          type="button"
          variant="forest"
          size={isSchool ? 'md' : 'sm'}
          fullWidth
          icon={Eye}
          onClick={() => onViewPhoto?.(item)}
          className="text-xs font-semibold justify-center"
        >
          {photoCount > 1 ? `View Photo (${photoCount})` : 'View Photo'}
        </Button>

        {inquiryHref && (
          <Button
            href={inquiryHref}
            variant={isHighlighted ? 'gold' : 'outline'}
            size={isSchool ? 'md' : 'sm'}
            fullWidth
            icon={MessageCircle}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs justify-center"
          >
            {inquiryLabel}
          </Button>
        )}
      </div>
    </Card>
  );
};

export default CatalogueItemCard;
