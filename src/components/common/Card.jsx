import React from 'react';

/**
 * Reusable Design System Card
 *
 * Provides consistent surfaces, borders, elevations, and hover transitions.
 *
 * Variants:
 * - default: Crisp white card with subtle cream border and boutique shadow
 * - cream: Tactile warm cream card
 * - chocolate: Luxury deep chocolate surface with ivory text and gold accents
 * - maroon: Royal deep maroon surface with ivory text
 * - outlined: Minimal transparent card with defined boundary
 */
export const Card = ({
  children,
  className = '',
  hoverEffect = true,
  variant = 'default', // 'default' | 'cream' | 'chocolate' | 'maroon' | 'outlined'
  padding = 'md', // 'none' | 'sm' | 'md' | 'lg'
  onClick,
  ...props
}) => {
  const variantStyles = {
    default:
      'bg-ivory-50/42 backdrop-blur-2xl border border-white/80 text-chocolate shadow-[inset_0_1.5px_0_rgba(255,255,255,0.95),inset_0_-1px_0_rgba(197,160,89,0.16),0_16px_38px_-12px_rgba(46,28,20,0.12)] hover:border-gold/55',
    cream:
      'bg-cream/38 backdrop-blur-2xl text-chocolate border border-white/75 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.9),inset_0_-1px_0_rgba(197,160,89,0.16),0_16px_38px_-12px_rgba(46,28,20,0.11)] hover:border-gold/50',
    chocolate:
      'bg-chocolate-900/76 backdrop-blur-2xl text-ivory border border-gold/30 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.28),0_20px_42px_-12px_rgba(18,10,7,0.5)]',
    maroon:
      'bg-maroon-900/76 backdrop-blur-2xl text-ivory border border-gold/30 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.28),0_20px_42px_-12px_rgba(42,10,15,0.5)]',
    outlined:
      'bg-ivory/30 backdrop-blur-xl border border-white/70 text-chocolate shadow-[inset_0_1.5px_0_rgba(255,255,255,0.88),0_12px_28px_-10px_rgba(46,28,20,0.08)]',
  }[variant] || 'bg-ivory-50/42 backdrop-blur-2xl border border-white/80 text-chocolate shadow-xs';

  const paddingStyles = {
    none: 'p-0',
    sm: 'p-4 sm:p-5',
    md: 'p-6 sm:p-7',
    lg: 'p-8 sm:p-10',
  }[padding] || 'p-6 sm:p-7';

  const hoverClasses = hoverEffect
    ? 'transition-all duration-300 ease-out hover:shadow-boutique-md hover:-translate-y-1 hover:border-gold/40 will-change-transform'
    : 'transition-colors duration-200';

  const interactiveClasses = onClick
    ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-maroon-700/50'
    : '';

  return (
    <div
      onClick={onClick}
      className={`rounded-3xl ${variantStyles} ${paddingStyles} ${hoverClasses} ${interactiveClasses} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;
