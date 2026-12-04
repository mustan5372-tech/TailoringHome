import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Reusable Design System Button
 *
 * Supports boutique colour palette variants:
 * - primary: Maroon fill with subtle gold/ivory highlights
 * - secondary: Deep chocolate fill with ivory text
 * - gold: Champagne gold fill with deep chocolate text
 * - outline: Chocolate border & text with warm cream hover
 * - maroonOutline: Maroon border & text with blush hover
 * - ghost: Subtle text button with soft cream hover
 */
export const Button = ({
  children,
  to,
  href,
  variant = 'primary', // 'primary' | 'secondary' | 'gold' | 'outline' | 'maroonOutline' | 'ghost'
  size = 'md', // 'sm' | 'md' | 'lg'
  className = '',
  icon: Icon,
  iconPosition = 'left',
  disabled = false,
  onClick,
  type = 'button',
  fullWidth = false,
  ...props
}) => {
  // Base button ergonomics and accessible focus rings
  const baseStyles =
    'glass-sheen inline-flex items-center justify-center font-medium transition-all duration-200 ease-out will-change-transform ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-maroon-700/50 focus-visible:ring-offset-2 focus-visible:ring-offset-ivory ' +
    'disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed tracking-wide select-none active:scale-[0.98] active:translate-y-0';

  const sizeStyles = {
    sm: 'text-xs px-4 py-1.5 rounded-full gap-1.5 min-h-[34px]',
    md: 'text-sm px-5 py-2.5 rounded-full gap-2 min-h-[42px]',
    lg: 'text-base px-7 py-3.5 rounded-full gap-2.5 min-h-[48px]',
  }[size] || 'text-sm px-5 py-2.5 rounded-full gap-2 min-h-[42px]';

  const variantStyles = {
    primary:
      'bg-maroon-800/92 backdrop-blur-md text-ivory hover:bg-maroon-700 hover:shadow-boutique-sm hover:-translate-y-0.5 active:bg-maroon-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_-4px_rgba(94,31,39,0.35)] border border-maroon-700/80',
    secondary:
      'bg-chocolate-800/92 backdrop-blur-md text-ivory hover:bg-chocolate-700 hover:shadow-boutique-sm hover:-translate-y-0.5 active:bg-chocolate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(46,28,20,0.32)] border border-chocolate-700/80',
    gold:
      'bg-gold/92 backdrop-blur-md text-chocolate-900 font-semibold hover:bg-gold-light hover:shadow-boutique-sm hover:-translate-y-0.5 active:bg-gold-dark shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_6px_16px_-4px_rgba(197,160,89,0.42)] border border-gold-light/60 focus-visible:ring-gold-dark/60 focus-visible:ring-offset-chocolate-900',
    outline:
      'bg-ivory/65 backdrop-blur-md text-chocolate-800 border border-chocolate-300/75 hover:bg-cream-soft/85 hover:border-gold/60 hover:-translate-y-0.5 active:bg-cream-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
    darkOutline:
      'bg-white/12 backdrop-blur-md text-ivory border border-white/35 hover:bg-white/22 hover:border-gold-light/75 hover:-translate-y-0.5 active:bg-white/28 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] focus-visible:ring-gold-light/70 focus-visible:ring-offset-forest-950',
    maroonOutline:
      'bg-maroon-50/55 backdrop-blur-md text-maroon-800 border border-maroon-300/75 hover:bg-maroon-50/85 hover:border-maroon-600 hover:-translate-y-0.5 active:bg-maroon-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]',
    forest:
      'bg-forest-800/92 backdrop-blur-md text-ivory hover:bg-forest-700 hover:shadow-boutique-sm hover:-translate-y-0.5 active:bg-forest-900 shadow-[inset_0_1px_0_rgba(223,199,143,0.28),0_4px_14px_-4px_rgba(21,61,43,0.38)] border border-gold/40 focus-visible:ring-forest-700/60',
    forestOutline:
      'bg-forest-50/65 backdrop-blur-md text-forest-800 border border-forest-200/80 hover:bg-forest-800 hover:text-ivory hover:border-gold/50 hover:-translate-y-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]',
    ghost:
      'bg-ivory/35 backdrop-blur-sm text-chocolate-700 hover:bg-cream-soft/80 hover:text-chocolate-900 active:bg-cream-muted border border-transparent hover:border-white/50',
  }[variant] || 'bg-maroon-800/92 text-ivory hover:bg-maroon-700 border border-maroon-700';

  const widthStyle = fullWidth ? 'w-full' : '';

  const combinedClasses = `${baseStyles} ${sizeStyles} ${variantStyles} ${widthStyle} ${className}`.trim();

  const content = (
    <>
      {Icon && iconPosition === 'left' && <Icon className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />}
      <span>{children}</span>
      {Icon && iconPosition === 'right' && <Icon className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={`group ${combinedClasses}`} {...props}>
        {content}
      </Link>
    );
  }

  if (href) {
    return (
      <a
        href={href}
        className={`group ${combinedClasses}`}
        target="_blank"
        rel="noopener noreferrer"
        {...props}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      type={type}
      className={`group ${combinedClasses}`}
      disabled={disabled}
      onClick={onClick}
      {...props}
    >
      {content}
    </button>
  );
};

export default Button;
