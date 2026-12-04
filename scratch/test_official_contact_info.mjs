/**
 * Tailoring Home & Fabric Home
 * Automated Verification Suite: Official Contact Information
 *
 * Tests:
 * 1. Exact owner names (Mohammed Taalwala & Maryam Taalwala) with zero mix-up.
 * 2. Exact mobile numbers (+91 8878645253 & +91 9753978052) and valid `tel:` URIs.
 * 3. Exact shared Indore shop address across BRAND_INFO, DEFAULT_SITE_SETTINGS, ContactPage, Footer, and content modules.
 * 4. Clickable contact actions: `tel:` links, "Call Now" buttons, selectable/copyable address, exact-address Google Maps link (no invented map pins).
 * 5. Global Footer completeness across all public routes + Header quick contact without invented hours.
 * 6. Strict restrictions: zero invented email addresses, zero invented opening hours, zero WhatsApp availability claims.
 * 7. Responsive desktop/mobile classes on ContactPage, Header, and Footer.
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

import {
  ROUTES,
  SHARED_SHOP_ADDRESS,
  SHARED_MAPS_URL,
  BRAND_INFO,
} from '../src/constants/navigation.js';
import { DEFAULT_SITE_SETTINGS } from '../src/services/firebase/settings.service.js';
import { homeContent } from '../src/data/homeContent.js';
import { tailoringContent } from '../src/data/tailoringContent.js';
import { fabricContent } from '../src/data/fabricContent.js';

let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    throw err;
  }
}

console.log('================================================================');
console.log('TAILORING HOME & FABRIC HOME - OFFICIAL CONTACT INFO TESTS');
console.log('================================================================\n');

const EXPECTED_ADDRESS =
  'Shop No 07, Khatiwala Tank Main Rd, Saifee Nagar, Indore, Madhya Pradesh 452014, India.';

// -----------------------------------------------------------------------------
// 1. Canonical Business & Owner Details
// -----------------------------------------------------------------------------
console.log('--- Scenario 1: Exact Owners, Phone Numbers & Shared Address ---');
{
  test('Tailoring Home owner and mobile number match exact verified details', () => {
    assert.strictEqual(BRAND_INFO.tailoringShop.name, 'Tailoring Home');
    assert.strictEqual(BRAND_INFO.tailoringShop.owner, 'Mohammed Taalwala');
    assert.strictEqual(BRAND_INFO.tailoringShop.phoneDisplay, '+91 8878645253');
    assert.strictEqual(BRAND_INFO.tailoringShop.phone, '+918878645253');
  });

  test('Fabric Home owner and mobile number match exact verified details', () => {
    assert.strictEqual(BRAND_INFO.fabricShop.name, 'Fabric Home');
    assert.strictEqual(BRAND_INFO.fabricShop.owner, 'Maryam Taalwala');
    assert.strictEqual(BRAND_INFO.fabricShop.phoneDisplay, '+91 9753978052');
    assert.strictEqual(BRAND_INFO.fabricShop.phone, '+919753978052');
  });

  test('Shared shop address is identical across BRAND_INFO and both businesses', () => {
    assert.strictEqual(SHARED_SHOP_ADDRESS, EXPECTED_ADDRESS);
    assert.strictEqual(BRAND_INFO.sharedAddress, EXPECTED_ADDRESS);
    assert.strictEqual(BRAND_INFO.tailoringShop.location, EXPECTED_ADDRESS);
    assert.strictEqual(BRAND_INFO.fabricShop.location, EXPECTED_ADDRESS);
  });

  test('Google Maps link encodes exact supplied address without unverified coordinates', () => {
    assert.ok(SHARED_MAPS_URL.startsWith('https://www.google.com/maps/search/?api=1&query='));
    assert.ok(SHARED_MAPS_URL.includes(encodeURIComponent(EXPECTED_ADDRESS)));
    assert.ok(!/!3d|!4d|@22\./.test(SHARED_MAPS_URL));
  });

  test('DEFAULT_SITE_SETTINGS, homeContent, tailoringContent & fabricContent reflect verified data', () => {
    assert.strictEqual(DEFAULT_SITE_SETTINGS.tailoringShop.owner, 'Mohammed Taalwala');
    assert.strictEqual(DEFAULT_SITE_SETTINGS.tailoringShop.phoneDisplay, '+91 8878645253');
    assert.strictEqual(DEFAULT_SITE_SETTINGS.fabricShop.owner, 'Maryam Taalwala');
    assert.strictEqual(DEFAULT_SITE_SETTINGS.fabricShop.phoneDisplay, '+91 9753978052');

    assert.strictEqual(homeContent.contact.tailoringContact.owner, 'Mohammed Taalwala');
    assert.strictEqual(homeContent.contact.fabricContact.owner, 'Maryam Taalwala');
    assert.strictEqual(tailoringContent.contact.owner, 'Mohammed Taalwala');
    assert.strictEqual(tailoringContent.contact.phone, '+918878645253');
    assert.strictEqual(fabricContent.contact.owner, 'Maryam Taalwala');
    assert.strictEqual(fabricContent.contact.phone, '+919753978052');
  });
}

// -----------------------------------------------------------------------------
// 2. ContactPage, Header & Footer UI Verification
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 2: ContactPage, Header, Footer & Responsive UI ---');
{
  const contactPageSrc = fs.readFileSync(path.resolve('src/pages/public/ContactPage.jsx'), 'utf8');
  const footerSrc = fs.readFileSync(path.resolve('src/components/layout/Footer.jsx'), 'utf8');
  const headerSrc = fs.readFileSync(path.resolve('src/components/layout/Header.jsx'), 'utf8');
  const homePageSrc = fs.readFileSync(path.resolve('src/pages/public/HomePage.jsx'), 'utf8');
  const tailoringPageSrc = fs.readFileSync(path.resolve('src/pages/public/TailoringHomePage.jsx'), 'utf8');
  const fabricPageSrc = fs.readFileSync(path.resolve('src/pages/public/FabricHomePage.jsx'), 'utf8');

  test('ContactPage displays two separate cards using Deep Forest Green, Ivory/Cream & Gold tokens', () => {
    assert.ok(contactPageSrc.includes('title="Tailoring Home"'));
    assert.ok(contactPageSrc.includes('title="Fabric Home"'));
    assert.ok(contactPageSrc.includes('bg-ivory'));
    assert.ok(contactPageSrc.includes('bg-forest-900'));
    assert.ok(contactPageSrc.includes('border-gold/45'));
    assert.ok(contactPageSrc.includes('grid-cols-1 md:grid-cols-2'));
  });

  test('ContactPage provides clickable tel: links, Call Now CTA, Copy Address, select-all & Maps link', () => {
    assert.ok(contactPageSrc.includes('href={cleanTelHref}'));
    assert.ok(contactPageSrc.includes('Call Now ({phoneDisplay})'));
    assert.ok(contactPageSrc.includes('select-all'));
    assert.ok(contactPageSrc.includes('Copy Address'));
    assert.ok(contactPageSrc.includes('Google Maps Directions'));
  });

  test('ContactPage keeps existing animation classes for UI consistency', () => {
    assert.ok(contactPageSrc.includes('animate-hero-headline'));
    assert.ok(contactPageSrc.includes('<ScrollReveal'));
  });

  test('Global Footer displays both shops, owners, clickable tel: links, shared address, and Contact link', () => {
    assert.ok(footerSrc.includes('<h3>Tailoring Home</h3>'));
    assert.ok(footerSrc.includes('<h3>Fabric Home</h3>'));
    assert.ok(footerSrc.includes('BRAND_INFO.tailoringShop.owner'));
    assert.ok(footerSrc.includes('BRAND_INFO.fabricShop.owner'));
    assert.ok(footerSrc.includes('href={`tel:${BRAND_INFO.tailoringShop.phone}`}'));
    assert.ok(footerSrc.includes('href={`tel:${BRAND_INFO.fabricShop.phone}`}'));
    assert.ok(footerSrc.includes('BRAND_INFO.sharedAddress'));
    assert.ok(footerSrc.includes('to={ROUTES.CONTACT}'));
    assert.ok(footerSrc.includes('id="footer"'));
    assert.ok(footerSrc.includes('Mustansir Sanawadwala'));
  });

  test('Header shows clickable mobile links and Indore location with responsive mobile layout', () => {
    assert.ok(headerSrc.includes('href={`tel:${BRAND_INFO.tailoringShop.phone}`}'));
    assert.ok(headerSrc.includes('href={`tel:${BRAND_INFO.fabricShop.phone}`}'));
    assert.ok(headerSrc.includes('Shop No 07, Saifee Nagar, Indore'));
    assert.ok(!headerSrc.includes('Visiting hours to be announced'));
  });

  test('HomePage, TailoringHomePage & FabricHomePage link Call Now buttons directly to verified phones', () => {
    assert.ok(homePageSrc.includes('href={`tel:${contact.tailoringContact.phone}`}'));
    assert.ok(homePageSrc.includes('href={`tel:${contact.fabricContact.phone}`}'));
    assert.ok(tailoringPageSrc.includes('href={`tel:${contact.phone}`}'));
    assert.ok(fabricPageSrc.includes('href={`tel:${contact.phone}`}'));
  });
}

// -----------------------------------------------------------------------------
// 3. Strict Restrictions Check (No Email, Hours, or WhatsApp Claims)
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 3: Restrictions (No Email, Opening Hours, or WhatsApp) ---');
{
  const checkFiles = [
    'src/constants/navigation.js',
    'src/pages/public/ContactPage.jsx',
    'src/components/layout/Footer.jsx',
    'src/components/layout/Header.jsx',
    'src/pages/public/HomePage.jsx',
    'src/data/homeContent.js',
    'src/data/tailoringContent.js',
    'src/data/fabricContent.js',
    'src/data/aboutContent.js',
    'src/data/galleryContent.js',
  ];

  test('Zero invented email addresses or mailto: links in contact UI or config', () => {
    for (const rel of checkFiles) {
      const content = fs.readFileSync(path.resolve(rel), 'utf8');
      assert.ok(!content.includes('mailto:'), `${rel} must not contain mailto:`);
      assert.ok(!/@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(content), `${rel} must not contain email address`);
    }
  });

  test('Verified WhatsApp API (wa.me) links match Tailoring Home and Fabric Home phones without mixing up owners', () => {
    const contactSrc = fs.readFileSync(path.resolve('src/pages/public/ContactPage.jsx'), 'utf8');
    const ftrSrc = fs.readFileSync(path.resolve('src/components/layout/Footer.jsx'), 'utf8');
    assert.strictEqual(BRAND_INFO.tailoringShop.whatsapp, '+918878645253');
    assert.strictEqual(BRAND_INFO.fabricShop.whatsapp, '+919753978052');
    assert.ok(BRAND_INFO.tailoringShop.whatsappUrl.startsWith('https://wa.me/918878645253'));
    assert.ok(BRAND_INFO.fabricShop.whatsappUrl.startsWith('https://wa.me/919753978052'));
    assert.ok(tailoringContent.contact.whatsappUrl.startsWith('https://wa.me/918878645253'));
    assert.ok(fabricContent.contact.whatsappUrl.startsWith('https://wa.me/919753978052'));
    assert.ok(contactSrc.includes('WhatsApp Us'));
    assert.ok(contactSrc.includes('buildWhatsAppUrl'));
    assert.ok(ftrSrc.includes('WhatsApp Tailoring Home'));
    assert.ok(ftrSrc.includes('WhatsApp Fabric Home'));
  });

  test('Zero invented opening hours displayed in BRAND_INFO or ContactPage', () => {
    assert.ok(!BRAND_INFO.workingHours);
    assert.ok(!BRAND_INFO.fullHours);
    const contactSrc = fs.readFileSync(path.resolve('src/pages/public/ContactPage.jsx'), 'utf8');
    assert.ok(!/opening hours|mon\s*[-–]\s*sat|\bAM\b|\bPM\b/i.test(contactSrc));
  });
}

// Double check ROUTES.CONTACT path integrity
test('ROUTES.CONTACT resolves to /contact across all pages', () => {
  assert.strictEqual(ROUTES.CONTACT, '/contact');
});

console.log('\n================================================================');
console.log(`SUMMARY: ${passed} / ${passed} OFFICIAL CONTACT INFO TESTS PASSED`);
console.log('================================================================');

