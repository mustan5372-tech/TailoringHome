import React from 'react';
import { Phone, MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '../../constants/navigation';

/**
 * Slim mobile-only sticky contact bar for department catalogue pages.
 * Lets mobile shoppers call or WhatsApp the active shop directly without scrolling.
 */
export const MobileDepartmentBar = ({
  shopName,
  ownerName,
  phone,
  whatsapp,
  whatsappMessage,
}) => {
  const telHref = `tel:${String(phone || '').replace(/[^+\d]/g, '')}`;
  const whatsappHref = buildWhatsAppUrl(whatsapp || phone, whatsappMessage);

  return (
    <div className="md:hidden fixed bottom-2.5 inset-x-3 z-30 liquid-glass-dark bg-forest-950/84 rounded-full border border-gold/40 px-4 py-2.5 print:hidden">
      <div className="max-w-lg mx-auto flex items-center justify-between gap-2.5">
        <div className="min-w-0 pl-1">
          <p className="font-serif font-bold text-xs text-ivory truncate">{shopName}</p>
          {ownerName && (
            <p className="text-[10px] text-gold-light truncate font-sans">{ownerName}</p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={telHref}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gold text-chocolate-950 font-sans font-semibold text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
          >
            <Phone className="h-3.5 w-3.5 shrink-0" />
            <span>Call</span>
          </a>

          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-700/95 text-ivory font-sans font-semibold text-xs border border-gold/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>WhatsApp</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};

export default MobileDepartmentBar;

