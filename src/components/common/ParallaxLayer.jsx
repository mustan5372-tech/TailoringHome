import React, { useEffect, useRef } from 'react';

/**
 * Shared singleton scroll scheduler using passive listener + single RAF batch.
 * Reads all visible element rects first, then writes GPU transforms in one pass
 * to guarantee zero layout thrashing and zero React re-renders while scrolling.
 */
const registeredLayers = new Map();
let rafId = null;
let listenerAttached = false;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

const isMobileViewport = () =>
  typeof window !== 'undefined' && window.innerWidth < 768;

const updateAllLayers = () => {
  rafId = null;
  if (typeof window === 'undefined') return;

  const reduced = prefersReducedMotion();
  const mobile = isMobileViewport();
  const viewportHeight = window.innerHeight || 800;
  const viewportCenter = viewportHeight / 2;

  // Phase 1: Batch DOM reads cleanly
  const measurements = [];
  registeredLayers.forEach((config, node) => {
    if (!config.inView || reduced || (mobile && config.disableOnMobile)) {
      measurements.push({ node, offset: 0, reset: true });
      return;
    }

    const rect = node.getBoundingClientRect();
    const elementCenter = rect.top + rect.height / 2;
    const distanceFromCenter = elementCenter - viewportCenter;
    const effectiveSpeed = mobile ? config.speed * 0.35 : config.speed;
    const effectiveMax = mobile ? Math.min(config.maxOffset, 12) : config.maxOffset;
    const rawOffset = distanceFromCenter * effectiveSpeed;
    const clampedOffset = Math.max(-effectiveMax, Math.min(effectiveMax, rawOffset));

    measurements.push({
      node,
      offset: Math.round(clampedOffset * 100) / 100,
      reset: false,
    });
  });

  // Phase 2: Batch GPU transform writes cleanly
  for (let i = 0; i < measurements.length; i += 1) {
    const { node, offset, reset } = measurements[i];
    node.style.transform = reset ? '' : `translate3d(0, ${offset}px, 0)`;
  }
};

const scheduleUpdate = () => {
  if (rafId !== null || typeof window === 'undefined') return;
  rafId = window.requestAnimationFrame(updateAllLayers);
};

const attachGlobalListeners = () => {
  if (listenerAttached || typeof window === 'undefined') return;
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });
  listenerAttached = true;
};

const detachGlobalListenersIfEmpty = () => {
  if (!listenerAttached || registeredLayers.size > 0 || typeof window === 'undefined') return;
  window.removeEventListener('scroll', scheduleUpdate);
  window.removeEventListener('resize', scheduleUpdate);
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  listenerAttached = false;
};

/**
 * ParallaxLayer
 *
 * Lightweight GPU-composited scroll depth container.
 * - Uses IntersectionObserver so only layers near the viewport compute offsets.
 * - Uses direct transform writes inside a shared RAF pass (zero state churn).
 * - Scales down smoothly on mobile viewports and resets to static under prefers-reduced-motion.
 */
export const ParallaxLayer = ({
  children,
  speed = 0.1,
  maxOffset = 36,
  disableOnMobile = false,
  className = '',
  as: Component = 'div',
  ...props
}) => {
  const layerRef = useRef(null);

  useEffect(() => {
    const node = layerRef.current;
    if (!node || typeof window === 'undefined') return undefined;

    if (prefersReducedMotion()) {
      node.style.transform = '';
      return undefined;
    }

    const layerConfig = {
      speed,
      maxOffset,
      disableOnMobile,
      inView: true,
    };

    registeredLayers.set(node, layerConfig);
    attachGlobalListeners();

    let observer = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            layerConfig.inView = entry.isIntersecting;
            if (entry.isIntersecting) {
              scheduleUpdate();
            }
          }
        },
        {
          rootMargin: '120px 0px 120px 0px',
          threshold: 0,
        }
      );
      observer.observe(node);
    }

    scheduleUpdate();

    return () => {
      if (observer) observer.disconnect();
      registeredLayers.delete(node);
      node.style.transform = '';
      detachGlobalListenersIfEmpty();
    };
  }, [speed, maxOffset, disableOnMobile]);

  return (
    <Component
      ref={layerRef}
      className={`parallax-layer ${className}`.trim()}
      {...props}
    >
      {children}
    </Component>
  );
};

export default ParallaxLayer;

