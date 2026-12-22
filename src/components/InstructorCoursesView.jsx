import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Users,
  BookOpen,
  Star,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  getInstructorCourses,
  createCourse,
  updateCourse,
  togglePublishCourse,
  deleteCourse,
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
  FormField,
  TextInput,
  TextArea,
  SelectField,
  resolveImageUrl,
} from "./index";

const CATEGORIES = [
  "Healthcare",
  "Computer Science",
  "Data Science",
  "Artificial Intelligence",
  "Business",
  "Marketing",
  "Graphic Design",
  "Web Development",
  "Game Development",
  "Mobile Development",
  "UI/UX Design",
  "3D Modeling & Animation",
  "Photography & Videography",
];

const LEVELS = ["Beginner", "Intermediate", "Advanced"];
const LESSON_TYPES = [
  { label: "Video", value: "video" },
  { label: "Reading", value: "reading" },
  { label: "Assignment", value: "assignment" },
  { label: "Additional Resource", value: "resource" },
];

const EMPTY_FORM = {
  title: "",
  subtitle: "",
  description: "",
  category: "Computer Science",
  level: "Beginner",
  price: 0,
  duration: "4h 00m",
  languages: "English",
  whatYouWillLearn: "",
  requirements: "",
  sections: [],
  imageFile: null,
  imagePreview: "",
  isPublished: false,
};

function InstructorCoursesView() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3500);
  };

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getInstructorCourses();
      setCourses(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load your courses.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      const isPub = c.isPublished !== false && c.status !== "draft";
      if (statusFilter === "published" && !isPub) return false;
      if (statusFilter === "draft" && isPub) return false;
      if (q && !(c.title || "").toLowerCase().includes(q) && !(c.category || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [courses, search, statusFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (course) => {
    setEditingId(course._id);
    setForm({
      title: course.title || "",
      subtitle: course.subtitle || "",
      description: course.description || "",
      category: course.category || "Computer Science",
      level: course.level || "Beginner",
      price: course.price ?? 0,
      duration: course.duration || "4h 00m",
      languages: "English",
      whatYouWillLearn: (course.whatYouWillLearn || []).join("\n"),
      requirements: (course.requirements || []).join("\n"),
      sections: (course.sections || []).map((s) => ({
        _id: s._id,
        title: s.title || "",
        description: s.description || "",
        lessons: (s.lessons || []).map((l) => ({
          _id: l._id,
          title: l.title || "",
          type: l.type || "video",
          duration: l.duration || "5:00",
          videoUrl: l.videoUrl || "",
          resourceUrl: l.resourceUrl || "",
          content: l.content || "",
        })),
      })),
      imageFile: null,
      imagePreview: course.image ? resolveImageUrl(course.image) : "",
      isPublished: course.isPublished !== false && course.status !== "draft",
    });
    setModalOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setForm((prev) => ({
      ...prev,
      imageFile: file,
      imagePreview: URL.createObjectURL(file),
    }));
  };

  // Curriculum Builder Handlers
  const addSection = () => {
    setForm((prev) => ({
      ...prev,
      sections: [...prev.sections, { title: `Section ${prev.sections.length + 1}`, description: "", lessons: [] }],
    }));
  };

  const updateSectionField = (sIdx, field, val) => {
    setForm((prev) => {
      const next = [...prev.sections];
      next[sIdx] = { ...next[sIdx], [field]: val };
      return { ...prev, sections: next };
    });
  };

  const removeSection = (sIdx) => {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== sIdx),
    }));
  };

  const addLesson = (sIdx) => {
    setForm((prev) => {
      const next = [...prev.sections];
      next[sIdx] = {
        ...next[sIdx],
        lessons: [
          ...(next[sIdx].lessons || []),
          { title: "New Lesson", type: "video", duration: "5:00", videoUrl: "", resourceUrl: "", content: "" },
        ],
      };
      return { ...prev, sections: next };
    });
  };

  const updateLessonField = (sIdx, lIdx, field, val) => {
    setForm((prev) => {
      const next = [...prev.sections];
      const lessons = [...next[sIdx].lessons];
      lessons[lIdx] = { ...lessons[lIdx], [field]: val };
      next[sIdx] = { ...next[sIdx], lessons };
      return { ...prev, sections: next };
    });
  };

  const removeLesson = (sIdx, lIdx) => {
    setForm((prev) => {
      const next = [...prev.sections];
      next[sIdx] = {
        ...next[sIdx],
        lessons: next[sIdx].lessons.filter((_, i) => i !== lIdx),
      };
      return { ...prev, sections: next };
    });
  };

  const moveLesson = (sIdx, lIdx, direction) => {
    setForm((prev) => {
      const next = [...prev.sections];
      const lessons = [...next[sIdx].lessons];
      const targetIdx = lIdx + direction;
      if (targetIdx < 0 || targetIdx >= lessons.length) return prev;
      [lessons[lIdx], lessons[targetIdx]] = [lessons[targetIdx], lessons[lIdx]];
      next[sIdx] = { ...next[sIdx], lessons };
      return { ...prev, sections: next };
    });
  };

  const handleSave = async (publishFlag) => {
    if (!form.title.trim()) {
      showNotice("error", "Course title is required.");
      return;
    }
    const fd = new FormData();
    fd.append("title", form.title.trim());
    fd.append("subtitle", form.subtitle.trim());
    fd.append("description", form.description.trim());
    fd.append("category", form.category);
    fd.append("level", form.level);
    fd.append("price", String(Math.max(0, Number(form.price) || 0)));
    fd.append("duration", form.duration.trim() || "1h 00m");
    fd.append("isPublished", String(publishFlag));
    fd.append("status", publishFlag ? "published" : "draft");
    fd.append(
      "whatYouWillLearn",
      JSON.stringify(
        form.whatYouWillLearn
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );
    fd.append(
      "requirements",
      JSON.stringify(
        form.requirements
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );
    fd.append("sections", JSON.stringify(form.sections));
    if (form.imageFile) {
      fd.append("image", form.imageFile);
    }

    setSaving(true);
    try {
      const res = editingId ? await updateCourse(editingId, fd) : await createCourse(fd);
      if (res?.data) {
        if (editingId) {
          setCourses((prev) => prev.map((c) => (c._id === editingId ? res.data : c)));
          showNotice("success", publishFlag ? "Course updated & published!" : "Course saved as draft.");
        } else {
          setCourses((prev) => [res.data, ...prev]);
          showNotice("success", publishFlag ? "Course created & published!" : "Draft course created.");
        }
        setModalOpen(false);
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Failed to save course.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (course) => {
    const nextState = !(course.isPublished !== false && course.status !== "draft");
    try {
      const res = await togglePublishCourse(course._id, nextState);
      if (res?.data) {
        setCourses((prev) => prev.map((c) => (c._id === course._id ? res.data : c)));
        showNotice("success", nextState ? "Course published." : "Course moved to drafts.");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not update course status.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCourse(deleteTarget._id);
      setCourses((prev) => prev.filter((c) => c._id !== deleteTarget._id));
      showNotice("success", "Course deleted.");
      setDeleteTarget(null);
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not delete course.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <Toast notice={notice} onClose={() => setNotice(null)} />

      {/* Toolbar */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", flex: 1, minWidth: "240px" }}>
          <div style={{ flex: 1, minWidth: "220px", maxWidth: "360px" }}>
            <SearchBar value={search} onChange={setSearch} placeholder="Search my courses..." />
          </div>
          <FilterDropdown
            label="Status"
            value={statusFilter}
            options={[
              { label: "All Courses", value: "all" },
              { label: "Published", value: "published" },
              { label: "Unpublished / Draft", value: "draft" },
            ]}
            onChange={setStatusFilter}
          />
        </div>
        <Button onClick={openCreateModal}>
          <Plus size={16} />
          <span>Create Course</span>
        </Button>
      </div>

      {/* Course List */}
      {loading ? (
        <LoadingState message="Loading your courses..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={loadCourses} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No courses found"
          message={courses.length === 0 ? "Create your first course to start teaching on Learnova." : "No courses match your current filters."}
          actionLabel="Create Course"
          onAction={openCreateModal}
        />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "18px" }}>
          {filtered.map((course) => {
            const isPub = course.isPublished !== false && course.status !== "draft";
            const lessonCount = (course.sections || []).reduce((sum, s) => sum + (s.lessons?.length || 0), 0);

            return (
              <article
                key={course._id}
                style={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-lg)",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div style={{ position: "relative" }}>
                  <img
                    src={resolveImageUrl(course.image)}
                    alt={course.title}
                    style={{ width: "100%", height: "160px", objectFit: "cover", display: "block" }}
                  />
                  <span
                    style={{
                      position: "absolute",
                      top: "10px",
                      insetInlineStart: "10px",
                      padding: "3px 10px",
                      borderRadius: "9999px",
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      background: isPub ? "#dcfce7" : "#fef3c7",
                      color: isPub ? "#15803d" : "#b45309",
                    }}
                  >
                    {isPub ? "Published" : "Draft"}
                  </span>
                </div>

                <div style={{ padding: "16px", flex: 1, display: "flex", flexDirection: "column", gap: "10px" }}>
                  <h3 style={{ margin: 0, fontSize: "1.05rem" }}>{course.title}</h3>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", fontSize: "0.84rem", color: "var(--text-secondary)" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                      <Users size={14} /> {course.studentsCount || 0}
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                      <BookOpen size={14} /> {lessonCount} lessons
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                      <Star size={14} fill="#ffc107" stroke="#ffc107" /> {Number(course.rating || 0).toFixed(1)}
                    </span>
                    <strong>${course.price ?? 0}</strong>
                  </div>

                  <div style={{ marginTop: "auto", paddingTop: "10px", borderTop: "1px solid var(--border)", display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    <Button variant="secondary" size="sm" onClick={() => openEditModal(course)}>
                      <Pencil size={14} />
                      <span>Edit</span>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleTogglePublish(course)}>
                      {isPub ? <EyeOff size={14} /> : <Eye size={14} />}
                      <span>{isPub ? "Unpublish" : "Publish"}</span>
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => setDeleteTarget(course)}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Course Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Course & Curriculum" : "Create New Course"}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="secondary" loading={saving} onClick={() => handleSave(false)}>
              Save as Draft
            </Button>
            <Button variant="primary" loading={saving} onClick={() => handleSave(true)}>
              Publish Course
            </Button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <FormField label="Course Title" required>
            <TextInput
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., Full-Stack React & Node.js"
            />
          </FormField>

          <FormField label="Subtitle">
            <TextInput
              value={form.subtitle}
              onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
              placeholder="Short one-line value proposition"
            />
          </FormField>

          <FormField label="Description">
            <TextArea
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe what students will build and achieve..."
            />
          </FormField>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px" }}>
            <FormField label="Category">
              <SelectField
                value={form.category}
                options={CATEGORIES}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              />
            </FormField>
            <FormField label="Difficulty">
              <SelectField
                value={form.level}
                options={LEVELS}
                onChange={(e) => setForm((p) => ({ ...p, level: e.target.value }))}
              />
            </FormField>
            <FormField label="Price (USD)">
              <TextInput
                type="number"
                min={0}
                value={form.price}
                onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
              />
            </FormField>
            <FormField label="Duration">
              <TextInput
                value={form.duration}
                onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))}
                placeholder="6h 30m"
              />
            </FormField>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
            <FormField label="Course Thumbnail">
              <input type="file" accept="image/*" onChange={handleFileChange} />
              {form.imagePreview && (
                <img
                  src={form.imagePreview}
                  alt="Thumbnail preview"
                  style={{ width: "100%", height: "110px", objectFit: "cover", borderRadius: "8px", marginTop: "6px" }}
                />
              )}
            </FormField>
            <FormField label="Languages">
              <TextInput
                value={form.languages}
                onChange={(e) => setForm((p) => ({ ...p, languages: e.target.value }))}
                placeholder="English, Arabic"
              />
            </FormField>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
            <FormField label="Learning Outcomes (one per line)">
              <TextArea
                value={form.whatYouWillLearn}
                onChange={(e) => setForm((p) => ({ ...p, whatYouWillLearn: e.target.value }))}
                style={{ minHeight: "82px" }}
              />
            </FormField>
            <FormField label="Requirements (one per line)">
              <TextArea
                value={form.requirements}
                onChange={(e) => setForm((p) => ({ ...p, requirements: e.target.value }))}
                style={{ minHeight: "82px" }}
              />
            </FormField>
          </div>

          {/* Curriculum Builder */}
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
              <h3 style={{ margin: 0, fontSize: "1.05rem" }}>Curriculum Builder ({form.sections.length} sections)</h3>
              <Button size="sm" variant="secondary" onClick={addSection}>
                <Plus size={14} />
                <span>Add Section</span>
              </Button>
            </div>

            {form.sections.length === 0 ? (
              <EmptyState message="No sections yet. Click Add Section to build your course curriculum." />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {form.sections.map((sec, sIdx) => (
                  <div
                    key={sIdx}
                    style={{
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-md)",
                      padding: "12px",
                      background: "var(--bg-secondary)",
                    }}
                  >
                    <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "10px" }}>
                      <TextInput
                        value={sec.title}
                        onChange={(e) => updateSectionField(sIdx, "title", e.target.value)}
                        placeholder="Section title"
                      />
                      <Button size="sm" variant="ghost" onClick={() => addLesson(sIdx)}>
                        <Plus size={14} />
                        <span>Lesson</span>
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => removeSection(sIdx)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {(sec.lessons || []).map((les, lIdx) => (
                        <div
                          key={lIdx}
                          style={{
                            background: "var(--bg-card)",
                            border: "1px solid var(--border)",
                            borderRadius: "var(--radius-sm)",
                            padding: "10px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "8px",
                          }}
                        >
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 140px 85px auto", gap: "8px", alignItems: "center" }}>
                            <TextInput
                              value={les.title}
                              onChange={(e) => updateLessonField(sIdx, lIdx, "title", e.target.value)}
                              placeholder="Lesson title"
                            />
                            <SelectField
                              value={les.type}
                              options={LESSON_TYPES}
                              onChange={(e) => updateLessonField(sIdx, lIdx, "type", e.target.value)}
                            />
                            <TextInput
                              value={les.duration}
                              onChange={(e) => updateLessonField(sIdx, lIdx, "duration", e.target.value)}
                              placeholder="5:00"
                            />
                            <div style={{ display: "flex", gap: "4px" }}>
                              <button type="button" onClick={() => moveLesson(sIdx, lIdx, -1)} aria-label="Move lesson up" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)" }}>
                                <ArrowUp size={15} />
                              </button>
                              <button type="button" onClick={() => moveLesson(sIdx, lIdx, 1)} aria-label="Move lesson down" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)" }}>
                                <ArrowDown size={15} />
                              </button>
                              <button type="button" onClick={() => removeLesson(sIdx, lIdx)} aria-label="Delete lesson" style={{ background: "none", border: "none", cursor: "pointer", color: "#dc2626" }}>
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>

                          {les.type === "video" && (
                            <TextInput
                              value={les.videoUrl || ""}
                              onChange={(e) => updateLessonField(sIdx, lIdx, "videoUrl", e.target.value)}
                              placeholder="Video URL (e.g., /video/demo.mp4)"
                            />
                          )}
                          {les.type === "resource" && (
                            <TextInput
                              value={les.resourceUrl || ""}
                              onChange={(e) => updateLessonField(sIdx, lIdx, "resourceUrl", e.target.value)}
                              placeholder="Resource file URL (e.g., /file/guide.pdf)"
                            />
                          )}
                          {(les.type === "reading" || les.type === "assignment" || les.type === "resource") && (
                            <TextArea
                              value={les.content || ""}
                              onChange={(e) => updateLessonField(sIdx, lIdx, "content", e.target.value)}
                              placeholder="Lesson content, reading markdown (## headings, - lists), or description..."
                              style={{ minHeight: "56px" }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Course"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={deleting} onClick={confirmDelete}>
              Delete Permanently
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Are you sure you want to delete <strong>{deleteTarget?.title}</strong>? This action cannot be undone.
        </p>
      </Modal>
    </div>
  );
}

export default InstructorCoursesView;
