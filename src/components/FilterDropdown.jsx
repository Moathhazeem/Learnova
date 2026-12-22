import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";
import "./SharedUI.css";

/**
 * Accessible dropdown filter component for categories, levels, sorting, etc.
 * Options can be strings or `{ label, value }` objects.
 */
function FilterDropdown({
  label,
  value,
  options = [],
  onChange,
  placeholder = "Select...",
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const normalized = options.map((opt) =>
    typeof opt === "string" ? { label: opt, value: opt } : opt
  );
  const selected = normalized.find((opt) => opt.value === value);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div className={`ln-filter ${className}`.trim()} ref={containerRef}>
      <button
        type="button"
        className="ln-filter__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>
          {label && <span className="ln-filter__label">{label}:</span>}
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={16}
          className={`ln-filter__chevron ${open ? "ln-filter__chevron--open" : ""}`}
        />
      </button>

      {open && (
        <div className="ln-filter__menu" role="listbox" aria-label={label || placeholder}>
          {normalized.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`ln-filter__option ${isSelected ? "ln-filter__option--selected" : ""}`}
                onClick={() => {
                  onChange?.(opt.value);
                  setOpen(false);
                }}
              >
                <span>{opt.label}</span>
                {isSelected && <Check size={14} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default FilterDropdown;
