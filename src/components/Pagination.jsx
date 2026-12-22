import { ChevronLeft, ChevronRight } from "lucide-react";
import "./SharedUI.css";

function getPageItems(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const items = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) items.push("...");
  for (let p = start; p <= end; p += 1) items.push(p);
  if (end < total - 1) items.push("...");
  items.push(total);
  return items;
}

/**
 * Responsive, RTL-aware Pagination component.
 */
function Pagination({ page = 1, totalPages = 1, onPageChange, className = "" }) {
  if (totalPages <= 1) return null;

  const items = getPageItems(page, totalPages);

  return (
    <nav aria-label="Pagination" className={`ln-pagination ${className}`.trim()}>
      <button
        type="button"
        className="ln-pagination__btn ln-pagination__arrow"
        disabled={page <= 1}
        onClick={() => onPageChange?.(page - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft size={16} />
      </button>

      {items.map((item, idx) =>
        item === "..." ? (
          <span key={`ellipsis-${idx}`} className="ln-pagination__ellipsis" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            className={`ln-pagination__btn ${item === page ? "ln-pagination__btn--active" : ""}`}
            aria-current={item === page ? "page" : undefined}
            onClick={() => onPageChange?.(item)}
          >
            {item}
          </button>
        )
      )}

      <button
        type="button"
        className="ln-pagination__btn ln-pagination__arrow"
        disabled={page >= totalPages}
        onClick={() => onPageChange?.(page + 1)}
        aria-label="Next page"
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}

export default Pagination;
