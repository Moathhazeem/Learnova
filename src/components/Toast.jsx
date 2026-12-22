import { X } from "lucide-react";
import "./SharedUI.css";

function Toast({ notice, onClose }) {
  if (!notice?.text) return null;

  const allowedTypes = ["success", "error", "warning", "info"];
  const type = allowedTypes.includes(notice.type) ? notice.type : "info";

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      aria-live="polite"
      className={`ln-toast ln-toast--${type}`}
    >
      <span>{notice.text}</span>
      {onClose && (
        <button
          type="button"
          className="ln-toast__close"
          onClick={onClose}
          aria-label="Dismiss notification"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

export default Toast;
