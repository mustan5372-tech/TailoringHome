import React, { useState, useEffect, useMemo } from 'react';
import { Search, X, Camera, Sparkles, GraduationCap, RotateCcw } from 'lucide-react';
import { scrollToTarget } from '../../utils/scrollUtils';

/**
 * Sticky Smart Category Navigation, Search & Photo-Filter Toolbar
 * Shared by TailoringHomePage and FabricHomePage.
 * Tracks the active department while scrolling, supports horizontal single-row
 * touch scrolling on mobile without overflow, and shows live database counts.
 */
export const CatalogueToolbar = ({
  title,
  icon: Icon,
  quickNav = [],
  sectionIds = [],
  categoryCounts = null, // Map of sectionId -> count from live catalogue items
  isLoadingCatalogue = false,
  searchQuery,
  onSearchChange,
  photosOnly,
  onTogglePhotosOnly,
  totalCount = 0,
  filteredCount = 0,
  withPhotoCount = 0,
  accentVariant = 'maroon', // 'maroon' | 'chocolate'
  searchPlaceholder = 'Search catalogue offerings...',
  onClearFilters,
}) => {
  const visibleQuickNav = useMemo(() => {
    if (!categoryCounts || isLoadingCatalogue) return quickNav;
    return quickNav.filter((link) => {
      const targetId = link.href?.startsWith('#') ? link.href.slice(1) : '';
      if (!targetId || !(targetId in categoryCounts)) return true;
      return categoryCounts[targetId] > 0;
    });
  }, [quickNav, categoryCounts, isLoadingCatalogue]);

  const [activeSectionId, setActiveSectionId] = useState(sectionIds[0] || '');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (elements.length === 0) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveSectionId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-24% 0px -62% 0px',
        threshold: 0.01,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sectionIds]);

  const isFiltered = Boolean(searchQuery.trim()) || Boolean(photosOnly);
  const activePillClasses =
    accentVariant === 'chocolate'
      ? 'bg-forest-900 text-ivory border-gold/60 shadow-xs ring-1 ring-gold/30'
      : 'bg-maroon-800 text-ivory border-maroon-900 shadow-xs ring-1 ring-gold/30';

  const handleCategoryClick = (e, href, targetId) => {
    if (targetId) {
      e.preventDefault();
      setActiveSectionId(targetId);
      scrollToTarget(targetId, 195);
    } else if (href?.startsWith('#')) {
      setActiveSectionId(href.slice(1));
    }
  };

  return (
    <div className="sticky top-[4.05rem] sm:top-[4.55rem] z-30 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 -mt-8 sm:-mt-12">
      <nav
        aria-label={title}
        className="spatial-plane spatial-glass-panel boutique-glass-ivory rounded-2xl p-3 sm:p-4 space-y-2.5 sm:space-y-3"
      >
        {/* Top Row: Title + Live Search & With-Photos Toggle */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 pb-2.5 sm:pb-3 border-b border-cream-border">
          <div className="flex items-center justify-between sm:justify-start gap-2.5 shrink-0">
            <div className="flex items-center gap-2">
              {Icon && (
                <span className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg sm:rounded-xl bg-forest-50 border border-forest-200 flex items-center justify-center shadow-2xs shrink-0">
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-forest-800" />
                </span>
              )}
              <span className="text-[11px] sm:text-xs uppercase tracking-wider font-semibold text-chocolate-800 font-sans truncate">
                {title}
              </span>
            </div>

            {totalCount > 0 && (
              <span className="text-[11px] font-mono tabular-nums bg-cream px-2.5 py-0.5 rounded-md text-chocolate-700 border border-cream-border shrink-0">
                {isFiltered ? `${filteredCount} / ${totalCount}` : `${totalCount} Items`}
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 lg:max-w-xl lg:justify-end">
            {/* Search Input */}
            <div className="relative flex-1 min-w-0 sm:min-w-[200px]">
              <Search className="h-3.5 w-3.5 text-chocolate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full pl-9 pr-8 py-2 text-xs bg-ivory border border-cream-border rounded-lg text-chocolate-900 placeholder:text-chocolate-400 focus:outline-hidden focus:border-gold focus:ring-2 focus:ring-gold/25 font-sans shadow-inner"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search query"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-chocolate-400 hover:text-chocolate-800 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* With Photos + Reset Row */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onTogglePhotosOnly}
                aria-pressed={photosOnly}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium font-sans border transition-all duration-200 cursor-pointer shadow-2xs ${
                  photosOnly
                    ? 'bg-forest-900 text-ivory border-gold/60'
                    : 'bg-cream hover:bg-cream-soft text-chocolate-800 border-cream-border'
                }`}
              >
                <Camera className={`h-3.5 w-3.5 ${photosOnly ? 'text-gold-light' : 'text-forest-800'}`} />
                <span>With Photos</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono tabular-nums ${
                    photosOnly ? 'bg-forest-950 text-gold-light' : 'bg-white text-chocolate-600'
                  }`}
                >
                  {withPhotoCount}
                </span>
              </button>

              {isFiltered && onClearFilters && (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium text-maroon-800 bg-maroon-50 hover:bg-maroon-100 border border-maroon-200 transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Row: Compact Mobile-Scrollable Category Navigation Tabs */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
          {visibleQuickNav.map((link, idx) => {
            const targetId = link.href?.startsWith('#') ? link.href.slice(1) : '';
            const isSectionActive = targetId && activeSectionId === targetId;
            const hasCount =
              categoryCounts && targetId && typeof categoryCounts[targetId] === 'number';

            return (
              <a
                key={targetId || idx}
                href={link.href}
                onClick={(e) => handleCategoryClick(e, link.href, targetId)}
                aria-current={isSectionActive ? 'true' : undefined}
                className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium font-sans border transition-all duration-200 ${
                  isSectionActive
                    ? activePillClasses
                    : 'bg-cream hover:bg-cream-soft text-chocolate-800 border-cream-border hover:border-gold/60 shadow-2xs'
                }`}
              >
                {link.label.includes('Bohra') && (
                  <Sparkles className={`h-3 w-3 shrink-0 ${isSectionActive ? 'text-gold-light' : 'text-gold-dark'}`} />
                )}
                {link.label.includes('School') && (
                  <GraduationCap className={`h-3 w-3 shrink-0 ${isSectionActive ? 'text-gold-light' : 'text-maroon-700'}`} />
                )}
                <span>{link.label}</span>
                {hasCount && (
                  <span
                    className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded ${
                      isSectionActive
                        ? 'bg-black/25 text-gold-light'
                        : 'bg-ivory text-chocolate-600 border border-cream-border/70'
                    }`}
                  >
                    {categoryCounts[targetId]}
                  </span>
                )}
              </a>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

export default CatalogueToolbar;
