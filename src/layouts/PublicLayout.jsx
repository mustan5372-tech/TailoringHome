import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from '../components/layout/Header';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import { QuickNavWidget } from '../components/common/QuickNavWidget';
import { ShortlistDrawer } from '../components/common/ShortlistDrawer';
import { SilkPageLoader } from '../components/common/SilkPageLoader';
import { SearchModalOverlay } from '../components/common/SearchModalOverlay';

export const PublicLayout = () => {
  const { pathname } = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  return (
    <div className="relative min-h-screen flex flex-col bg-ivory text-chocolate overflow-x-clip">
      <SilkPageLoader />
      {/* Architectural Spatial Depth Grid Canvas (current brand palette only) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none bg-ivory"
      >
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(197, 160, 89, 0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(197, 160, 89, 0.055) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(ellipse at center, black 35%, transparent 90%)',
            WebkitMaskImage: 'radial-gradient(ellipse at center, black 35%, transparent 90%)',
          }}
        />
      </div>

      {/* Boutique Top Announcement Bar */}
      <Header />

      {/* Main Navigation Bar */}
      <Navbar onOpenSearch={() => setSearchOpen(true)} />

      {/* Page Content with Smooth Liquid Crossfade */}
      <main className="flex-1">
        <div key={pathname} className="animate-page-enter">
          <Outlet />
        </div>
      </main>

      {/* Boutique Footer */}
      <Footer />

      {/* Floating Quick Navigation & Back-to-Top Widget */}
      <QuickNavWidget />

      {/* Atelier Inquiry Shortlist Slide-over */}
      <ShortlistDrawer />

      {/* Global Boutique Search Overlay */}
      <SearchModalOverlay
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
      />
    </div>
  );
};

export default PublicLayout;

