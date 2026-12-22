import { useState, useEffect, useMemo, useCallback } from "react";
import { Download, CheckCircle2, Plus, Pencil, Trash2 } from "lucide-react";
import {
  getInstructorAssignments,
  getInstructorCourses,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  getAssignmentSubmissions,
  gradeSubmission,
  downloadSubmissionFile,
} from "../services/api";
import {
  SearchBar,
  FilterDropdown,
  Modal,
  LoadingState,
  ErrorMessage,
  EmptyState,
  Toast,
  Button,
  TextInput,
  TextArea,
  SelectField,
  FormField,
} from "./index";

const EMPTY_FORM = {
  title: "",
  description: "",
  courseId: "",
  dueDate: "",
  maxScore: 100,
  status: "published",
};

function InstructorSubmissionsView() {
  const [assignments, setAssignments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);

  // Filters
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Assignment Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingForm, setSavingForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [aRes, cRes] = await Promise.all([
        getInstructorAssignments(),
        getInstructorCourses().catch(() => ({ data: [] })),
      ]);
      const list = Array.isArray(aRes?.data) ? aRes.data : [];
      const cList = Array.isArray(cRes?.data) ? cRes.data : [];
      setAssignments(list);
      setCourses(cList);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0]._id);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load assignments.");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!selectedId) {
      setSubmissions([]);
      return;
    }
    let active = true;
    setLoadingSubs(true);
    getAssignmentSubmissions(selectedId)
      .then((res) => {
        if (active) {
          const list = Array.isArray(res?.data) ? res.data : [];
          setSubmissions(list);
          const nextDrafts = {};
          list.forEach((s) => {
            nextDrafts[s._id] = {
              score: s.score ?? "",
              feedback: s.feedback || "",
              status: s.status || "graded",
            };
          });
          setDrafts(nextDrafts);
        }
      })
      .catch(() => {
        if (active) setSubmissions([]);
      })
      .finally(() => {
        if (active) setLoadingSubs(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((a) => {
      if (courseFilter !== "all" && (a.course?._id || a.course) !== courseFilter) return false;
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (q && !(a.title || "").toLowerCase().includes(q) && !(a.course?.title || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [assignments, search, courseFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, courseId: courses[0]?._id || "" });
    setModalOpen(true);
  };

  const openEditModal = (a) => {
    setEditingId(a._id);
    setForm({
      title: a.title || "",
      description: a.description || "",
      courseId: a.course?._id || a.course || "",
      dueDate: a.dueDate ? new Date(a.dueDate).toISOString().slice(0, 10) : "",
      maxScore: a.maxScore || 100,
      status: a.status || "published",
    });
    setModalOpen(true);
  };

  const handleSaveAssignment = async () => {
    if (!form.title.trim() || !form.courseId) {
      showNotice("error", "Title and course are required.");
      return;
    }
    setSavingForm(true);
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        maxScore: Number(form.maxScore) || 100,
      };
      const res = editingId
        ? await updateAssignment(editingId, payload)
        : await createAssignment(payload);
      if (res?.data) {
        if (editingId) {
          setAssignments((prev) =>
            prev.map((a) => (a._id === editingId ? { ...res.data, submissionsCount: a.submissionsCount || 0 } : a))
          );
          showNotice("success", "Assignment updated.");
        } else {
          setAssignments((prev) => [{ ...res.data, submissionsCount: 0 }, ...prev]);
          setSelectedId(res.data._id);
          showNotice("success", "Assignment created.");
        }
        setModalOpen(false);
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not save assignment.");
    } finally {
      setSavingForm(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAssignment(deleteTarget._id);
      setAssignments((prev) => prev.filter((a) => a._id !== deleteTarget._id));
      if (selectedId === deleteTarget._id) setSelectedId(null);
      setDeleteTarget(null);
      showNotice("success", "Assignment deleted.");
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not delete assignment.");
    }
  };

  const handleSaveGrade = async (subId) => {
    const draft = drafts[subId] || {};
    setSavingId(subId);
    try {
      const res = await gradeSubmission(subId, draft);
      if (res?.data) {
        setSubmissions((prev) => prev.map((s) => (s._id === subId ? res.data : s)));
        showNotice("success", "Submission review saved.");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Failed to save grade.");
    } finally {
      setSavingId(null);
    }
  };

  if (loading) return <LoadingState message="Loading your assignments..." />;
  if (error) return <ErrorMessage message={error} onRetry={loadData} />;

  const activeAssignment = assignments.find((a) => a._id === selectedId);
  const courseFilterOpts = [
    { label: "All Courses", value: "all" },
    ...courses.map((c) => ({ label: c.title, value: c._id })),
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <Toast notice={notice} onClose={() => setNotice(null)} />

      {/* Toolbar */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", flex: 1, minWidth: "260px" }}>
          <div style={{ flex: 1, minWidth: "200px", maxWidth: "300px" }}>
            <SearchBar value={search} onChange={setSearch} placeholder="Search assignments..." />
          </div>
          <FilterDropdown label="Course" value={courseFilter} options={courseFilterOpts} onChange={setCourseFilter} />
          <FilterDropdown
            label="Status"
            value={statusFilter}
            options={[
              { label: "All", value: "all" },
              { label: "Published", value: "published" },
              { label: "Draft", value: "draft" },
              { label: "Closed", value: "closed" },
            ]}
            onChange={setStatusFilter}
          />
        </div>
        <Button onClick={openCreateModal} disabled={!courses.length}>
          <Plus size={16} />
          <span>New Assignment</span>
        </Button>
      </div>

      {!assignments.length ? (
        <EmptyState
          title="No assignments yet"
          message={courses.length ? "Create your first assignment to collect student submissions." : "Create a course first before adding assignments."}
          actionLabel={courses.length ? "New Assignment" : undefined}
          onAction={courses.length ? openCreateModal : undefined}
        />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 340px) minmax(0, 1fr)", gap: "20px", alignItems: "start" }}>
          {/* Assignment List */}
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {filteredAssignments.map((a) => {
              const isSelected = a._id === selectedId;
              return (
                <div
                  key={a._id}
                  onClick={() => setSelectedId(a._id)}
                  style={{
                    padding: "14px 16px",
                    borderRadius: "var(--radius-md)",
                    border: `1px solid ${isSelected ? "var(--brand)" : "var(--border)"}`,
                    background: isSelected ? "var(--brand-light)" : "var(--bg-card)",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", alignItems: "flex-start" }}>
                    <div style={{ fontWeight: 600, fontSize: "0.94rem" }}>{a.title}</div>
                    <span style={{ fontSize: "0.72rem", fontWeight: 600, textTransform: "capitalize", color: "var(--brand)" }}>
                      {a.status}
                    </span>
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: "4px" }}>
                    {a.course?.title || "Course"} • {a.submissionsCount || 0} submissions
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "4px" }}>
                    Assigned: {new Date(a.createdAt).toLocaleDateString()}
                    {a.dueDate && ` • Due: ${new Date(a.dueDate).toLocaleDateString()}`}
                  </div>
                  <div style={{ display: "flex", gap: "8px", marginTop: "10px" }} onClick={(e) => e.stopPropagation()}>
                    <Button size="sm" variant="ghost" onClick={() => openEditModal(a)}>
                      <Pencil size={13} /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(a)}>
                      <Trash2 size={13} color="#dc2626" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Submissions Pane */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {activeAssignment && (
              <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "18px" }}>
                <h2 style={{ margin: "0 0 6px", fontSize: "1.2rem" }}>{activeAssignment.title}</h2>
                {activeAssignment.description && <p style={{ margin: "0 0 8px", fontSize: "0.9rem" }}>{activeAssignment.description}</p>}
                <p style={{ margin: 0, fontSize: "0.86rem" }}>
                  Max Score: <strong>{activeAssignment.maxScore || 100}</strong>
                  {activeAssignment.dueDate && ` • Due ${new Date(activeAssignment.dueDate).toLocaleDateString()}`}
                </p>
              </div>
            )}

            {loadingSubs ? (
              <LoadingState message="Loading student submissions..." />
            ) : submissions.length === 0 ? (
              <EmptyState message="No student submissions for this assignment yet." />
            ) : (
              submissions.map((sub) => {
                const draft = drafts[sub._id] || { score: "", feedback: "", status: "graded" };
                const studentName =
                  `${sub.student?.firstName || ""} ${sub.student?.lastName || ""}`.trim() ||
                  sub.student?.email ||
                  "Student";

                return (
                  <div
                    key={sub._id}
                    style={{
                      background: "var(--bg-card)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-lg)",
                      padding: "18px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "8px" }}>
                      <div>
                        <strong>{studentName}</strong>
                        <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                          {sub.student?.email} • Submitted {new Date(sub.submittedAt).toLocaleString()}
                        </div>
                      </div>
                      <span style={{ fontSize: "0.8rem", fontWeight: 600, color: sub.status === "graded" ? "#15803d" : "var(--brand)" }}>
                        {sub.status}
                      </span>
                    </div>

                    {sub.content && <p style={{ margin: 0, fontSize: "0.9rem" }}>{sub.content}</p>}

                    {sub.originalFileName && (
                      <div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            downloadSubmissionFile(sub._id, sub.originalFileName).catch(() =>
                              showNotice("error", "Could not download submission file.")
                            )
                          }
                        >
                          <Download size={14} />
                          <span>Download {sub.originalFileName}</span>
                        </Button>
                      </div>
                    )}

                    <div style={{ display: "grid", gridTemplateColumns: "140px 180px", gap: "10px" }}>
                      <FormField label={`Score (/ ${activeAssignment?.maxScore || 100})`}>
                        <TextInput
                          type="number"
                          min={0}
                          max={activeAssignment?.maxScore || 100}
                          value={draft.score}
                          onChange={(e) => setDrafts((p) => ({ ...p, [sub._id]: { ...draft, score: e.target.value } }))}
                        />
                      </FormField>
                      <FormField label="Status">
                        <SelectField
                          value={draft.status}
                          options={[
                            { label: "Graded", value: "graded" },
                            { label: "Submitted", value: "submitted" },
                            { label: "Resubmit", value: "resubmit" },
                          ]}
                          onChange={(e) => setDrafts((p) => ({ ...p, [sub._id]: { ...draft, status: e.target.value } }))}
                        />
                      </FormField>
                    </div>

                    <FormField label="Feedback">
                      <TextArea
                        placeholder="Add constructive feedback..."
                        value={draft.feedback}
                        onChange={(e) => setDrafts((p) => ({ ...p, [sub._id]: { ...draft, feedback: e.target.value } }))}
                        style={{ minHeight: "68px" }}
                      />
                    </FormField>

                    <div>
                      <Button size="sm" loading={savingId === sub._id} onClick={() => handleSaveGrade(sub._id)}>
                        <CheckCircle2 size={15} />
                        <span>Save Review & Grade</span>
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Assignment Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Assignment" : "Create Assignment"}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button loading={savingForm} onClick={handleSaveAssignment}>
              {editingId ? "Save Changes" : "Create Assignment"}
            </Button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <FormField label="Assignment Title" required>
            <TextInput value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
          </FormField>
          <FormField label="Course" required>
            <SelectField
              value={form.courseId}
              options={courses.map((c) => ({ label: c.title, value: c._id }))}
              onChange={(e) => setForm((p) => ({ ...p, courseId: e.target.value }))}
            />
          </FormField>
          <FormField label="Description & Instructions">
            <TextArea value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
          </FormField>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
            <FormField label="Due Date">
              <TextInput type="date" value={form.dueDate} onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))} />
            </FormField>
            <FormField label="Max Score">
              <TextInput type="number" min={1} value={form.maxScore} onChange={(e) => setForm((p) => ({ ...p, maxScore: e.target.value }))} />
            </FormField>
            <FormField label="Status">
              <SelectField
                value={form.status}
                options={[
                  { label: "Published", value: "published" },
                  { label: "Draft", value: "draft" },
                  { label: "Closed", value: "closed" },
                ]}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
              />
            </FormField>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Assignment"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={confirmDelete}>Delete</Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Delete <strong>{deleteTarget?.title}</strong> and all associated submissions?
        </p>
      </Modal>
    </div>
  );
}

export default InstructorSubmissionsView;
