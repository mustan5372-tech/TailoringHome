import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUp,
  Compass,
  Home,
  Scissors,
  Layers,
  Sparkles,
  ArrowDown,
  X,
  Info,
  Phone,
} from 'lucide-react';
import { scrollToTop, scrollToFooter, scrollToTarget } from '../../utils/scrollUtils';
import { ROUTES } from '../../constants/navigation';

/**
 * QuickNavWidget
 * Floating navigation widget providing:
 * 1. Accessible Back-to-Top button (visible after scrolling > 300px).
 * 2. Quick Section Navigation popover (Home, Tailoring Home, Fabric Home, Creation Gallery, Footer).
 * 3. Direct Footer Access action.
 * 4. Responsive design (compact on mobile, unobstructed placement).
 */
export const QuickNavWidget = () => {
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const widgetRef = useRef(null);

  // Monitor scroll distance for back-to-top visibility
  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close menu on click outside or Escape key
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (widgetRef.current && !widgetRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Navigate or scroll smoothly
  const handleNavigate = (path, elementId = null) => {
    setIsOpen(false);
    if (location.pathname === path) {
      if (elementId) {
        scrollToTarget(elementId, 90);
      } else {
        scrollToTop();
      }
    } else {
      navigate(path);
    }
  };

  const handleGoToFooter = () => {
    setIsOpen(false);
    scrollToFooter();
  };

  const hasMobileActionBar =
    location.pathname === ROUTES.TAILORING || location.pathname === ROUTES.FABRIC;

  return (
    <div
      ref={widgetRef}
      className={`fixed right-4 sm:right-6 z-40 flex flex-col items-end gap-2.5 print:hidden select-none ${
        hasMobileActionBar ? 'bottom-16 md:bottom-6' : 'bottom-5 sm:bottom-6'
      }`}
    >
      {/* Quick Navigation Popover Menu (Solid Crisp Ivory Card) */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Quick section navigation"
          className="w-68 sm:w-72 bg-ivory rounded-3xl border-2 border-gold/45 shadow-2xl p-3.5 text-chocolate-900 animate-in fade-in zoom-in-95 duration-150 mb-1"
        >
          <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-cream-border">
            <div className="flex items-center gap-1.5 text-xs font-serif font-bold text-maroon-800 tracking-wide uppercase">
              <Compass className="h-3.5 w-3.5 text-gold" />
              <span>Quick Navigation</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-full text-chocolate-500 hover:text-chocolate-800 hover:bg-cream cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1 text-xs font-sans max-h-[65vh] overflow-y-auto pr-0.5">
            <button
              type="button"
              onClick={() => handleNavigate(ROUTES.HOME)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-left transition-colors cursor-pointer ${
                location.pathname === ROUTES.HOME
                  ? 'bg-maroon-50 text-maroon-800 font-semibold border border-maroon-200'
                  : 'text-chocolate-800 hover:bg-cream-soft hover:text-maroon-800'
              }`}
            >
              <Home className="h-4 w-4 text-chocolate-500 shrink-0" />
              <div className="flex-1">
                <span className="block font-medium">Home</span>
                <span className="text-[10px] text-chocolate-500">Main Boutique Entrance</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate(ROUTES.TAILORING, 'tailoring-hero')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-left transition-colors cursor-pointer ${
                location.pathname === ROUTES.TAILORING
                  ? 'bg-maroon-50 text-maroon-800 font-semibold border border-maroon-200'
                  : 'text-chocolate-800 hover:bg-cream-soft hover:text-maroon-800'
              }`}
            >
              <Scissors className="h-4 w-4 text-maroon-700 shrink-0" />
              <div className="flex-1">
                <span className="block font-medium">Tailoring Home</span>
                <span className="text-[10px] text-chocolate-500">Custom Stitching & Atelier</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate(ROUTES.FABRIC, 'fabric-hero')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-left transition-colors cursor-pointer ${
                location.pathname === ROUTES.FABRIC
                  ? 'bg-maroon-50 text-maroon-800 font-semibold border border-maroon-200'
                  : 'text-chocolate-800 hover:bg-cream-soft hover:text-maroon-800'
              }`}
            >
              <Layers className="h-4 w-4 text-chocolate-600 shrink-0" />
              <div className="flex-1">
                <span className="block font-medium">Fabric Home</span>
                <span className="text-[10px] text-chocolate-500">Curated Textiles & Swatches</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate(ROUTES.GALLERY, 'gallery-hero')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-left transition-colors cursor-pointer ${
                location.pathname === ROUTES.GALLERY
                  ? 'bg-maroon-50 text-maroon-800 font-semibold border border-maroon-200'
                  : 'text-chocolate-800 hover:bg-cream-soft hover:text-maroon-800'
              }`}
            >
              <Sparkles className="h-4 w-4 text-gold shrink-0" />
              <div className="flex-1">
                <span className="block font-medium">Creation Gallery</span>
                <span className="text-[10px] text-chocolate-500">Finished Works Showcase</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate(ROUTES.ABOUT, 'about-hero')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-left transition-colors cursor-pointer ${
                location.pathname === ROUTES.ABOUT
                  ? 'bg-maroon-50 text-maroon-800 font-semibold border border-maroon-200'
                  : 'text-chocolate-800 hover:bg-cream-soft hover:text-maroon-800'
              }`}
            >
              <Info className="h-4 w-4 text-forest-800 shrink-0" />
              <div className="flex-1">
                <span className="block font-medium">About Us</span>
                <span className="text-[10px] text-chocolate-500">Twin-Atelier Heritage</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate(ROUTES.CONTACT, 'contact-hero')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-left transition-colors cursor-pointer ${
                location.pathname === ROUTES.CONTACT
                  ? 'bg-maroon-50 text-maroon-800 font-semibold border border-maroon-200'
                  : 'text-chocolate-800 hover:bg-cream-soft hover:text-maroon-800'
              }`}
            >
              <Phone className="h-4 w-4 text-emerald-700 shrink-0" />
              <div className="flex-1">
                <span className="block font-medium">Contact Page</span>
                <span className="text-[10px] text-chocolate-500">Phones, WhatsApp &amp; Directions</span>
              </div>
            </button>

            {/* Direct Footer Access */}
            <div className="pt-2 mt-1 border-t border-cream-border">
              <button
                type="button"
                onClick={handleGoToFooter}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-full text-left bg-chocolate-900 text-ivory hover:bg-chocolate-800 transition-colors shadow-xs font-semibold cursor-pointer"
              >
                <ArrowDown className="h-4 w-4 text-gold shrink-0" />
                <div className="flex-1">
                  <span className="block">Go to Footer</span>
                  <span className="text-[10px] text-ivory/75">Address, Contacts &amp; Info</span>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Action Buttons */}
      <div className="flex items-center gap-2">
        {/* Quick Nav Menu Trigger */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label="Quick section navigation menu"
          title="Jump to sections or footer"
          className={`flex items-center gap-1.5 px-4 py-2.5 rounded-full backdrop-blur-xl shadow-boutique-lg border transition-all duration-200 text-xs font-sans font-semibold cursor-pointer ${
            isOpen
              ? 'bg-maroon-800/92 text-ivory border-gold/50 ring-2 ring-gold/30'
              : 'bg-ivory/78 hover:bg-ivory text-chocolate-900 border-white/80 hover:border-gold shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
          }`}
        >
          <Compass className="h-4 w-4 text-gold shrink-0" />
          <span className="hidden xs:inline text-xs">Jump To</span>
        </button>

        {/* Back to Top Floating Button */}
        {showBackToTop && (
          <button
            type="button"
            onClick={() => scrollToTop()}
            aria-label="Scroll back to top"
            title="Back to Top"
            className="p-2.5 sm:p-3 rounded-full bg-chocolate-900/86 hover:bg-chocolate-800 backdrop-blur-xl text-ivory border border-gold/50 shadow-[inset_0_1px_0_rgba(223,199,143,0.32),0_10px_28px_rgba(18,10,7,0.35)] transition-all duration-200 cursor-pointer animate-in fade-in zoom-in-75 focus:outline-hidden focus:ring-2 focus:ring-gold"
          >
            <ArrowUp className="h-4 w-4 text-gold" />
          </button>
        )}
      </div>
    </div>
  );
};

export default QuickNavWidget;

