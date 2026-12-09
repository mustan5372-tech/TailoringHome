import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  Scissors,
  Layers,
  ArrowRight,
  RotateCcw,
  Eye,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { fetchPublishedCatalogue } from '../../services/firebase/catalogue.service';
import { BUSINESS_TYPES } from '../../constants/catalogue';
import { ROUTES } from '../../constants/navigation';
import { filterCatalogueItems, getCatalogueItemPhotos } from '../../utils/cataloguePhotos';
import { scrollToTarget } from '../../utils/scrollUtils';

const TAILORING_CATEGORY_ANCHORS = {
  bohra_menswear: '#bohra-men',
  bohra_womenswear: '#bohra-women',
  school_uniforms: '#school-uniforms',
  mens_wear: '#mens-wear',
  womens_wear: '#womens-wear',
  children_alterations: '#children-alterations',
};

const FABRIC_CATEGORY_ANCHORS = {
  bohra_fabrics: '#bohra-fabrics',
  school_uniform_fabrics: '#uniform-fabrics',
};

const QUICK_TERMS = [
  'Kurta',
  'Rida',
  'MSB',
  'ABN',
  'Swiss Lawn',
  'Silk',
  'Linen',
  'Suits',
];

const getItemCategoryTarget = (business, item) => {
  if (business === 'fabric') {
    const hash = FABRIC_CATEGORY_ANCHORS[item?.category] || '#general-fabrics';
    return { path: ROUTES.FABRIC, hash };
  }
  const hash = TAILORING_CATEGORY_ANCHORS[item?.category] || '#bohra-men';
  return { path: ROUTES.TAILORING, hash };
};

export const SearchModalOverlay = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [businessFilter, setBusinessFilter] = useState('all'); // 'all' | 'tailoring' | 'fabric'
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [catalogData, setCatalogData] = useState({ tailoring: [], fabric: [] });
  const hasLoadedRef = useRef(false);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  const loadAllCatalogues = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [tailoringList, fabricList] = await Promise.all([
        fetchPublishedCatalogue({ business: BUSINESS_TYPES.TAILORING }),
        fetchPublishedCatalogue({ business: BUSINESS_TYPES.FABRIC }),
      ]);
      setCatalogData({
        tailoring: Array.isArray(tailoringList) ? tailoringList : [],
        fabric: Array.isArray(fabricList) ? fabricList : [],
      });
      hasLoadedRef.current = true;
    } catch (err) {
      setLoadError(err?.message || 'Unable to load catalogue records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    if (!hasLoadedRef.current) {
      loadAllCatalogues();
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow || '';
    };
  }, [isOpen, onClose, loadAllCatalogues]);

  const combinedItems = useMemo(() => {
    const tailoringTagged = catalogData.tailoring.map((item) => ({
      ...item,
      _business: 'tailoring',
      _businessLabel: 'Tailoring Home',
    }));
    const fabricTagged = catalogData.fabric.map((item) => ({
      ...item,
      _business: 'fabric',
      _businessLabel: 'Fabric Home',
    }));
    return [...tailoringTagged, ...fabricTagged];
  }, [catalogData]);

  const trimmedQuery = query.trim();

  const searchResults = useMemo(() => {
    if (!trimmedQuery) return [];
    const scoped =
      businessFilter === 'all'
        ? combinedItems
        : combinedItems.filter((item) => item._business === businessFilter);

    return filterCatalogueItems(scoped, { query: trimmedQuery });
  }, [combinedItems, businessFilter, trimmedQuery]);

  const counts = useMemo(() => {
    if (!trimmedQuery) return { all: 0, tailoring: 0, fabric: 0 };
    const matched = filterCatalogueItems(combinedItems, { query: trimmedQuery });
    return {
      all: matched.length,
      tailoring: matched.filter((i) => i._business === 'tailoring').length,
      fabric: matched.filter((i) => i._business === 'fabric').length,
    };
  }, [combinedItems, trimmedQuery]);

  const handleOpenItem = (item) => {
    const baseRoute = item._business === 'fabric' ? ROUTES.FABRIC : ROUTES.TAILORING;
    onClose();
    if (item?.id) {
      navigate(`${baseRoute}?item=${encodeURIComponent(item.id)}`);
    } else {
      navigate(baseRoute);
    }
  };

  const handleJumpCategory = (item) => {
    const target = getItemCategoryTarget(item._business, item);
    onClose();
    navigate(`${target.path}${target.hash}`);
    setTimeout(() => {
      scrollToTarget(target.hash.replace('#', ''), 150);
    }, 140);
  };

  const handleReset = () => {
    setQuery('');
    setBusinessFilter('all');
    inputRef.current?.focus();
  };

  if (!isOpen) return null;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search Tailoring Home and Fabric Home catalogues"
      className="fixed inset-0 z-50 bg-forest-950/82 backdrop-blur-md flex items-start justify-center p-2.5 sm:p-6 lg:p-10 animate-modal-backdrop overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl boutique-glass-ivory rounded-2xl border-gold/50 shadow-[0_28px_64px_-16px_rgba(9,27,19,0.58)] overflow-hidden animate-modal-panel my-auto sm:my-6"
      >
        {/* Top Forest Frosted Glass Search Bar */}
        <div className="boutique-glass-forest text-ivory px-4 sm:px-6 py-4 border-b border-gold/30 flex items-center justify-between gap-3 rounded-none border-x-0 border-t-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-xl bg-forest-950 border border-gold/45 flex items-center justify-center shrink-0">
              <Search className="h-4 w-4 text-gold-light" />
            </span>
            <div className="min-w-0">
              <span className="text-[10px] uppercase tracking-widest text-gold-light font-semibold block">
                Boutique Catalogue Search
              </span>
              <h2 className="font-serif font-bold text-base sm:text-lg text-ivory truncate">
                Tailoring Home &amp; Fabric Home
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close search overlay"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg boutique-glass-control hover:bg-forest-800/85 text-ivory text-xs font-medium cursor-pointer transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">Close</span>
          </button>
        </div>

        {/* Search Input Well */}
        <div className="p-4 sm:p-6 space-y-4 bg-cream/60 border-b border-cream-border">
          <div className="relative flex items-center">
            <Search className="h-4 w-4 text-forest-800 absolute left-3.5 pointer-events-none" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Kurta, Rida, MSB uniform, Swiss lawn, Silk..."
              aria-label="Search tailoring services and fabrics"
              className="w-full pl-10 pr-24 py-3 text-sm bg-ivory border border-gold/45 rounded-xl text-chocolate-900 placeholder:text-chocolate-400 focus:outline-hidden focus:border-forest-800 focus:ring-2 focus:ring-gold/30 font-sans shadow-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="absolute right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cream hover:bg-cream-muted border border-cream-border text-[11px] font-medium text-chocolate-700 cursor-pointer"
              >
                <X className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Scope Tabs & Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'All Offerings', count: counts.all },
                { id: 'tailoring', label: 'Tailoring Home', count: counts.tailoring, icon: Scissors },
                { id: 'fabric', label: 'Fabric Home', count: counts.fabric, icon: Layers },
              ].map((tab) => {
                const TabIcon = tab.icon;
                const active = businessFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBusinessFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-sans border transition-colors cursor-pointer ${
                      active
                        ? 'bg-forest-900 text-ivory border-gold/50 font-semibold'
                        : 'bg-ivory text-chocolate-800 border-cream-border hover:border-gold/60'
                    }`}
                  >
                    {TabIcon && (
                      <TabIcon className={`h-3 w-3 ${active ? 'text-gold-light' : 'text-forest-800'}`} />
                    )}
                    <span>{tab.label}</span>
                    {trimmedQuery && (
                      <span
                        className={`text-[10px] font-mono tabular-nums px-1.5 rounded ${
                          active ? 'bg-forest-950 text-gold-light' : 'bg-cream text-chocolate-600'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {(query || businessFilter !== 'all') && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-maroon-800 bg-maroon-50 hover:bg-maroon-100 border border-maroon-200 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Results / Discovery Stage */}
        <div className="p-4 sm:p-6 max-h-[60vh] overflow-y-auto space-y-4">
          {loading ? (
            <div className="py-12 text-center space-y-3">
              <RefreshCw className="h-6 w-6 text-forest-800 animate-spin mx-auto" />
              <p className="text-xs sm:text-sm text-chocolate-600 font-sans">
                Loading published offerings from Tailoring Home and Fabric Home...
              </p>
            </div>
          ) : loadError ? (
            <div className="editorial-notice-strip p-5 text-center space-y-3">
              <p className="text-xs sm:text-sm text-chocolate-800 font-sans">{loadError}</p>
              <button
                type="button"
                onClick={loadAllCatalogues}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-forest-900 text-ivory text-xs font-medium cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : !trimmedQuery ? (
            <div className="space-y-4 py-2">
              <div className="text-center space-y-1">
                <p className="font-serif font-bold text-base text-chocolate-900">
                  Search Published Services &amp; Textiles
                </p>
                <p className="text-xs text-chocolate-600 font-sans">
                  Enter a garment cut, school uniform, weave, or fabric name to jump directly to matching items.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {QUICK_TERMS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      inputRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cream hover:bg-cream-muted border border-cream-border hover:border-gold/60 text-xs font-medium text-chocolate-800 cursor-pointer transition-colors"
                  >
                    <Sparkles className="h-3 w-3 text-gold-dark" />
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : searchResults.length === 0 ? (
            <div className="text-center py-10 px-4 space-y-3">
              <Search className="h-7 w-7 text-gold-dark mx-auto opacity-75" />
              <div className="space-y-1">
                <h3 className="font-serif font-bold text-lg text-chocolate-900">
                  No Matching Catalogue Items
                </h3>
                <p className="text-xs sm:text-sm text-chocolate-600 font-sans max-w-md mx-auto">
                  No published items matched &ldquo;{trimmedQuery}&rdquo;
                  {businessFilter !== 'all' ? ` in ${businessFilter === 'tailoring' ? 'Tailoring Home' : 'Fabric Home'}` : ''}.
                </p>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-forest-900 hover:bg-forest-800 text-ivory text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Search Filters</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px] font-sans text-chocolate-500 px-1">
                <span>
                  Showing <strong className="text-chocolate-900">{searchResults.length}</strong> matching record{searchResults.length === 1 ? '' : 's'}
                </span>
                <span>Photos open on selection (text-first catalogue)</span>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {searchResults.slice(0, 24).map((item) => {
                  const photoCount = getCatalogueItemPhotos(item).length;
                  const title = item.title || item.name || 'Boutique Item';
                  const categoryLabel =
                    item.categoryLabel || item.subcategory || item.badge || item._businessLabel;
                  return (
                    <div
                      key={`${item._business}-${item.id || title}`}
                      className="bg-cream/65 hover:bg-cream border border-cream-border hover:border-gold/65 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider border ${
                              item._business === 'tailoring'
                                ? 'bg-maroon-50 text-maroon-800 border-maroon-200'
                                : 'bg-forest-50 text-forest-800 border-forest-200'
                            }`}
                          >
                            {item._business === 'tailoring' ? (
                              <Scissors className="h-2.5 w-2.5" />
                            ) : (
                              <Layers className="h-2.5 w-2.5" />
                            )}
                            <span>{item._businessLabel}</span>
                          </span>

                          <span className="text-[11px] font-sans text-gold-dark font-medium truncate">
                            {categoryLabel}
                          </span>

                          {photoCount > 0 && (
                            <span className="text-[10px] font-sans text-forest-800 font-medium">
                              • {photoCount === 1 ? 'Original Photo Ready' : `${photoCount} Photos`}
                            </span>
                          )}
                        </div>

                        <h3 className="font-serif font-bold text-base text-chocolate-900 truncate">
                          {title}
                        </h3>

                        {item.description && (
                          <p className="text-xs text-chocolate-600 font-sans line-clamp-2">
                            {item.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleJumpCategory(item)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-ivory hover:bg-cream-muted border border-cream-border text-xs font-medium text-chocolate-800 cursor-pointer transition-colors"
                        >
                          <span>Category</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenItem(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-forest-800 hover:bg-forest-700 text-ivory text-xs font-semibold cursor-pointer transition-colors shadow-2xs"
                        >
                          <Eye className="h-3.5 w-3.5 text-gold-light" />
                          <span>{photoCount > 0 ? 'View Photo' : 'Open Item'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};

export default SearchModalOverlay;

