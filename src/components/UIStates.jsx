import { Loader2, AlertCircle, Inbox } from "lucide-react";
import "./SharedUI.css";

export function LoadingState({ message = "Loading...", className = "" }) {
  return (
    <div className={`ln-loading-state ${className}`.trim()} role="status" aria-live="polite">
      <Loader2 className="animate-spin" size={20} />
      <span>{message}</span>
    </div>
  );
}

export function ErrorMessage({
  message = "Something went wrong.",
  onRetry,
  retryLabel = "Retry",
  className = "",
}) {
  return (
    <div className={`ln-error-state ${className}`.trim()} role="alert">
      <div className="ln-error-state__content">
        <AlertCircle size={18} />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="ln-error-state__retry" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}

export const ErrorState = ErrorMessage;

export function EmptyState({
  title,
  message = "No items found.",
  actionLabel,
  onAction,
  icon,
  className = "",
}) {
  return (
    <div className={`ln-empty-state ${className}`.trim()}>
      <div className="ln-empty-state__icon">{icon || <Inbox size={24} />}</div>
      {title && <h3 className="ln-empty-state__title">{title}</h3>}
      <p className="ln-empty-state__message">{message}</p>
      {actionLabel && onAction && (
        <button type="button" className="ln-btn ln-btn--primary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
