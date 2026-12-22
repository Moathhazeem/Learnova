function ProgressBar({ value = 0, label, showPercent = true, className = "" }) {
  const safeVal = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <div className={`progress-details ${className}`.trim()}>
      {(label || showPercent) && (
        <div className="progress-stats">
          <span>
            {showPercent && <strong>{safeVal}%</strong>}{" "}
            {showPercent ? "complete" : ""}
          </span>
          {label && <span>{label}</span>}
        </div>
      )}
      <div
        className="progress-bar-container"
        role="progressbar"
        aria-valuenow={safeVal}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="progress-bar-fill" style={{ width: `${safeVal}%` }} />
      </div>
    </div>
  );
}

export default ProgressBar;
