import React from 'react';

/**
 * Reusable Design System Section Heading
 *
 * Provides consistent typography, golden accent divider lines,
 * eyebrow badges, and scroll-offset positioning.
 */
export const SectionHeading = ({
  eyebrow,
  title,
  subtitle,
  chapter = null,
  align = 'center', // 'center' | 'left' | 'right'
  className = '',
  id,
  variant = 'default', // 'default' (on light backgrounds) | 'dark' (on dark chocolate/maroon)
  size = 'default', // 'default' | 'large' | 'compact'
}) => {
  const isCenter = align === 'center';
  const isRight = align === 'right';
  const isDark = variant === 'dark';

  const titleSizes = {
    compact: 'text-2xl sm:text-3xl',
    default: 'text-3xl sm:text-4xl',
    large: 'text-4xl sm:text-5xl lg:text-6xl',
  }[size] || 'text-3xl sm:text-4xl';

  return (
    <div
      id={id}
      className={`mb-10 ${id ? 'scroll-mt-24 md:scroll-mt-28' : ''} ${
        isCenter
          ? 'text-center mx-auto max-w-2xl'
          : isRight
          ? 'text-right ml-auto max-w-2xl'
          : 'text-left max-w-2xl'
      } ${className}`}
    >
      {/* Eyebrow Label with Editorial Rule & Optional Chapter Number */}
      {(eyebrow || chapter) && (
        <div
          className={`flex items-center gap-2.5 mb-3.5 ${
            isCenter
              ? 'justify-center'
              : isRight
              ? 'justify-end'
              : 'justify-start'
          }`}
        >
          {chapter && (
            <span className="editorial-chapter-num text-xl sm:text-2xl pr-1">
              {chapter}
            </span>
          )}
          <span className="h-px w-6 bg-gold/75 shrink-0"></span>
          {eyebrow && (
            <span
              className={`inline-flex items-center px-3.5 py-1 rounded-md text-[11px] font-semibold tracking-widest uppercase font-sans border shadow-2xs ${
                isDark
                  ? 'bg-forest-900 border-gold/45 text-gold-light'
                  : 'bg-ivory border-gold/45 text-forest-900'
              }`}
            >
              {eyebrow}
            </span>
          )}
          <span className="h-px w-6 bg-gold/75 shrink-0"></span>
        </div>
      )}

      {/* Main Serif Title */}
      <h2
        className={`font-serif font-bold tracking-tight leading-tight text-balance ${titleSizes} ${
          isDark ? 'text-ivory' : 'text-chocolate-900'
        }`}
      >
        {title}
      </h2>

      {/* Descriptive Subtitle */}
      {subtitle && (
        <p
          className={`mt-3.5 text-sm sm:text-base leading-relaxed font-sans ${
            isDark ? 'text-ivory/80' : 'text-chocolate-600/90'
          }`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
};

export default SectionHeading;
