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
      'bg-ivory-50 border border-cream-border text-chocolate shadow-[inset_0_1px_0_#ffffff,0_14px_32px_-12px_rgba(46,28,20,0.13),0_4px_12px_-4px_rgba(46,28,20,0.06)] hover:border-gold/60',
    cream:
      'bg-cream text-chocolate border border-cream-border shadow-[inset_0_1px_0_rgba(255,255,255,0.78),0_12px_26px_-10px_rgba(46,28,20,0.1)] hover:border-gold/50',
    chocolate:
      'bg-chocolate-900 text-ivory border border-gold/30 shadow-[inset_0_1px_0_rgba(223,199,143,0.22),0_18px_38px_-12px_rgba(18,10,7,0.45)]',
    maroon:
      'bg-maroon-900 text-ivory border border-gold/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_18px_38px_-12px_rgba(42,10,15,0.45)]',
    forest:
      'bg-forest-900 text-ivory border border-gold/35 shadow-[inset_0_1px_0_rgba(223,199,143,0.25),0_20px_42px_-12px_rgba(9,27,19,0.5)]',
    outlined:
      'bg-ivory border border-chocolate-200/80 text-chocolate shadow-[0_8px_20px_-8px_rgba(46,28,20,0.08)]',
  }[variant] || 'bg-ivory-50 border border-cream-border text-chocolate shadow-xs';

  const paddingStyles = {
    none: 'p-0',
    sm: 'p-4 sm:p-5',
    md: 'p-6 sm:p-7',
    lg: 'p-8 sm:p-10',
  }[padding] || 'p-6 sm:p-7';

  const hoverClasses = hoverEffect
    ? 'transition-all duration-300 ease-out spatial-hover hover:shadow-boutique-md hover:-translate-y-1 hover:border-gold/55 will-change-transform'
    : 'transition-colors duration-200';

  const interactiveClasses = onClick
    ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-maroon-700/50'
    : '';

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl ${variantStyles} ${paddingStyles} ${hoverClasses} ${interactiveClasses} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;
