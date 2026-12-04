/**
 * Navigation and Brand Constants
 * Official verified business contact details for Tailoring Home & Fabric Home.
 */

export const SHARED_SHOP_ADDRESS =
  'Shop No 07, Khatiwala Tank Main Rd, Saifee Nagar, Indore, Madhya Pradesh 452014, India.';

export const SHARED_MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  SHARED_SHOP_ADDRESS
)}`;

/**
 * Builds a clean WhatsApp API click-to-chat URL (`https://wa.me/<digits>`).
 */
export const buildWhatsAppUrl = (phone, message = '') => {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (!digits) return null;
  return message
    ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${digits}`;
};

export const ROUTES = {
  HOME: '/',
  TAILORING: '/tailoring',
  FABRIC: '/fabric',
  GALLERY: '/gallery',
  ABOUT: '/about',
  CONTACT: '/contact',
  ADMIN: {
    LOGIN: '/admin/login',
    DASHBOARD: '/admin',
    TAILORING: '/admin/tailoring',
    FABRIC: '/admin/fabric',
    GALLERY: '/admin/gallery',
    IMAGE_STUDIO: '/admin/image-studio',
    ADMIN_MANAGEMENT: '/admin/admins',
    SETTINGS: '/admin/settings',
    CLEANUP: '/admin/cleanup',
  },
};

export const NAV_LINKS = [
  { label: 'Home', path: ROUTES.HOME },
  { label: 'Tailoring Home', path: ROUTES.TAILORING, badge: 'Stitching Services' },
  { label: 'Fabric Home', path: ROUTES.FABRIC, badge: 'Textile Varieties' },
  { label: 'Gallery', path: ROUTES.GALLERY },
  { label: 'About Us', path: ROUTES.ABOUT },
  { label: 'Contact', path: ROUTES.CONTACT },
];

export const BRAND_INFO = {
  name: 'Tailoring Home & Fabric Home',
  tagline: 'Bespoke Tailoring & Handpicked Luxury Textiles',
  sharedAddress: SHARED_SHOP_ADDRESS,
  mapsUrl: SHARED_MAPS_URL,
  tailoringShop: {
    name: 'Tailoring Home',
    owner: 'Mohammed Taalwala',
    specialty: 'Custom bespoke stitching, suits, traditional wear & alterations',
    phone: '+918878645253',
    phoneDisplay: '+91 8878645253',
    whatsapp: '+918878645253',
    whatsappUrl: buildWhatsAppUrl(
      '+918878645253',
      'Hello Mohammed Taalwala, I would like to inquire about Tailoring Home services.'
    ),
    location: SHARED_SHOP_ADDRESS,
  },
  fabricShop: {
    name: 'Fabric Home',
    owner: 'Maryam Taalwala',
    specialty: 'Pure silks, fine linens, cottons, brocades & designer textiles',
    phone: '+919753978052',
    phoneDisplay: '+91 9753978052',
    whatsapp: '+919753978052',
    whatsappUrl: buildWhatsAppUrl(
      '+919753978052',
      'Hello Maryam Taalwala, I would like to inquire about Fabric Home textiles.'
    ),
    location: SHARED_SHOP_ADDRESS,
  },
  workingHours: '',
  fullHours: '',
};
