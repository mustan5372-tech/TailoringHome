import React, { useState, useEffect } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Menu, X, Scissors, Layers, Shield, PhoneCall, ArrowDown, Bookmark, Search } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { NAV_LINKS, ROUTES } from '../../constants/navigation';
import { scrollToFooter } from '../../utils/scrollUtils';
import { useShortlist } from '../../context/useShortlist';

export const Navbar = ({ onOpenSearch }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const { shortlistCount, openDrawer } = useShortlist();

  const closeMenu = () => setMobileMenuOpen(false);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 12);
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (y / docHeight) * 100)) : 0;
      setScrollProgress(pct);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ease-out border-b spatial-glass-nav ${
        isScrolled
          ? 'nav-glass-scrolled border-gold/45 shadow-[0_18px_40px_-10px_rgba(46,28,20,0.18)]'
          : 'nav-glass-top border-cream-border/80 shadow-[0_6px_18px_-8px_rgba(46,28,20,0.06)]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 relative">
        <div className="flex items-center justify-between gap-2 h-16 sm:h-[4.5rem]">
          {/* Logo */}
          <div className="min-w-0 flex-1 lg:flex-none lg:shrink-0">
            <BrandLogo onClick={closeMenu} className="w-full lg:w-auto" />
          </div>

          {/* Desktop Navigation Links (Floating Frosted Ivory Deck, Single-Line Guaranteed) */}
          <nav className="hidden lg:flex items-center space-x-0.5 xl:space-x-1 bg-cream/90 px-1.5 py-1 rounded-xl border border-gold/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_6px_16px_-6px_rgba(46,28,20,0.08)] shrink-0">
            {NAV_LINKS.map((link) => {
              const isTailoring = link.path === ROUTES.TAILORING;
              const isFabric = link.path === ROUTES.FABRIC;

              return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  end={link.path === ROUTES.HOME}
                  className={({ isActive }) =>
                    `nav-link-boutique relative whitespace-nowrap px-2.5 xl:px-3 py-1.5 text-[13px] font-medium transition-all duration-250 ease-out tracking-wide rounded-lg flex items-center gap-1 ${
                      isActive
                        ? 'text-maroon-800 font-semibold bg-ivory border border-gold/40 shadow-[0_4px_10px_-4px_rgba(46,28,20,0.12)] is-active'
                        : 'text-chocolate-800 hover:text-maroon-700 hover:bg-ivory/80'
                    }`
                  }
                >
                  {isTailoring && <Scissors className="hidden xl:inline-block h-3.5 w-3.5 text-maroon-700 shrink-0" />}
                  {isFabric && <Layers className="hidden xl:inline-block h-3.5 w-3.5 text-chocolate-600 shrink-0" />}
                  <span>{link.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right Action Buttons (Compact & Pinned inside viewport; Admin Portal always accessible) */}
          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            {/* Global Search Trigger */}
            {onOpenSearch && (
              <button
                type="button"
                onClick={onOpenSearch}
                aria-label="Open catalogue search"
                title="Search Catalogues (Ctrl+K)"
                className="inline-flex items-center gap-1.5 p-2 2xl:px-3 text-xs text-chocolate-800 hover:text-forest-900 bg-cream hover:bg-cream-soft rounded-lg transition-all border border-cream-border hover:border-gold/60 shadow-2xs font-medium cursor-pointer shrink-0"
              >
                <Search className="h-4 w-4 text-forest-800 shrink-0" />
                <span className="hidden 2xl:inline">Search</span>
              </button>
            )}

            {/* Atelier Shortlist Tray Button */}
            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open Atelier Shortlist"
              title="Atelier Inquiry Shortlist"
              className="relative inline-flex items-center gap-1.5 p-2 2xl:px-3 text-xs text-chocolate-800 hover:text-maroon-800 bg-cream hover:bg-cream-soft rounded-lg transition-all border border-cream-border hover:border-gold/60 shadow-2xs font-medium cursor-pointer shrink-0"
            >
              <Bookmark
                className={`h-4 w-4 shrink-0 ${
                  shortlistCount > 0 ? 'text-maroon-700 fill-maroon-700/15' : 'text-gold-dark'
                }`}
              />
              <span className="hidden 2xl:inline">Shortlist</span>
              {shortlistCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[1.15rem] h-[1.15rem] px-1 rounded-md bg-maroon-800 text-ivory text-[10px] font-bold font-sans tabular-nums">
                  {shortlistCount}
                </span>
              )}
            </button>

            {/* Quick Consultation Button */}
            <Link
              to="/contact#enquiry-form"
              className="whitespace-nowrap inline-flex items-center gap-1.5 px-3 xl:px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-ivory bg-maroon-800 hover:bg-maroon-700 rounded-lg border border-maroon-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_14px_-4px_rgba(94,31,39,0.35)] transition-all shrink-0"
            >
              <PhoneCall className="h-3.5 w-3.5 text-gold-light shrink-0" />
              <span>Book Consultation</span>
            </Link>

            {/* Direct Footer Access Action */}
            <button
              type="button"
              onClick={scrollToFooter}
              aria-label="Jump to Footer"
              title="Jump directly to website footer"
              className="hidden md:inline-flex items-center gap-1 p-2 2xl:px-3 text-xs text-chocolate-700 hover:text-maroon-800 bg-cream hover:bg-cream-soft rounded-lg transition-all border border-cream-border hover:border-gold/60 shadow-2xs font-medium cursor-pointer shrink-0"
            >
              <ArrowDown className="h-4 w-4 text-gold shrink-0" />
              <span className="hidden 2xl:inline">Footer</span>
            </button>

            {/* Admin Portal Link */}
            <Link
              to={ROUTES.ADMIN.DASHBOARD}
              aria-label="Admin Portal"
              title="Admin Portal"
              className="inline-flex items-center justify-center p-2 text-forest-800 hover:text-maroon-800 bg-ivory hover:bg-maroon-50 border border-gold/50 hover:border-maroon-400 rounded-lg transition-all shadow-2xs shrink-0"
            >
              <Shield className="h-4 w-4" />
            </Link>
          </div>

          {/* Mobile Action Cluster (Always pinned inside right edge) */}
          <div className="flex items-center gap-1.5 shrink-0 lg:hidden">
            {onOpenSearch && (
              <button
                type="button"
                onClick={onOpenSearch}
                aria-label="Open catalogue search"
                title="Search Catalogues"
                className="sm:hidden p-2 rounded-lg bg-cream border border-cream-border text-chocolate-700 hover:text-forest-900 cursor-pointer shadow-2xs"
              >
                <Search className="h-4 w-4 text-forest-800" />
              </button>
            )}

            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open Atelier Shortlist"
              title="Atelier Inquiry Shortlist"
              className="relative sm:hidden p-2 rounded-lg bg-cream border border-cream-border text-chocolate-700 hover:text-maroon-800 cursor-pointer shadow-2xs"
            >
              <Bookmark
                className={`h-4 w-4 ${
                  shortlistCount > 0 ? 'text-maroon-700 fill-maroon-700/15' : 'text-chocolate-700'
                }`}
              />
              {shortlistCount > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[1.05rem] h-4 px-1 rounded-md bg-maroon-800 text-ivory text-[9px] font-bold font-sans tabular-nums">
                  {shortlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 sm:p-2.5 rounded-lg bg-cream border border-cream-border text-chocolate-800 hover:bg-cream-soft focus:outline-hidden cursor-pointer shadow-2xs"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Hairline Gold Scroll Progress Indicator */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-0 right-0 h-[2px] bg-transparent pointer-events-none overflow-hidden"
      >
        <div
          className="h-full bg-gradient-to-r from-gold-dark via-gold to-gold-light transition-[width] duration-150 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Mobile Drawer Navigation (Solid Elevated Ivory Plane) */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-cream-border bg-ivory shadow-[0_24px_48px_-12px_rgba(46,28,20,0.22)] px-4 pt-3.5 pb-6 space-y-1.5 max-h-[calc(100vh-5.5rem)] overflow-y-auto animate-drawer-in">
          {/* Quick Dual-Shop Highlight Cards */}
          <div className="grid grid-cols-2 gap-2 pb-3 mb-2 border-b border-cream-border">
            <Link
              to={ROUTES.TAILORING}
              onClick={closeMenu}
              className="flex items-center justify-center gap-2 p-2.5 rounded-lg bg-maroon-50 border border-maroon-200 text-maroon-800 text-xs font-semibold shadow-2xs"
            >
              <Scissors className="h-4 w-4" />
              <span>Tailoring Home</span>
            </Link>
            <Link
              to={ROUTES.FABRIC}
              onClick={closeMenu}
              className="flex items-center justify-center gap-2 p-2.5 rounded-lg bg-chocolate-50 border border-chocolate-200 text-chocolate-800 text-xs font-semibold shadow-2xs"
            >
              <Layers className="h-4 w-4" />
              <span>Fabric Home</span>
            </Link>
          </div>

          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.path === ROUTES.HOME}
              onClick={closeMenu}
              className={({ isActive }) =>
                `block px-4 py-2.5 text-base font-medium rounded-lg transition-all ${
                  isActive
                    ? 'bg-maroon-50 text-maroon-800 font-semibold border border-maroon-200 shadow-2xs'
                    : 'text-chocolate-800 hover:bg-cream-soft'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}

          <div className="pt-3 pb-1 border-t border-cream-border space-y-2">
            <button
              type="button"
              onClick={() => {
                closeMenu();
                scrollToFooter();
              }}
              className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-chocolate-700 hover:text-maroon-800 rounded-lg bg-cream hover:bg-cream-soft border border-cream-border"
            >
              <span className="flex items-center gap-2">
                <ArrowDown className="h-4 w-4 text-gold" />
                <span>Jump to Footer & Contact Details</span>
              </span>
              <span className="text-[10px] text-chocolate-500 uppercase font-sans tracking-wide">Direct Access</span>
            </button>

            <Link
              to={ROUTES.ADMIN.DASHBOARD}
              onClick={closeMenu}
              className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-chocolate-700 hover:text-chocolate-900 rounded-lg bg-cream hover:bg-cream-soft border border-cream-border"
            >
              <span className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-chocolate-500" />
                <span>Admin Portal</span>
              </span>
              <span className="text-[10px] text-chocolate-500 uppercase font-sans tracking-wide">Staff Login</span>
            </Link>

            <Link
              to="/contact#enquiry-form"
              onClick={closeMenu}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-ivory bg-maroon-800 hover:bg-maroon-700 rounded-lg shadow-xs uppercase tracking-wider"
            >
              <PhoneCall className="h-4 w-4 text-gold-light" />
              <span>Book a Consultation</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
