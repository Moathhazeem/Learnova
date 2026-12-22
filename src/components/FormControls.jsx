import { Loader2 } from "lucide-react";
import "./SharedUI.css";

export function FormField({ label, htmlFor, required = false, error, hint, children, className = "" }) {
  return (
    <div className={`ln-form-field ${className}`.trim()}>
      {label && (
        <label htmlFor={htmlFor} className="ln-form-field__label">
          {label}
          {required && <span className="ln-form-field__required" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <span className="ln-form-field__error" role="alert">{error}</span>
      ) : hint ? (
        <span className="ln-form-field__hint">{hint}</span>
      ) : null}
    </div>
  );
}

export function TextInput({ error, className = "", ...props }) {
  return (
    <input
      className={`ln-input ${error ? "ln-input--error" : ""} ${className}`.trim()}
      aria-invalid={Boolean(error)}
      {...props}
    />
  );
}

export function TextArea({ error, className = "", ...props }) {
  return (
    <textarea
      className={`ln-textarea ${error ? "ln-textarea--error" : ""} ${className}`.trim()}
      aria-invalid={Boolean(error)}
      {...props}
    />
  );
}

export function SelectField({ options = [], error, className = "", ...props }) {
  return (
    <select
      className={`ln-select ${error ? "ln-select--error" : ""} ${className}`.trim()}
      aria-invalid={Boolean(error)}
      {...props}
    >
      {options.map((opt) => {
        const option = typeof opt === "string" ? { label: opt, value: opt } : opt;
        return (
          <option key={String(option.value)} value={option.value}>
            {option.label}
          </option>
        );
      })}
    </select>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  children,
  ...props
}) {
  const sizeClass = size === "sm" ? "ln-btn--sm" : size === "lg" ? "ln-btn--lg" : "";
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`ln-btn ln-btn--${variant} ${sizeClass} ${className}`.trim()}
      {...props}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}
