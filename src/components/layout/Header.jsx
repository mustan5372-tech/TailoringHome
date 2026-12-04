import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, MapPin, Sparkles } from 'lucide-react';
import { BRAND_INFO, ROUTES } from '../../constants/navigation';

export const Header = () => {
  return (
    <div className="bg-chocolate-900/92 backdrop-blur-md text-ivory/85 text-xs py-2 px-4 border-b border-gold/20">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-2">
        {/* Boutique Tagline / Announcement */}
        <div className="flex items-center gap-2 text-center md:text-left">
          <Sparkles className="h-3.5 w-3.5 text-gold shrink-0 hidden sm:inline-block" />
          <span className="font-serif italic text-gold-light">
            Two Boutiques Under One Roof:
          </span>
          <span className="hidden sm:inline text-ivory/70">
            Bespoke Tailoring & Handpicked Luxury Textiles
          </span>
        </div>

        {/* Quick Contact & Shop Address */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-ivory/80">
          <Link
            to={ROUTES.CONTACT}
            className="flex items-center gap-1.5 hover:text-gold transition-colors"
            title={BRAND_INFO.sharedAddress}
          >
            <MapPin className="h-3 w-3 text-gold/80 shrink-0" />
            <span>Shop No 07, Saifee Nagar, Indore</span>
          </Link>
          <span className="text-chocolate-600 hidden sm:inline">|</span>
          <a
            href={`tel:${BRAND_INFO.tailoringShop.phone}`}
            className="flex items-center gap-1.5 hover:text-gold transition-colors"
          >
            <Phone className="h-3 w-3 text-gold/80 shrink-0" />
            <span>
              <span className="hidden lg:inline">Tailoring: </span>
              {BRAND_INFO.tailoringShop.phoneDisplay}
            </span>
          </a>
          <span className="text-chocolate-600 hidden sm:inline">|</span>
          <a
            href={`tel:${BRAND_INFO.fabricShop.phone}`}
            className="hidden sm:flex items-center gap-1.5 hover:text-gold transition-colors"
          >
            <Phone className="h-3 w-3 text-gold/80 shrink-0" />
            <span>
              <span className="hidden lg:inline">Fabric: </span>
              {BRAND_INFO.fabricShop.phoneDisplay}
            </span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default Header;
