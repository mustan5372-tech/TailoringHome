import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

const SESSION_KEY = 'th_loader_seen_v1';

/**
 * Brief silk-monogram glass veil on initial app load only.
 * Immediately skipped if user prefers reduced motion or already saw it in this session.
 */
export const SilkPageLoader = () => {
  const [phase, setPhase] = useState(() => {
    if (typeof window === 'undefined') return 'done';
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return 'done';
    try {
      if (window.sessionStorage.getItem(SESSION_KEY) === '1') {
        return 'done';
      }
    } catch {
      // Ignore storage access failures cleanly
    }
    return 'visible';
  });

  useEffect(() => {
    if (phase === 'done') return undefined;

    const fadeTimer = setTimeout(() => {
      setPhase('fading');
    }, 420);

    const doneTimer = setTimeout(() => {
      try {
        window.sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // Ignore storage write errors
      }
      setPhase('done');
    }, 760);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-ivory transition-all duration-350 ease-out pointer-events-none ${
        phase === 'fading' ? 'opacity-0 scale-[1.015]' : 'opacity-100 scale-100'
      }`}
    >
      <div className="spatial-plane rounded-2xl px-8 py-7 flex flex-col items-center gap-4 text-center max-w-xs mx-4">
        <div className="h-16 w-16 rounded-xl bg-ivory border border-gold/50 p-1.5 shadow-[0_8px_20px_-6px_rgba(46,28,20,0.18)] flex items-center justify-center">
          <img
            src="/images/logo/emblem-navbar.png"
            alt=""
            className="h-full w-full object-contain rounded-lg"
          />
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-gold-dark font-semibold font-sans">
            <Sparkles className="h-3 w-3 text-gold" />
            <span>Saifee Nagar Atelier</span>
          </div>
          <p className="font-serif font-bold text-lg text-chocolate-900 tracking-wide">
            Tailoring &amp; Fabric Home
          </p>
        </div>

        <div className="w-40 h-1 rounded-sm bg-cream-border overflow-hidden">
          <div className="h-full bg-gradient-to-r from-gold-dark via-gold to-gold-light animate-silk-sweep" />
        </div>
      </div>
    </div>
  );
};

export default SilkPageLoader;

