import React from 'react';
import { Outlet } from 'react-router-dom';
import Header from '../components/layout/Header';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import { QuickNavWidget } from '../components/common/QuickNavWidget';
import { ShortlistDrawer } from '../components/common/ShortlistDrawer';

export const PublicLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-ivory text-chocolate">
      {/* Boutique Top Announcement Bar */}
      <Header />

      {/* Main Navigation Bar */}
      <Navbar />

      {/* Page Content */}
      <main className="flex-1">
        <Outlet />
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

