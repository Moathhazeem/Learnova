import { useEffect } from "react";
import { X } from "lucide-react";
import "./SharedUI.css";

/**
 * Accessible reusable Modal dialog with Escape & backdrop dismissal.
 */
function Modal({
  isOpen = false,
  onClose,
  title,
  size = "md",
  footer,
  children,
  closeOnBackdrop = true,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizeClass = ["sm", "md", "lg"].includes(size) ? `ln-modal--${size}` : "ln-modal--md";

  return (
    <div
      className="ln-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) {
          onClose?.();
        }
      }}
    >
      <div className={`ln-modal ${sizeClass}`} role="dialog" aria-modal="true" aria-label={title || "Dialog"}>
        {(title || onClose) && (
          <div className="ln-modal__header">
            {title ? <h2 className="ln-modal__title">{title}</h2> : <span />}
            {onClose && (
              <button
                type="button"
                className="ln-modal__close"
                onClick={onClose}
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            )}
          </div>
        )}
        <div className="ln-modal__body">{children}</div>
        {footer && <div className="ln-modal__footer">{footer}</div>}
      </div>
    </div>
  );
}

export default Modal;
