/**
 * Gallery Content & Showcase Metadata
 * Decoupled UI copy & filter tabs for the Showcase Gallery page.
 * Published showcase photographs are loaded strictly from Firestore (`gallery_showcase`),
 * containing only genuine uploaded imagery without fake placeholders.
 */

import { BRAND_INFO } from '../constants/navigation.js';

export const galleryContent = {
  // Page Header & Overview
  header: {
    badge: 'Visual Archive & Craftsmanship',
    headline: 'Craftsmanship & Textile Showcase',
    subheadline:
      'Explore bespoke tailored creations from Tailoring Home alongside handpicked luxury fabrics and traditional community textiles from Fabric Home.',
    notice:
      'Showcasing original photographs curated directly from Tailoring Home and Fabric Home workshops.',
  },

  // Primary Filter Tabs
  filterTabs: [
    { id: 'all', label: 'All Collections' },
    { id: 'tailoring', label: 'Tailoring Home', entity: 'Tailoring Home' },
    { id: 'fabric', label: 'Fabric Home', entity: 'Fabric Home' },
  ],

  // Cleared: fake placeholder items removed; only original database uploads are rendered
  items: [],

  // Inquiries & Showroom Visit Notice
  consultationBanner: {
    title: 'Interested in Any Creation or Fabric Swatch?',
    desc: 'Speak directly with our boutique proprietors or visit Tailoring Home & Fabric Home in Saifee Nagar, Indore.',
    whatsappUrl: BRAND_INFO.tailoringShop.whatsappUrl,
  },
};

export default galleryContent;
