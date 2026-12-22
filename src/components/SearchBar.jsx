import { Search, X, Loader2 } from "lucide-react";
import "./SharedUI.css";

/**
 * Reusable accessible SearchBar component.
 */
function SearchBar({
  value = "",
  onChange,
  onSubmit,
  placeholder = "Search...",
  loading = false,
  ariaLabel = "Search",
  className = "",
}) {
  const handleKeyDown = (e) => {
    if (e.key === "Enter" && onSubmit) {
      e.preventDefault();
      onSubmit(value);
    }
  };

  return (
    <div className={`ln-search-bar ${className}`.trim()}>
      <span className="ln-search-bar__icon" aria-hidden="true">
        {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
      </span>
      <input
        type="text"
        className="ln-search-bar__input"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel}
      />
      {value && (
        <button
          type="button"
          className="ln-search-bar__clear"
          onClick={() => onChange?.("")}
          aria-label="Clear search"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}

export default SearchBar;
