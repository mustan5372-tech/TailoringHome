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
      className={`sticky top-0 z-40 transition-all duration-300 ease-out border-b ${
        isScrolled
          ? 'bg-ivory/98 shadow-boutique-md border-cream-border/90'
          : 'bg-ivory/95 border-cream-border'
      } backdrop-blur-md`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <div className="shrink-0">
            <BrandLogo onClick={closeMenu} />
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-1 xl:space-x-2">
            {NAV_LINKS.map((link) => {
              const isTailoring = link.path === ROUTES.TAILORING;
              const isFabric = link.path === ROUTES.FABRIC;

              return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  end={link.path === ROUTES.HOME}
                  className={({ isActive }) =>
                    `nav-link-boutique relative px-3.5 py-2 text-sm font-medium transition-all duration-200 tracking-wide rounded-sm flex items-center gap-1.5 ${
                      isActive
                        ? 'text-maroon-800 font-semibold bg-maroon-50/70 is-active'
                        : 'text-chocolate-800 hover:text-maroon-700 hover:bg-cream-soft'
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
          <div className="hidden sm:flex items-center gap-2.5">
            {/* Atelier Shortlist Tray Button */}
            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open Atelier Shortlist"
              title="Atelier Inquiry Shortlist"
              className="relative inline-flex items-center gap-1.5 px-3 py-2 text-xs text-chocolate-800 hover:text-maroon-800 hover:bg-cream-soft rounded-sm transition-colors border border-cream-border font-medium cursor-pointer"
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${
                  shortlistCount > 0 ? 'text-maroon-700 fill-maroon-700/15' : 'text-gold-dark'
                }`}
              />
              <span className="hidden xl:inline">Shortlist</span>
              {shortlistCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-maroon-800 text-ivory text-[10px] font-bold font-sans">
                  {shortlistCount}
                </span>
              )}
            </button>

            {/* Quick Consultation Button */}
            <Link
              to="/contact#enquiry-form"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-ivory bg-maroon-800 hover:bg-maroon-700 rounded-sm shadow-xs transition-colors"
            >
              <PhoneCall className="h-3.5 w-3.5 text-gold-light" />
              <span>Book Consultation</span>
            </Link>

            {/* Direct Footer Access Action */}
            <button
              type="button"
              onClick={scrollToFooter}
              title="Jump directly to website footer"
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-2 text-xs text-chocolate-700 hover:text-maroon-800 hover:bg-cream-soft rounded-sm transition-colors border border-cream-border font-medium cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5 text-gold" />
              <span>Footer</span>
            </button>

            {/* Admin Portal Link */}
            <Link
              to={ROUTES.ADMIN.DASHBOARD}
              title="Admin Portal (Future Phase)"
              className="p-2 text-chocolate-400 hover:text-chocolate-800 hover:bg-cream-soft rounded-sm transition-colors"
            >
              <Shield className="h-4 w-4" />
            </Link>
          </div>

          {/* Mobile Hamburger Button */}
          <div className="flex items-center gap-1.5 lg:hidden">
            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open Atelier Shortlist"
              title="Atelier Inquiry Shortlist"
              className="relative sm:hidden p-2 text-chocolate-700 hover:text-maroon-800 cursor-pointer"
            >
              <Bookmark
                className={`h-4 w-4 ${
                  shortlistCount > 0 ? 'text-maroon-700 fill-maroon-700/15' : 'text-chocolate-600'
                }`}
              />
              {shortlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[1rem] h-4 px-1 rounded-full bg-maroon-800 text-ivory text-[9px] font-bold font-sans">
                  {shortlistCount}
                </span>
              )}
            </button>
            <Link
              to={ROUTES.ADMIN.DASHBOARD}
              className="p-2 text-chocolate-500 hover:text-chocolate-800"
              title="Admin Portal"
            >
              <Shield className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-sm text-chocolate-800 hover:bg-cream-soft focus:outline-hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Navigation with Safe Height & Scrolling */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-cream-border bg-ivory shadow-xl px-4 pt-3 pb-6 space-y-1.5 max-h-[calc(100vh-5.5rem)] overflow-y-auto animate-drawer-in">
          {/* Quick Dual-Shop Highlight Pills */}
          <div className="grid grid-cols-2 gap-2 pb-3 mb-2 border-b border-cream-border">
            <Link
              to={ROUTES.TAILORING}
              onClick={closeMenu}
              className="flex items-center gap-2 p-2.5 rounded-sm bg-maroon-50 border border-maroon-200/60 text-maroon-800 text-xs font-semibold"
            >
              <Scissors className="h-4 w-4" />
              <span>Tailoring Home</span>
            </Link>
            <Link
              to={ROUTES.FABRIC}
              onClick={closeMenu}
              className="flex items-center gap-2 p-2.5 rounded-sm bg-chocolate-50 border border-chocolate-200/60 text-chocolate-800 text-xs font-semibold"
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
                `block px-3 py-2.5 text-base font-medium rounded-sm transition-colors ${
                  isActive
                    ? 'bg-maroon-50 text-maroon-800 font-semibold border-l-4 border-maroon-800'
                    : 'text-chocolate-800 hover:bg-cream-soft'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}

          <div className="pt-3 pb-1 border-t border-cream-border">
            <button
              type="button"
              onClick={() => {
                closeMenu();
                scrollToFooter();
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-chocolate-700 hover:text-maroon-800 rounded-sm hover:bg-cream-soft mb-2"
            >
              <span className="flex items-center gap-2">
                <ArrowDown className="h-4 w-4 text-gold" />
                <span>Jump to Footer & Contact Details</span>
              </span>
              <span className="text-[10px] text-chocolate-500 uppercase font-sans tracking-wide">Direct Access</span>
            </button>

            <Link
              to="/contact#enquiry-form"
              onClick={closeMenu}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-ivory bg-maroon-800 hover:bg-maroon-700 rounded-sm shadow-xs uppercase tracking-wider"
            >
              <PhoneCall className="h-4 w-4 text-gold-light" />
              <span>Book a Consultation</span>
            </Link>
          </div>
        </div>
      )}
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
    </header>
  );
};

export default Navbar;
