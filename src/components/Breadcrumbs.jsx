import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import "./SharedUI.css";

/**
 * Accessible, RTL-aware breadcrumb trail.
 * @param {{ items: Array<{ label: string, to?: string }> }} props
 */
function Breadcrumbs({ items = [], className = "" }) {
  if (!items.length) return null;

  return (
    <nav aria-label="Breadcrumb" className={`ln-breadcrumbs ${className}`.trim()}>
      <ol className="ln-breadcrumbs__list">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="ln-breadcrumbs__item">
              {index > 0 && (
                <span className="ln-breadcrumbs__sep" aria-hidden="true">
                  <ChevronRight size={14} />
                </span>
              )}
              {isLast || !item.to ? (
                <span
                  className="ln-breadcrumbs__current"
                  aria-current={isLast ? "page" : undefined}
                >
                  {item.label}
                </span>
              ) : (
                <Link to={item.to} className="ln-breadcrumbs__link">
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default Breadcrumbs;
