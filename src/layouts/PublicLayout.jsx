import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from '../components/layout/Header';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import { QuickNavWidget } from '../components/common/QuickNavWidget';
import { ShortlistDrawer } from '../components/common/ShortlistDrawer';
import { SilkPageLoader } from '../components/common/SilkPageLoader';

export const PublicLayout = () => {
  const { pathname } = useLocation();

  return (
    <div className="relative min-h-screen flex flex-col text-chocolate overflow-x-clip">
      <SilkPageLoader />
      {/* Fixed Refractive Ambient Canvas (using current brand palette only) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-ivory"
      >
        <div className="glass-orb-slow absolute -top-28 -left-24 h-[460px] w-[460px] rounded-full bg-gold/28 blur-[95px]" />
        <div className="glass-orb-reverse absolute top-[18%] -right-32 h-[520px] w-[520px] rounded-full bg-forest-600/22 blur-[110px]" />
        <div className="glass-orb-slow absolute top-[52%] -left-28 h-[460px] w-[460px] rounded-full bg-maroon-500/18 blur-[110px]" />
        <div className="glass-orb-reverse absolute -bottom-24 right-[10%] h-[440px] w-[440px] rounded-full bg-gold/26 blur-[100px]" />
      </div>

      {/* Boutique Top Announcement Bar */}
      <Header />

      {/* Main Navigation Bar */}
      <Navbar />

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
    </div>
  );
};

export default PublicLayout;

