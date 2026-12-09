import React, { useState, useEffect } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Menu, X, Scissors, Layers, Shield, PhoneCall, ArrowDown, Bookmark } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { NAV_LINKS, ROUTES } from '../../constants/navigation';
import { scrollToFooter } from '../../utils/scrollUtils';
import { useShortlist } from '../../context/useShortlist';

export const Navbar = () => {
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
      className={`sticky top-0 z-40 transition-all duration-300 ease-out border-b bg-ivory ${
        isScrolled
          ? 'border-gold/40 shadow-[0_14px_32px_-10px_rgba(46,28,20,0.16)]'
          : 'border-cream-border shadow-[0_6px_18px_-8px_rgba(46,28,20,0.08)]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 relative">
        <div className="flex items-center justify-between gap-2 h-16 sm:h-[4.5rem]">
          {/* Logo */}
          <div className="min-w-0 flex-1 lg:flex-none lg:shrink-0">
            <BrandLogo onClick={closeMenu} className="w-full lg:w-auto" />
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-1 xl:space-x-1.5 bg-cream px-1.5 py-1 rounded-xl border border-cream-border shadow-[inset_0_1px_2px_rgba(46,28,20,0.04)]">
            {NAV_LINKS.map((link) => {
              const isTailoring = link.path === ROUTES.TAILORING;
              const isFabric = link.path === ROUTES.FABRIC;

              return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  end={link.path === ROUTES.HOME}
                  className={({ isActive }) =>
                    `nav-link-boutique relative px-3.5 py-1.5 text-sm font-medium transition-all duration-250 ease-out tracking-wide rounded-lg flex items-center gap-1.5 ${
                      isActive
                        ? 'text-maroon-800 font-semibold bg-ivory border border-gold/35 shadow-[0_4px_10px_-4px_rgba(46,28,20,0.12)] is-active'
                        : 'text-chocolate-800 hover:text-maroon-700 hover:bg-ivory/80'
                    }`
                  }
                >
                  {isTailoring && <Scissors className="h-3.5 w-3.5 text-maroon-700" />}
                  {isFabric && <Layers className="h-3.5 w-3.5 text-chocolate-600" />}
                  <span>{link.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right Action Buttons */}
          <div className="hidden sm:flex items-center gap-2">
            {/* Atelier Shortlist Tray Button */}
            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open Atelier Shortlist"
              title="Atelier Inquiry Shortlist"
              className="relative inline-flex items-center gap-1.5 px-3.5 py-2 text-xs text-chocolate-800 hover:text-maroon-800 bg-cream hover:bg-cream-soft rounded-lg transition-all border border-cream-border hover:border-gold/60 shadow-[0_4px_10px_-4px_rgba(46,28,20,0.1)] font-medium cursor-pointer"
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${
                  shortlistCount > 0 ? 'text-maroon-700 fill-maroon-700/15' : 'text-gold-dark'
                }`}
              />
              <span className="hidden xl:inline">Shortlist</span>
              {shortlistCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[1.2rem] h-[1.2rem] px-1 rounded-md bg-maroon-800 text-ivory text-[10px] font-bold font-sans tabular-nums">
                  {shortlistCount}
                </span>
              )}
            </button>

            {/* Quick Consultation Button */}
            <Link
              to="/contact#enquiry-form"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-ivory bg-maroon-800 hover:bg-maroon-700 rounded-lg border border-maroon-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_14px_-4px_rgba(94,31,39,0.35)] transition-all"
            >
              <PhoneCall className="h-3.5 w-3.5 text-gold-light" />
              <span>Book Consultation</span>
            </Link>

            {/* Direct Footer Access Action */}
            <button
              type="button"
              onClick={scrollToFooter}
              title="Jump directly to website footer"
              className="hidden md:inline-flex items-center gap-1 px-3 py-2 text-xs text-chocolate-700 hover:text-maroon-800 bg-cream hover:bg-cream-soft rounded-lg transition-all border border-cream-border hover:border-gold/60 shadow-[0_4px_10px_-4px_rgba(46,28,20,0.08)] font-medium cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5 text-gold" />
              <span>Footer</span>
            </button>

            {/* Admin Portal Link */}
            <Link
              to={ROUTES.ADMIN.DASHBOARD}
              title="Admin Portal (Future Phase)"
              className="p-2 text-chocolate-500 hover:text-chocolate-900 bg-cream hover:bg-cream-soft border border-cream-border hover:border-gold/50 rounded-lg transition-all shadow-2xs"
            >
              <Shield className="h-4 w-4" />
            </Link>
          </div>

          {/* Mobile Action Cluster (Always pinned inside right edge) */}
          <div className="flex items-center gap-1.5 shrink-0 lg:hidden">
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
