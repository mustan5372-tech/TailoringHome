/**
 * Scroll and Navigation Utilities
 * Tailoring Home & Fabric Home
 *
 * Implements:
 * 1. Accessible smooth scrolling respecting prefers-reduced-motion.
 * 2. Header-offset compensation for sticky navigation (80px - 96px).
 * 3. Direct footer jumping and back-to-top helpers.
 */

/**
 * Checks if the user has requested reduced motion in their OS / browser preferences.
 * @returns {boolean}
 */
export const prefersReducedMotion = () => {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

/**
 * Smoothly scrolls the window to the top (y: 0).
 */
export const scrollToTop = (options = {}) => {
  if (typeof window === 'undefined') return;
  const isReduced = prefersReducedMotion();
  window.scrollTo({
    top: 0,
    left: 0,
    behavior: isReduced ? 'auto' : options.behavior || 'smooth',
  });
};

/**
 * Smoothly scrolls the window to target element with header offset.
 *
 * @param {string} targetIdOrSelector - Target element ID or CSS selector
 * @param {number} [offset=90] - Sticky header offset in pixels
 * @returns {boolean} true if element was found and scrolled to
 */
export const scrollToTarget = (targetIdOrSelector, offset = 90) => {
  if (typeof window === 'undefined' || !targetIdOrSelector) return false;

  let element = null;
  if (targetIdOrSelector.startsWith('#')) {
    element = document.querySelector(targetIdOrSelector);
  } else {
    element = document.getElementById(targetIdOrSelector) || document.querySelector(targetIdOrSelector);
  }

  if (!element) return false;

  const isReduced = prefersReducedMotion();
  const elementPosition = element.getBoundingClientRect().top;
  const offsetPosition = elementPosition + window.pageYOffset - offset;

  window.scrollTo({
    top: Math.max(0, offsetPosition),
    behavior: isReduced ? 'auto' : 'smooth',
  });

  return true;
};

/**
 * Directly scrolls to the website footer.
 */
export const scrollToFooter = () => {
  const scrolled = scrollToTarget('footer', 0) || scrollToTarget('site-footer', 0);
  if (!scrolled) {
    // Fallback: scroll to bottom of document
    const isReduced = prefersReducedMotion();
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: isReduced ? 'auto' : 'smooth',
    });
  }
};

