import { useState, useEffect, useRef, useCallback } from "react";
import { Upload, FileText, Download, CheckCircle2, Clock, X, AlertCircle } from "lucide-react";
import {
  getCourseAssignments,
  submitAssignment,
  downloadSubmissionFile,
} from "../services/api";
import { LoadingState, EmptyState, Toast, Button, TextArea, FormField } from "./index";

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "video/mp4",
  "video/webm",
];
const MAX_BYTES = 25 * 1024 * 1024;

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Student Assignment submission panel with Drag & Drop upload, file preview,
 * status tracking, grade/feedback display, and authorized file downloads.
 */
function AssignmentPanel({ courseId }) {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [selectedFileMap, setSelectedFileMap] = useState({});
  const [previewMap, setPreviewMap] = useState({});
  const [contentMap, setContentMap] = useState({});
  const [dragActiveId, setDragActiveId] = useState(null);
  const [submittingId, setSubmittingId] = useState(null);
  const fileInputRefs = useRef({});

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3500);
  };

  const loadAssignments = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getCourseAssignments(courseId);
      setAssignments(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load assignments.");
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const pickFile = (assignmentId, file) => {
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      showNotice("error", "Unsupported file type. Allowed: images, PDF, MP4, WebM.");
      return;
    }
    if (file.size > MAX_BYTES) {
      showNotice("error", "File size exceeds the 25 MB limit.");
      return;
    }
    setSelectedFileMap((prev) => ({ ...prev, [assignmentId]: file }));
    if (file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setPreviewMap((prev) => ({ ...prev, [assignmentId]: url }));
    } else {
      setPreviewMap((prev) => ({ ...prev, [assignmentId]: null }));
    }
  };

  const clearFile = (assignmentId) => {
    if (previewMap[assignmentId]) {
      URL.revokeObjectURL(previewMap[assignmentId]);
    }
    setSelectedFileMap((prev) => ({ ...prev, [assignmentId]: null }));
    setPreviewMap((prev) => ({ ...prev, [assignmentId]: null }));
  };

  const handleSubmit = async (assignmentId) => {
    const file = selectedFileMap[assignmentId];
    const text = (contentMap[assignmentId] || "").trim();
    if (!file && !text) {
      showNotice("error", "Please attach a file or write submission notes.");
      return;
    }
    const fd = new FormData();
    if (file) fd.append("file", file);
    if (text) fd.append("content", text);

    setSubmittingId(assignmentId);
    try {
      const res = await submitAssignment(assignmentId, fd);
      if (res?.data) {
        setAssignments((prev) =>
          prev.map((a) => (a._id === assignmentId ? { ...a, mySubmission: res.data } : a))
        );
        clearFile(assignmentId);
        setContentMap((prev) => ({ ...prev, [assignmentId]: "" }));
        showNotice("success", res.message || "Assignment submitted!");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Submission failed.");
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading) return <LoadingState message="Loading assignments..." />;
  if (error) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#dc2626" }}>
        <AlertCircle size={18} />
        <span>{error}</span>
      </div>
    );
  }
  if (!assignments.length) {
    return <EmptyState message="No published assignments for this course yet." />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <Toast notice={notice} onClose={() => setNotice(null)} />
      {assignments.map((assignment) => {
        const sub = assignment.mySubmission;
        const pickedFile = selectedFileMap[assignment._id];
        const previewUrl = previewMap[assignment._id];
        const isDragging = dragActiveId === assignment._id;
        const statusColor =
          sub?.status === "graded"
            ? { bg: "#dcfce7", fg: "#15803d", label: "Graded" }
            : sub?.status === "resubmit"
            ? { bg: "#fef3c7", fg: "#b45309", label: "Resubmit Requested" }
            : sub?.status === "submitted"
            ? { bg: "var(--brand-light)", fg: "var(--brand)", label: "Submitted" }
            : { bg: "var(--bg-secondary)", fg: "var(--text-secondary)", label: "Not Submitted" };

        return (
          <div
            key={assignment._id}
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
              padding: "22px",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "10px", marginBottom: "10px" }}>
              <div>
                <h3 style={{ margin: "0 0 4px", fontSize: "1.15rem" }}>{assignment.title}</h3>
                {assignment.dueDate && (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                    <Clock size={14} />
                    <span>Due: {new Date(assignment.dueDate).toLocaleDateString()}</span>
                    <span>• Max Score: {assignment.maxScore || 100}</span>
                  </div>
                )}
              </div>
              <span
                style={{
                  alignSelf: "flex-start",
                  padding: "4px 12px",
                  borderRadius: "9999px",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  background: statusColor.bg,
                  color: statusColor.fg,
                }}
              >
                {statusColor.label}
              </span>
            </div>

            {assignment.description && (
              <p style={{ marginBottom: "16px", fontSize: "0.94rem" }}>{assignment.description}</p>
            )}

            {/* Existing Submission Info */}
            {sub && (
              <div
                style={{
                  background: "var(--bg-secondary)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  padding: "14px",
                  marginBottom: "16px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600, fontSize: "0.88rem", marginBottom: "6px" }}>
                  <CheckCircle2 size={16} color="#16a34a" />
                  <span>
                    Latest Submission ({new Date(sub.submittedAt).toLocaleString()})
                  </span>
                </div>
                {sub.content && <p style={{ margin: "4px 0 8px", fontSize: "0.88rem" }}>{sub.content}</p>}
                {sub.originalFileName && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      downloadSubmissionFile(sub._id, sub.originalFileName).catch(() =>
                        showNotice("error", "Could not download file.")
                      )
                    }
                  >
                    <Download size={14} />
                    <span>{sub.originalFileName} ({formatBytes(sub.fileSize)})</span>
                  </Button>
                )}
                {(sub.score !== undefined || sub.feedback) && (
                  <div style={{ marginTop: "10px", paddingTop: "10px", borderTop: "1px solid var(--border)", fontSize: "0.9rem" }}>
                    {sub.score !== undefined && (
                      <div>
                        <strong>Grade:</strong> {sub.score} / {assignment.maxScore || 100}
                      </div>
                    )}
                    {sub.feedback && (
                      <div style={{ marginTop: "4px", color: "var(--text-secondary)" }}>
                        <strong>Instructor Feedback:</strong> {sub.feedback}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Drag & Drop Upload Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActiveId(assignment._id);
              }}
              onDragLeave={() => setDragActiveId(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActiveId(null);
                pickFile(assignment._id, e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRefs.current[assignment._id]?.click()}
              style={{
                border: `2px dashed ${isDragging ? "var(--brand)" : "var(--border-strong)"}`,
                background: isDragging ? "var(--brand-light)" : "var(--bg-secondary)",
                borderRadius: "var(--radius-md)",
                padding: "20px",
                textAlign: "center",
                cursor: "pointer",
                marginBottom: "12px",
                transition: "all 0.15s ease",
              }}
            >
              <Upload size={22} color="var(--brand)" />
              <div style={{ fontWeight: 600, fontSize: "0.9rem", marginTop: "6px" }}>
                Drag & drop your file here, or click to browse
              </div>
              <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                Allowed: Images, PDF, MP4, WebM (max 25 MB)
              </div>
              <input
                type="file"
                ref={(el) => {
                  fileInputRefs.current[assignment._id] = el;
                }}
                style={{ display: "none" }}
                onChange={(e) => pickFile(assignment._id, e.target.files?.[0])}
              />
            </div>

            {/* File Preview */}
            {pickedFile && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  padding: "10px 12px",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  marginBottom: "12px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={pickedFile.name}
                      style={{ width: "44px", height: "44px", objectFit: "cover", borderRadius: "6px" }}
                    />
                  ) : (
                    <FileText size={22} color="var(--brand)" />
                  )}
                  <div>
                    <div style={{ fontSize: "0.88rem", fontWeight: 600 }}>{pickedFile.name}</div>
                    <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                      {formatBytes(pickedFile.size)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Remove file"
                  onClick={() => clearFile(assignment._id)}
                  style={{ background: "none", border: "none", color: "#dc2626", cursor: "pointer" }}
                >
                  <X size={18} />
                </button>
              </div>
            )}

            <FormField label="Submission Notes (optional)">
              <TextArea
                placeholder="Add summary notes or comments for your instructor..."
                value={contentMap[assignment._id] || ""}
                onChange={(e) =>
                  setContentMap((prev) => ({ ...prev, [assignment._id]: e.target.value }))
                }
                style={{ minHeight: "76px" }}
              />
            </FormField>

            <div style={{ marginTop: "12px" }}>
              <Button
                loading={submittingId === assignment._id}
                onClick={() => handleSubmit(assignment._id)}
              >
                {sub ? "Update Submission" : "Submit Assignment"}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default AssignmentPanel;
