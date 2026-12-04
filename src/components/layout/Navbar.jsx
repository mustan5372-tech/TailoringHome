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
    <header className="sticky top-0 z-40 px-2 sm:px-5 pt-2.5 pb-1.5 pointer-events-none">
      <div className="max-w-7xl mx-auto pointer-events-auto relative">
        <div
          className={`liquid-glass rounded-full px-3 sm:px-6 transition-all duration-300 ease-out relative overflow-hidden ${
            isScrolled
              ? 'shadow-boutique-lg border-gold/40'
              : 'shadow-boutique-md border-white/75'
          }`}
        >
          <div className="flex items-center justify-between gap-2 h-15 sm:h-[4.25rem]">
            {/* Logo */}
            <div className="min-w-0 flex-1 lg:flex-none lg:shrink-0">
              <BrandLogo onClick={closeMenu} className="w-full lg:w-auto" />
            </div>

            {/* Desktop Navigation Links */}
            <nav className="hidden lg:flex items-center space-x-1 xl:space-x-1.5 bg-white/32 backdrop-blur-xl px-1.5 py-1 rounded-full border border-white/75 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.9),0_4px_14px_-6px_rgba(46,28,20,0.1)]">
              {NAV_LINKS.map((link) => {
                const isTailoring = link.path === ROUTES.TAILORING;
                const isFabric = link.path === ROUTES.FABRIC;

                return (
                  <NavLink
                    key={link.path}
                    to={link.path}
                    end={link.path === ROUTES.HOME}
                    className={({ isActive }) =>
                      `nav-link-boutique relative px-3.5 py-1.5 text-sm font-medium transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[1px] tracking-wide rounded-full flex items-center gap-1.5 ${
                        isActive
                          ? 'text-maroon-800 font-semibold bg-ivory/92 border border-white/85 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.95),0_4px_12px_-4px_rgba(46,28,20,0.1)] is-active'
                          : 'text-chocolate-800 hover:text-maroon-700 hover:bg-ivory/75'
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
                className="relative inline-flex items-center gap-1.5 px-3.5 py-2 text-xs text-chocolate-800 hover:text-maroon-800 bg-ivory/65 hover:bg-ivory/90 rounded-full transition-all border border-white/75 hover:border-gold/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-md font-medium cursor-pointer"
              >
                <Bookmark
                  className={`h-3.5 w-3.5 ${
                    shortlistCount > 0 ? 'text-maroon-700 fill-maroon-700/15' : 'text-gold-dark'
                  }`}
                />
                <span className="hidden xl:inline">Shortlist</span>
                {shortlistCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-maroon-800 text-ivory text-[10px] font-bold font-sans tabular-nums">
                    {shortlistCount}
                  </span>
                )}
              </button>

              {/* Quick Consultation Button */}
              <Link
                to="/contact#enquiry-form"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-ivory bg-maroon-800/92 hover:bg-maroon-700 backdrop-blur-md rounded-full border border-maroon-700/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_-4px_rgba(94,31,39,0.4)] transition-all"
              >
                <PhoneCall className="h-3.5 w-3.5 text-gold-light" />
                <span>Book Consultation</span>
              </Link>

              {/* Direct Footer Access Action */}
              <button
                type="button"
                onClick={scrollToFooter}
                title="Jump directly to website footer"
                className="hidden md:inline-flex items-center gap-1 px-3 py-2 text-xs text-chocolate-700 hover:text-maroon-800 bg-ivory/65 hover:bg-ivory/90 rounded-full transition-all border border-white/75 hover:border-gold/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-md font-medium cursor-pointer"
              >
                <ArrowDown className="h-3.5 w-3.5 text-gold" />
                <span>Footer</span>
              </button>

              {/* Admin Portal Link */}
              <Link
                to={ROUTES.ADMIN.DASHBOARD}
                title="Admin Portal (Future Phase)"
                className="p-2 text-chocolate-500 hover:text-chocolate-900 bg-ivory/55 hover:bg-ivory/90 border border-white/65 rounded-full transition-all backdrop-blur-md"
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
                className="relative sm:hidden p-2 rounded-full bg-ivory/75 border border-white/80 text-chocolate-700 hover:text-maroon-800 cursor-pointer backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
              >
                <Bookmark
                  className={`h-4 w-4 ${
                    shortlistCount > 0 ? 'text-maroon-700 fill-maroon-700/15' : 'text-chocolate-700'
                  }`}
                />
                {shortlistCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[1rem] h-4 px-1 rounded-full bg-maroon-800 text-ivory text-[9px] font-bold font-sans tabular-nums">
                    {shortlistCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 sm:p-2.5 rounded-full bg-ivory/80 border border-white/80 text-chocolate-800 hover:bg-cream-soft focus:outline-hidden backdrop-blur-md cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Hairline Gold Scroll Progress Indicator */}
          <div
            aria-hidden="true"
            className="absolute bottom-0 inset-x-8 h-[2px] bg-transparent pointer-events-none overflow-hidden rounded-full"
          >
            <div
              className="h-full bg-gradient-to-r from-gold-dark via-gold to-gold-light transition-[width] duration-150 ease-out rounded-full"
              style={{ width: `${scrollProgress}%` }}
            />
          </div>
        </div>

        {/* Mobile Drawer Navigation with Liquid Glass Card */}
        {mobileMenuOpen && (
          <div className="lg:hidden mt-2 liquid-glass rounded-3xl shadow-2xl px-4 pt-3.5 pb-5 space-y-1.5 max-h-[calc(100vh-6rem)] overflow-y-auto animate-drawer-in">
            {/* Quick Dual-Shop Highlight Pills */}
            <div className="grid grid-cols-2 gap-2 pb-3 mb-2 border-b border-chocolate-200/40">
              <Link
                to={ROUTES.TAILORING}
                onClick={closeMenu}
                className="flex items-center justify-center gap-2 p-2.5 rounded-full bg-maroon-50/80 backdrop-blur-md border border-maroon-200/60 text-maroon-800 text-xs font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]"
              >
                <Scissors className="h-4 w-4" />
                <span>Tailoring Home</span>
              </Link>
              <Link
                to={ROUTES.FABRIC}
                onClick={closeMenu}
                className="flex items-center justify-center gap-2 p-2.5 rounded-full bg-chocolate-50/80 backdrop-blur-md border border-chocolate-200/60 text-chocolate-800 text-xs font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]"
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
                  `block px-4 py-2.5 text-base font-medium rounded-full transition-all ${
                    isActive
                      ? 'bg-maroon-800/10 text-maroon-800 font-semibold border border-maroon-200/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
                      : 'text-chocolate-800 hover:bg-ivory/75'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}

            <div className="pt-3 pb-1 border-t border-chocolate-200/40 space-y-2">
              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  scrollToFooter();
                }}
                className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-chocolate-700 hover:text-maroon-800 rounded-full bg-ivory/60 hover:bg-ivory/90 border border-white/75"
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
                className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-chocolate-700 hover:text-chocolate-900 rounded-full bg-ivory/60 hover:bg-ivory/90 border border-white/75"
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
                className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-ivory bg-maroon-800/92 hover:bg-maroon-700 rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] uppercase tracking-wider"
              >
                <PhoneCall className="h-4 w-4 text-gold-light" />
                <span>Book a Consultation</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
