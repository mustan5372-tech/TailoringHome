import React from 'react';

/**
 * Reusable Design System Badge
 *
 * Provides status, category, shop entity, and metadata indicators
 * following the boutique colour palette and typography rules.
 */
export const Badge = ({
  children,
  variant = 'maroon', // 'maroon' | 'chocolate' | 'gold' | 'cream' | 'dark' | 'neutral'
  size = 'sm', // 'xs' | 'sm' | 'md'
  icon: Icon,
  className = '',
  ...props
}) => {
  const sizeStyles = {
    xs: 'text-[10px] px-2 py-0.5 tracking-wider uppercase font-semibold gap-1',
    sm: 'text-xs px-2.5 py-0.5 tracking-wide font-medium gap-1.5',
    md: 'text-sm px-3.5 py-1 tracking-wide font-medium gap-1.5',
  }[size] || 'text-xs px-2.5 py-0.5 tracking-wide font-medium gap-1.5';

  const variantStyles = {
    maroon:
      'bg-maroon-50/75 backdrop-blur-md text-maroon-800 border border-maroon-200/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]',
    chocolate:
      'bg-chocolate-50/75 backdrop-blur-md text-chocolate-800 border border-chocolate-200/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]',
    gold:
      'bg-gold-faint/80 backdrop-blur-md text-gold-dark border border-gold/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]',
    forest:
      'bg-forest-50/75 backdrop-blur-md text-forest-800 border border-forest-200/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]',
    cream:
      'bg-cream/75 backdrop-blur-md text-chocolate-700 border border-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
    dark:
      'bg-chocolate-900/82 backdrop-blur-md text-ivory border border-gold/35 shadow-[inset_0_1px_0_rgba(223,199,143,0.28)]',
    neutral:
      'bg-stone-100/75 backdrop-blur-md text-stone-700 border border-white/70',
  }[variant] || 'bg-maroon-50/75 backdrop-blur-md text-maroon-800 border border-maroon-200/75';

  return (
    <span
      className={`inline-flex items-center rounded-full font-sans select-none ${sizeStyles} ${variantStyles} ${className}`.trim()}
      {...props}
    >
      {Icon && <Icon className="h-3 w-3 shrink-0" />}
      <span>{children}</span>
    </span>
  );
};

export default Badge;
