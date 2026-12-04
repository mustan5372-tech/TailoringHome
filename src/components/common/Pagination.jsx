import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { scrollToTarget } from '../../utils/scrollUtils';

/**
 * Reusable Boutique Pagination Component
 *
 * @param {Object} props
 * @param {number} props.currentPage - Current active page (1-indexed)
 * @param {number} props.totalPages - Total number of pages
 * @param {number} [props.totalItems] - Total count of items
 * @param {number} [props.itemsPerPage] - Number of items displayed per page
 * @param {Function} props.onPageChange - Callback when a new page is selected: (page: number) => void
 * @param {string} [props.targetId] - Optional element ID to scroll to after page change
 * @param {boolean} [props.showSummary=true] - Whether to show items range summary
 * @param {string} [props.className] - Optional extra class names
 */
export const Pagination = ({
  currentPage = 1,
  totalPages = 1,
  totalItems,
  itemsPerPage,
  onPageChange,
  targetId,
  showSummary = true,
  className = '',
}) => {
  // Do not render pagination if there is only 1 page or none
  if (totalPages <= 1) return null;

  const handlePageClick = (page) => {
    if (page === currentPage || page < 1 || page > totalPages) return;
    onPageChange(page);
    if (targetId) {
      // Small timeout to allow state update to apply before scrolling
      setTimeout(() => {
        scrollToTarget(targetId, 90);
      }, 20);
    }
  };

  // Build page number array with ellipsis when totalPages > 5
  const getPageNumbers = () => {
    const pages = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, '...', totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages);
      }
    }
    return pages;
  };

  const pageNumbers = getPageNumbers();

  // Range summary calculations
  const startIndex = totalItems && itemsPerPage ? (currentPage - 1) * itemsPerPage + 1 : null;
  const endIndex =
    totalItems && itemsPerPage ? Math.min(currentPage * itemsPerPage, totalItems) : null;

  return (
    <nav
      aria-label="Catalogue pagination"
      className={`flex flex-col sm:flex-row items-center justify-between gap-4 pt-8 pb-4 border-t border-cream-border ${className}`}
    >
      {/* Summary info */}
      {showSummary && totalItems ? (
        <p className="text-xs sm:text-sm text-chocolate-600 font-sans">
          Showing <span className="font-semibold text-chocolate-900">{startIndex}</span>
          {' – '}
          <span className="font-semibold text-chocolate-900">{endIndex}</span> of{' '}
          <span className="font-semibold text-chocolate-900">{totalItems}</span> items
        </p>
      ) : (
        <span className="text-xs text-chocolate-500 font-sans">
          Page {currentPage} of {totalPages}
        </span>
      )}

      {/* Page controls */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Previous Button */}
        <button
          type="button"
          onClick={() => handlePageClick(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Previous page"
          className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-sans font-medium backdrop-blur-md transition-all ${
            currentPage <= 1
              ? 'text-chocolate-300 bg-cream/40 cursor-not-allowed border border-cream-border/50'
              : 'text-chocolate-800 bg-ivory/75 hover:bg-cream-soft border border-white/75 hover:border-gold/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
          }`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden xs:inline">Prev</span>
        </button>

        {/* Numbered Page Buttons */}
        <div className="flex items-center gap-1">
          {pageNumbers.map((page, idx) => {
            if (page === '...') {
              return (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-2 py-1 text-xs text-chocolate-400 select-none font-sans"
                  aria-hidden="true"
                >
                  …
                </span>
              );
            }

            const isCurrent = page === currentPage;
            return (
              <button
                key={page}
                type="button"
                onClick={() => handlePageClick(page)}
                aria-label={`Go to page ${page}`}
                aria-current={isCurrent ? 'page' : undefined}
                className={`min-w-8 h-8 px-3 rounded-full text-xs sm:text-sm font-sans font-medium backdrop-blur-md transition-all duration-150 ${
                  isCurrent
                    ? 'bg-maroon-800/92 text-ivory font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_-4px_rgba(94,31,39,0.4)] ring-1 ring-maroon-900/30'
                    : 'text-chocolate-800 bg-ivory/70 hover:bg-cream hover:text-maroon-800 border border-white/70 hover:border-gold/50'
                }`}
              >
                {page}
              </button>
            );
          })}
        </div>

        {/* Next Button */}
        <button
          type="button"
          onClick={() => handlePageClick(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
          className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-sans font-medium backdrop-blur-md transition-all ${
            currentPage >= totalPages
              ? 'text-chocolate-300 bg-cream/40 cursor-not-allowed border border-cream-border/50'
              : 'text-chocolate-800 bg-ivory/75 hover:bg-cream-soft border border-white/75 hover:border-gold/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
          }`}
        >
          <span className="hidden xs:inline">Next</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
};

export default Pagination;

