import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  Circle,
  BookOpen,
  FileText,
  Download,
  VideoOff,
  Trash2,
  ClipboardList,
  Pencil,
  ExternalLink,
} from "lucide-react";
import {
  getCourseById,
  getCourseEnrollment,
  toggleLessonComplete,
  getLessonNotes,
  createLessonNote,
  updateLessonNote,
  deleteLessonNote,
  getLessonQuestions,
  createLessonQuestion,
  answerLessonQuestion,
} from "../services/api";
import {
  Breadcrumbs,
  ProgressBar,
  LoadingState,
  ErrorMessage,
  EmptyState,
  Toast,
  Button,
  TextInput,
  TextArea,
  FormField,
  resolveImageUrl,
} from "../components";
import AssignmentPanel from "../components/AssignmentPanel";
import "./Course_start.css";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function ReadingContent({ text }) {
  const blocks = (text || "")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (!blocks.length) {
    return (
      <p>
        Read through the key concepts for this lesson and mark it complete when ready.
      </p>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      {blocks.map((block, idx) => {
        if (block.startsWith("## ")) {
          return (
            <h3 key={idx} style={{ fontSize: "1.15rem", margin: "4px 0 0" }}>
              {block.slice(3)}
            </h3>
          );
        }
        if (block.startsWith("# ")) {
          return (
            <h2 key={idx} style={{ fontSize: "1.3rem", margin: "4px 0 0" }}>
              {block.slice(2)}
            </h2>
          );
        }
        const lines = block.split("\n");
        if (lines.every((l) => l.trim().startsWith("- "))) {
          return (
            <ul key={idx} style={{ paddingInlineStart: "22px", margin: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
              {lines.map((l, li) => (
                <li key={li} style={{ color: "var(--text-secondary)" }}>
                  {l.trim().slice(2)}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx} style={{ margin: 0, whiteSpace: "pre-line" }}>
            {block}
          </p>
        );
      })}
    </div>
  );
}

function Course_start() {
  const { courseId: paramCourseId, lessonId: paramLessonId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const resolvedCourseId =
    paramCourseId || location.state?.course?._id || location.state?.courseId;

  const [course, setCourse] = useState(location.state?.course || null);
  const [enrollment, setEnrollment] = useState(null);
  const [loading, setLoading] = useState(Boolean(resolvedCourseId));
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [openSections, setOpenSections] = useState({ 0: true });
  const [activeTab, setActiveTab] = useState("overview");
  const [togglingComplete, setTogglingComplete] = useState(false);

  // Video Player state
  const videoRef = useRef(null);
  const playerWrapRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [autoplayNext, setAutoplayNext] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoError, setVideoError] = useState(false);

  // Notes & Q&A state
  const [notes, setNotes] = useState([]);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteText, setEditingNoteText] = useState("");

  const [questions, setQuestions] = useState([]);
  const [qTitle, setQTitle] = useState("");
  const [qBody, setQBody] = useState("");
  const [savingQ, setSavingQ] = useState(false);
  const [answeringId, setAnsweringId] = useState(null);
  const [answerText, setAnswerText] = useState("");

  const showNotice = useCallback((type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3000);
  }, []);

  const loadCourseData = useCallback(async () => {
    if (!resolvedCourseId) {
      setLoading(false);
      setError("No course specified. Please open a course from My Learning or Explore.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [cRes, eRes] = await Promise.all([
        getCourseById(resolvedCourseId),
        getCourseEnrollment(resolvedCourseId).catch(() => ({ data: null })),
      ]);
      if (cRes?.data) {
        setCourse(cRes.data);
      }
      setEnrollment(eRes?.data || null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load course player.");
    } finally {
      setLoading(false);
    }
  }, [resolvedCourseId]);

  useEffect(() => {
    loadCourseData();
  }, [loadCourseData]);

  // Flatten lessons across sections for easy prev/next navigation
  const flatLessons = useMemo(() => {
    const list = [];
    (course?.sections || []).forEach((sec, sIdx) => {
      (sec.lessons || []).forEach((les, lIdx) => {
        list.push({
          ...les,
          key: String(les._id || `${sIdx}-${lIdx}`),
          sectionIndex: sIdx,
          sectionTitle: sec.title,
        });
      });
    });
    return list;
  }, [course]);

  const courseResources = useMemo(
    () => flatLessons.filter((l) => Boolean(l.resourceUrl)),
    [flatLessons]
  );

  const currentIndex = useMemo(() => {
    if (!flatLessons.length) return -1;
    if (paramLessonId) {
      const found = flatLessons.findIndex(
        (l) => l.key === String(paramLessonId) || String(l._id) === String(paramLessonId)
      );
      if (found >= 0) return found;
    }
    return 0;
  }, [flatLessons, paramLessonId]);

  const activeLesson = currentIndex >= 0 ? flatLessons[currentIndex] : null;
  const activeLessonId = activeLesson?.key || null;

  const completedSet = useMemo(() => {
    return new Set((enrollment?.completedLessons || []).map((id) => String(id)));
  }, [enrollment]);

  const isCurrentCompleted = activeLessonId ? completedSet.has(activeLessonId) : false;
  const completedCount = flatLessons.filter((l) => completedSet.has(l.key)).length;
  const progressPct =
    enrollment?.progressPercentage ??
    (flatLessons.length > 0 ? Math.round((completedCount / flatLessons.length) * 100) : 0);

  // Load Notes & Q&A whenever active lesson changes
  useEffect(() => {
    if (!resolvedCourseId || !activeLessonId) return;
    let active = true;
    getLessonNotes(resolvedCourseId, activeLessonId)
      .then((res) => {
        if (active) setNotes(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => {
        if (active) setNotes([]);
      });
    getLessonQuestions(resolvedCourseId, activeLessonId)
      .then((res) => {
        if (active) setQuestions(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => {
        if (active) setQuestions([]);
      });
    return () => {
      active = false;
    };
  }, [resolvedCourseId, activeLessonId]);

  const resetVideoState = () => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setVideoError(false);
  };

  const goToLesson = (lesson) => {
    if (!lesson || !course?._id) return;
    resetVideoState();
    setOpenSections((prev) => ({ ...prev, [lesson.sectionIndex]: true }));
    navigate(`/learn/${course._id}/${lesson.key}`, { state: { course } });
  };

  const handleToggleComplete = async (forceValue) => {
    if (!course?._id || !activeLessonId) return;
    setTogglingComplete(true);
    try {
      const target = typeof forceValue === "boolean" ? forceValue : !isCurrentCompleted;
      const res = await toggleLessonComplete(course._id, activeLessonId, target);
      if (res?.data) {
        setEnrollment(res.data);
        showNotice("success", target ? "Lesson marked as complete!" : "Lesson marked incomplete.");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not update lesson progress.");
    } finally {
      setTogglingComplete(false);
    }
  };

  // Video Controls
  const handlePlayPause = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setPlaying(true)).catch(() => setVideoError(true));
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const handleSeek = (e) => {
    const v = videoRef.current;
    const next = Number(e.target.value);
    if (v) v.currentTime = next;
    setCurrentTime(next);
  };

  const handleVolumeChange = (e) => {
    const next = Number(e.target.value);
    setVolume(next);
    setMuted(next === 0);
    if (videoRef.current) {
      videoRef.current.volume = next;
      videoRef.current.muted = next === 0;
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
  };

  const handleSpeedChange = (nextSpeed) => {
    setSpeed(nextSpeed);
    if (videoRef.current) videoRef.current.playbackRate = nextSpeed;
  };

  const handleToggleFullscreen = () => {
    const el = playerWrapRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const handleVideoEnded = async () => {
    setPlaying(false);
    if (!isCurrentCompleted) {
      await handleToggleComplete(true);
    }
    if (autoplayNext && currentIndex < flatLessons.length - 1) {
      goToLesson(flatLessons[currentIndex + 1]);
    }
  };

  // Notes handlers
  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim() || !course?._id || !activeLessonId) return;
    setSavingNote(true);
    try {
      const res = await createLessonNote(course._id, activeLessonId, {
        content: noteText.trim(),
        timestampSeconds: Math.floor(currentTime),
      });
      if (res?.data) {
        setNotes((prev) => [res.data, ...prev]);
        setNoteText("");
        showNotice("success", "Note saved.");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Failed to save note.");
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    try {
      await deleteLessonNote(noteId);
      setNotes((prev) => prev.filter((n) => n._id !== noteId));
      showNotice("success", "Note deleted.");
    } catch {
      showNotice("error", "Could not delete note.");
    }
  };

  const handleSaveEditedNote = async (noteId) => {
    if (!editingNoteText.trim()) return;
    try {
      const res = await updateLessonNote(noteId, { content: editingNoteText.trim() });
      if (res?.data) {
        setNotes((prev) => prev.map((n) => (n._id === noteId ? res.data : n)));
        setEditingNoteId(null);
        setEditingNoteText("");
        showNotice("success", "Note updated.");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not update note.");
    }
  };

  // Q&A handlers
  const handleAskQuestion = async (e) => {
    e.preventDefault();
    if (!qTitle.trim() || !qBody.trim() || !course?._id || !activeLessonId) return;
    setSavingQ(true);
    try {
      const res = await createLessonQuestion(course._id, activeLessonId, {
        title: qTitle.trim(),
        body: qBody.trim(),
      });
      if (res?.data) {
        setQuestions((prev) => [res.data, ...prev]);
        setQTitle("");
        setQBody("");
        showNotice("success", "Question posted.");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Failed to post question.");
    } finally {
      setSavingQ(false);
    }
  };

  const handleAnswer = async (questionId) => {
    if (!answerText.trim()) return;
    try {
      const res = await answerLessonQuestion(questionId, { body: answerText.trim() });
      if (res?.data) {
        setQuestions((prev) => prev.map((q) => (q._id === questionId ? res.data : q)));
        setAnswerText("");
        setAnsweringId(null);
        showNotice("success", "Answer posted.");
      }
    } catch {
      showNotice("error", "Failed to post answer.");
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: "1200px", margin: "40px auto", padding: "0 20px" }}>
        <LoadingState message="Loading course player..." />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div style={{ maxWidth: "900px", margin: "40px auto", padding: "0 20px" }}>
        <ErrorMessage
          message={error || "Course not found."}
          onRetry={resolvedCourseId ? loadCourseData : () => navigate("/my-learning")}
          retryLabel={resolvedCourseId ? "Retry" : "Go to My Learning"}
        />
      </div>
    );
  }

  const videoSrc = activeLesson?.videoUrl ? resolveImageUrl(activeLesson.videoUrl, "") : "";
  const resourceSrc = activeLesson?.resourceUrl ? resolveImageUrl(activeLesson.resourceUrl, "") : "";
  const prevLesson = currentIndex > 0 ? flatLessons[currentIndex - 1] : null;
  const nextLesson = currentIndex < flatLessons.length - 1 ? flatLessons[currentIndex + 1] : null;

  return (
    <div style={{ maxWidth: "1440px", margin: "20px auto", padding: "0 16px 56px" }}>
      <Toast notice={notice} onClose={() => setNotice(null)} />

      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "My Learning", to: "/my-learning" },
          { label: course.title, to: `/courses/${course._id}` },
          { label: activeLesson?.title || "Lesson" },
        ]}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(280px, 340px) minmax(0, 1fr)",
          gap: "22px",
          alignItems: "start",
        }}
      >
        {/* LEFT SIDEBAR: Curriculum & Progress */}
        <aside
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            overflow: "hidden",
            position: "sticky",
            top: "84px",
            maxHeight: "calc(100vh - 104px)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ padding: "16px", borderBottom: "1px solid var(--border)" }}>
            <h2 style={{ fontSize: "1rem", marginBottom: "8px" }}>{course.title}</h2>
            <ProgressBar
              value={progressPct}
              label={`${completedCount}/${flatLessons.length} lessons`}
            />
          </div>

          <div style={{ overflowY: "auto", flex: 1 }}>
            {(course.sections || []).map((section, sIdx) => {
              const isOpen = Boolean(openSections[sIdx]);
              return (
                <div key={section._id || sIdx} style={{ borderBottom: "1px solid var(--border)" }}>
                  <button
                    type="button"
                    onClick={() => setOpenSections((prev) => ({ ...prev, [sIdx]: !prev[sIdx] }))}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "12px 14px",
                      background: "var(--bg-secondary)",
                      border: "none",
                      color: "var(--text-primary)",
                      fontWeight: 600,
                      fontSize: "0.88rem",
                      textAlign: "start",
                      cursor: "pointer",
                    }}
                  >
                    <span>
                      {sIdx + 1}. {section.title}
                    </span>
                    <ChevronDown
                      size={16}
                      style={{ transform: isOpen ? "rotate(180deg)" : "none", flexShrink: 0 }}
                    />
                  </button>

                  {isOpen && (
                    <div>
                      {(section.lessons || []).map((lesson, lIdx) => {
                        const key = String(lesson._id || `${sIdx}-${lIdx}`);
                        const isActive = key === activeLessonId;
                        const done = completedSet.has(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              goToLesson({ ...lesson, key, sectionIndex: sIdx })
                            }
                            style={{
                              width: "100%",
                              display: "flex",
                              alignItems: "flex-start",
                              gap: "10px",
                              padding: "11px 14px",
                              background: isActive ? "var(--brand-light)" : "transparent",
                              border: "none",
                              borderInlineStart: isActive
                                ? "3px solid var(--brand)"
                                : "3px solid transparent",
                              color: isActive ? "var(--brand)" : "var(--text-primary)",
                              textAlign: "start",
                              cursor: "pointer",
                              fontSize: "0.86rem",
                            }}
                          >
                            {done ? (
                              <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: "2px" }} />
                            ) : (
                              <Circle size={16} color="var(--text-muted)" style={{ flexShrink: 0, marginTop: "2px" }} />
                            )}
                            <span style={{ flex: 1, fontWeight: isActive ? 600 : 400 }}>
                              {lesson.title}
                            </span>
                            <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                              {lesson.duration || "5:00"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          {!activeLesson ? (
            <EmptyState
              title="No lessons available yet"
              message="The instructor hasn't published lessons for this course yet."
              actionLabel="Back to Course"
              onAction={() => navigate(`/courses/${course._id}`)}
            />
          ) : (
            <>
              {/* Media / Content Area */}
              {activeLesson.type === "video" && (
                <div
                  ref={playerWrapRef}
                  style={{
                    background: "#0f172a",
                    borderRadius: "var(--radius-lg)",
                    overflow: "hidden",
                    border: "1px solid var(--border)",
                  }}
                >
                  {videoSrc && !videoError ? (
                    <>
                      <video
                        ref={videoRef}
                        src={videoSrc}
                        style={{ width: "100%", maxHeight: "480px", display: "block", background: "#000" }}
                        onClick={handlePlayPause}
                        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
                        onEnded={handleVideoEnded}
                        onError={() => setVideoError(true)}
                      />
                      {/* Controls Bar */}
                      <div
                        style={{
                          padding: "10px 14px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "8px",
                          background: "#0f172a",
                          color: "#f8fafc",
                        }}
                      >
                        <input
                          type="range"
                          min={0}
                          max={duration || 0}
                          step={0.1}
                          value={currentTime}
                          onChange={handleSeek}
                          aria-label="Video progress"
                          style={{ width: "100%", accentColor: "#0789E5" }}
                        />
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: "10px",
                            fontSize: "0.84rem",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <button
                              type="button"
                              onClick={handlePlayPause}
                              aria-label={playing ? "Pause" : "Play"}
                              style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}
                            >
                              {playing ? <Pause size={18} /> : <Play size={18} />}
                            </button>
                            <button
                              type="button"
                              onClick={handleToggleMute}
                              aria-label={muted ? "Unmute" : "Mute"}
                              style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}
                            >
                              {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                            </button>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={muted ? 0 : volume}
                              onChange={handleVolumeChange}
                              aria-label="Volume"
                              style={{ width: "72px", accentColor: "#0789E5" }}
                            />
                            <span>
                              {formatTime(currentTime)} / {formatTime(duration)}
                            </span>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                            <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}>
                              <input
                                type="checkbox"
                                checked={autoplayNext}
                                onChange={(e) => setAutoplayNext(e.target.checked)}
                              />
                              <span>Autoplay</span>
                            </label>
                            <select
                              value={speed}
                              onChange={(e) => handleSpeedChange(Number(e.target.value))}
                              aria-label="Playback speed"
                              style={{
                                background: "#1e293b",
                                color: "#fff",
                                border: "1px solid #334155",
                                borderRadius: "6px",
                                padding: "3px 6px",
                              }}
                            >
                              {SPEEDS.map((s) => (
                                <option key={s} value={s}>
                                  {s}x
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={handleToggleFullscreen}
                              aria-label="Toggle fullscreen"
                              style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}
                            >
                              {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div
                      style={{
                        minHeight: "300px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "12px",
                        color: "#cbd5e1",
                        padding: "32px",
                        textAlign: "center",
                      }}
                    >
                      <VideoOff size={40} />
                      <h3 style={{ color: "#f8fafc", margin: 0 }}>Video Unavailable</h3>
                      <p style={{ color: "#94a3b8", margin: 0, maxWidth: "420px" }}>
                        No playable video URL is currently attached to this lesson. You can still review the overview, take notes, or move to the next lesson.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {activeLesson.type === "reading" && (
                <section
                  style={{
                    background: "var(--bg-card)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-lg)",
                    padding: "28px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", color: "var(--brand)", fontWeight: 600 }}>
                      <BookOpen size={18} />
                      <span>Reading Material</span>
                    </div>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "4px 10px",
                        borderRadius: "9999px",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        background: isCurrentCompleted ? "#dcfce7" : "var(--bg-secondary)",
                        color: isCurrentCompleted ? "#15803d" : "var(--text-secondary)",
                      }}
                    >
                      <CheckCircle2 size={14} />
                      <span>{isCurrentCompleted ? "Completed" : "In Progress"}</span>
                    </span>
                  </div>
                  <h2 style={{ marginBottom: "14px" }}>{activeLesson.title}</h2>
                  {activeLesson.image && (
                    <img
                      src={resolveImageUrl(activeLesson.image)}
                      alt={activeLesson.title}
                      style={{ width: "100%", maxHeight: "340px", objectFit: "cover", borderRadius: "var(--radius-md)", marginBottom: "18px" }}
                    />
                  )}
                  <ReadingContent text={activeLesson.content} />
                  <div style={{ marginTop: "22px", paddingTop: "16px", borderTop: "1px solid var(--border)" }}>
                    <Button
                      variant={isCurrentCompleted ? "secondary" : "primary"}
                      size="sm"
                      loading={togglingComplete}
                      onClick={() => handleToggleComplete()}
                    >
                      <CheckCircle2 size={16} />
                      <span>{isCurrentCompleted ? "Completed" : "Mark Reading as Complete"}</span>
                    </Button>
                  </div>
                </section>
              )}

              {activeLesson.type === "resource" && (
                <section
                  style={{
                    background: "var(--bg-card)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-lg)",
                    padding: "28px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", color: "var(--brand)", fontWeight: 600 }}>
                      <FileText size={18} />
                      <span>Additional Resource</span>
                    </div>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "4px 10px",
                        borderRadius: "9999px",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        background: isCurrentCompleted ? "#dcfce7" : "var(--bg-secondary)",
                        color: isCurrentCompleted ? "#15803d" : "var(--text-secondary)",
                      }}
                    >
                      <CheckCircle2 size={14} />
                      <span>{isCurrentCompleted ? "Completed" : "Pending"}</span>
                    </span>
                  </div>
                  <h2 style={{ marginBottom: "8px" }}>{activeLesson.title}</h2>
                  {activeLesson.content && (
                    <p style={{ marginBottom: "18px" }}>{activeLesson.content}</p>
                  )}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
                    {resourceSrc ? (
                      <>
                        <a
                          href={resourceSrc}
                          target="_blank"
                          rel="noreferrer"
                          className="ln-btn ln-btn--primary"
                        >
                          <ExternalLink size={16} />
                          <span>Open Resource</span>
                        </a>
                        <a
                          href={resourceSrc}
                          download
                          className="ln-btn ln-btn--secondary"
                        >
                          <Download size={16} />
                          <span>Download</span>
                        </a>
                      </>
                    ) : (
                      <EmptyState message="No downloadable file is attached to this resource yet." />
                    )}
                    <Button
                      variant={isCurrentCompleted ? "secondary" : "ghost"}
                      size="sm"
                      loading={togglingComplete}
                      onClick={() => handleToggleComplete()}
                    >
                      <CheckCircle2 size={16} />
                      <span>{isCurrentCompleted ? "Completed" : "Mark as Complete"}</span>
                    </Button>
                  </div>
                </section>
              )}

              {activeLesson.type === "assignment" && (
                <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div
                    style={{
                      background: "var(--bg-card)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-lg)",
                      padding: "20px",
                    }}
                  >
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", color: "var(--brand)", fontWeight: 600, marginBottom: "8px" }}>
                      <ClipboardList size={18} />
                      <span>Assignment</span>
                    </div>
                    <h2 style={{ marginBottom: "6px" }}>{activeLesson.title}</h2>
                    {activeLesson.content && <p style={{ margin: 0 }}>{activeLesson.content}</p>}
                  </div>
                  <AssignmentPanel courseId={course._id} />
                </section>
              )}

              {/* Lesson Title & Navigation Bar */}
              <div
                style={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-lg)",
                  padding: "16px 20px",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    {activeLesson.sectionTitle}
                  </div>
                  <h1 style={{ fontSize: "1.3rem", margin: 0 }}>{activeLesson.title}</h1>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!prevLesson}
                    onClick={() => goToLesson(prevLesson)}
                  >
                    <ChevronLeft size={16} />
                    <span>Previous</span>
                  </Button>
                  <Button
                    variant={isCurrentCompleted ? "secondary" : "primary"}
                    size="sm"
                    loading={togglingComplete}
                    onClick={() => handleToggleComplete()}
                  >
                    <CheckCircle2 size={16} />
                    <span>{isCurrentCompleted ? "Completed" : "Mark as Complete"}</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!nextLesson}
                    onClick={() => goToLesson(nextLesson)}
                  >
                    <span>Next</span>
                    <ChevronRight size={16} />
                  </Button>
                </div>
              </div>

              {/* Tabs: Overview | Resources | Q&A | Notes */}
              <div
                style={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-lg)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    borderBottom: "1px solid var(--border)",
                    background: "var(--bg-secondary)",
                  }}
                >
                  {[
                    { id: "overview", label: "Overview" },
                    { id: "resources", label: "Resources" },
                    { id: "qa", label: `Q&A (${questions.length})` },
                    { id: "notes", label: `Notes (${notes.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      style={{
                        padding: "12px 20px",
                        border: "none",
                        background: "transparent",
                        borderBottom:
                          activeTab === tab.id
                            ? "2px solid var(--brand)"
                            : "2px solid transparent",
                        color: activeTab === tab.id ? "var(--brand)" : "var(--text-secondary)",
                        fontWeight: activeTab === tab.id ? 600 : 500,
                        cursor: "pointer",
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div style={{ padding: "20px" }}>
                  {activeTab === "overview" && (
                    <div>
                      <h3 style={{ marginBottom: "8px" }}>{course.title}</h3>
                      <p>{course.description || "Structured course lessons and guided practice."}</p>
                      <div style={{ fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                        Instructor: <strong>{course.instructor?.name || "Learnova Expert"}</strong> •
                        Level: <strong>{course.level}</strong> • Duration:{" "}
                        <strong>{course.duration}</strong>
                      </div>
                    </div>
                  )}

                  {activeTab === "resources" &&
                    (courseResources.length > 0 ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                        {courseResources.map((resItem) => {
                          const href = resolveImageUrl(resItem.resourceUrl, "");
                          return (
                            <div
                              key={resItem.key}
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "12px",
                                padding: "14px 16px",
                                border: "1px solid var(--border)",
                                borderRadius: "var(--radius-md)",
                              }}
                            >
                              <div>
                                <div style={{ fontWeight: 600 }}>{resItem.title}</div>
                                <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                                  {resItem.sectionTitle}
                                  {resItem.content ? ` — ${resItem.content}` : ""}
                                </div>
                              </div>
                              <div style={{ display: "flex", gap: "8px" }}>
                                <a href={href} target="_blank" rel="noreferrer" className="ln-btn ln-btn--secondary ln-btn--sm">
                                  <ExternalLink size={14} />
                                  <span>Open</span>
                                </a>
                                <a href={href} download className="ln-btn ln-btn--primary ln-btn--sm">
                                  <Download size={14} />
                                  <span>Download</span>
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <EmptyState message="No downloadable resources attached to this course." />
                    ))}

                  {activeTab === "notes" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      <form onSubmit={handleAddNote} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <FormField label={`Add a note (at ${formatTime(currentTime)})`}>
                          <TextArea
                            placeholder="Write your takeaway or bookmark a key concept..."
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                          />
                        </FormField>
                        <div>
                          <Button type="submit" size="sm" loading={savingNote}>
                            Save Note
                          </Button>
                        </div>
                      </form>
                      {notes.length === 0 ? (
                        <EmptyState message="No notes saved for this lesson yet." />
                      ) : (
                        notes.map((n) => (
                          <div
                            key={n._id}
                            style={{
                              padding: "12px 14px",
                              border: "1px solid var(--border)",
                              borderRadius: "var(--radius-md)",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "flex-start",
                              gap: "12px",
                            }}
                          >
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--brand)" }}>
                                {formatTime(n.timestampSeconds)} • Private note
                              </div>
                              {editingNoteId === n._id ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
                                  <TextArea
                                    value={editingNoteText}
                                    onChange={(e) => setEditingNoteText(e.target.value)}
                                    style={{ minHeight: "68px" }}
                                  />
                                  <div style={{ display: "flex", gap: "8px" }}>
                                    <Button size="sm" onClick={() => handleSaveEditedNote(n._id)}>
                                      Save Changes
                                    </Button>
                                    <Button variant="ghost" size="sm" onClick={() => setEditingNoteId(null)}>
                                      Cancel
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <p style={{ margin: "4px 0 0", fontSize: "0.9rem", whiteSpace: "pre-line" }}>{n.content}</p>
                              )}
                            </div>
                            {editingNoteId !== n._id && (
                              <div style={{ display: "flex", gap: "6px" }}>
                                <button
                                  type="button"
                                  aria-label="Edit note"
                                  onClick={() => {
                                    setEditingNoteId(n._id);
                                    setEditingNoteText(n.content);
                                  }}
                                  style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer" }}
                                >
                                  <Pencil size={16} />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Delete note"
                                  onClick={() => handleDeleteNote(n._id)}
                                  style={{ background: "none", border: "none", color: "#dc2626", cursor: "pointer" }}
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {activeTab === "qa" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      <form onSubmit={handleAskQuestion} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <FormField label="Ask a question about this lesson">
                          <TextInput
                            placeholder="Question summary..."
                            value={qTitle}
                            onChange={(e) => setQTitle(e.target.value)}
                          />
                        </FormField>
                        <TextArea
                          placeholder="Describe your question in detail..."
                          value={qBody}
                          onChange={(e) => setQBody(e.target.value)}
                        />
                        <div>
                          <Button type="submit" size="sm" loading={savingQ}>
                            Post Question
                          </Button>
                        </div>
                      </form>

                      {questions.length === 0 ? (
                        <EmptyState message="No questions yet. Ask the first question!" />
                      ) : (
                        questions.map((q) => (
                          <div
                            key={q._id}
                            style={{
                              border: "1px solid var(--border)",
                              borderRadius: "var(--radius-md)",
                              padding: "14px",
                            }}
                          >
                            <strong>{q.title}</strong>
                            <p style={{ margin: "6px 0", fontSize: "0.9rem" }}>{q.body}</p>
                            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "8px" }}>
                              Asked by {`${q.user?.firstName || ""} ${q.user?.lastName || ""}`.trim() || "Student"}
                            </div>

                            {q.answers?.length > 0 && (
                              <div
                                style={{
                                  paddingInlineStart: "14px",
                                  borderInlineStart: "2px solid var(--border)",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "8px",
                                  marginBottom: "10px",
                                }}
                              >
                                {q.answers.map((a, idx) => (
                                  <div key={a._id || idx} style={{ fontSize: "0.86rem" }}>
                                    <strong>
                                      {`${a.user?.firstName || ""} ${a.user?.lastName || ""}`.trim() || "Member"}
                                    </strong>
                                    {a.isInstructorReply && (
                                      <span style={{ color: "var(--brand)", marginInlineStart: "6px", fontWeight: 600 }}>
                                        (Instructor)
                                      </span>
                                    )}
                                    <p style={{ margin: "2px 0 0" }}>{a.body}</p>
                                  </div>
                                ))}
                              </div>
                            )}

                            {answeringId === q._id ? (
                              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                <TextInput
                                  placeholder="Write your answer..."
                                  value={answerText}
                                  onChange={(e) => setAnswerText(e.target.value)}
                                />
                                <Button size="sm" onClick={() => handleAnswer(q._id)}>
                                  Reply
                                </Button>
                              </div>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setAnsweringId(q._id);
                                  setAnswerText("");
                                }}
                              >
                                Answer
                              </Button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default Course_start;
