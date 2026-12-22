import { useState, useEffect, useMemo, useCallback, createElement } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  ChevronLeft,
  ChevronRight,
  Play,
  Calendar as CalendarIcon,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getEnrolledCourses } from "../services/api";
import {
  Breadcrumbs,
  ProgressBar,
  LoadingState,
  ErrorMessage,
  EmptyState,
  Button,
  resolveImageUrl,
} from "../components";
import "./My Learning.css";

function parseDurationMinutes(durationStr = "") {
  const matchH = String(durationStr).match(/(\d+(?:\.\d+)?)\s*h/i);
  const matchM = String(durationStr).match(/(\d+)\s*m/i);
  return Math.round((matchH ? parseFloat(matchH[1]) * 60 : 0) + (matchM ? parseInt(matchM[1], 10) : 0));
}

function getLastLessonInfo(course) {
  const sections = course?.sections || [];
  for (const s of sections) {
    if (s.lessons?.length > 0) {
      const lesson = s.lessons[0];
      return { id: lesson._id || "0", title: lesson.title };
    }
  }
  return { id: "0", title: "Start Course" };
}

function toDateKey(dateValue) {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function MyLearning() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?.id || user?._id || null;

  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("all"); // all | in_progress | completed

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const loadEnrollments = useCallback(async () => {
    if (!userId) {
      setEnrollments([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getEnrolledCourses(userId);
      const valid = (Array.isArray(res?.data) ? res.data : []).filter((e) => e.course);
      setEnrollments(valid);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load your enrolled courses.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  // Derived stats from actual Enrollment records
  const stats = useMemo(() => {
    const total = enrollments.length;
    const completed = enrollments.filter((e) => e.isCompleted || e.progressPercentage >= 100).length;
    const inProgress = total - completed;
    const avgProgress =
      total > 0
        ? Math.round(
            enrollments.reduce((sum, e) => sum + (Number(e.progressPercentage) || 0), 0) / total
          )
        : 0;
    const minutesStudied = enrollments.reduce((sum, e) => {
      const totalMins = parseDurationMinutes(e.course?.duration);
      const pct = Math.max(0, Math.min(100, Number(e.progressPercentage) || 0)) / 100;
      return sum + Math.round(totalMins * pct);
    }, 0);

    const activeDateKeys = new Set();
    enrollments.forEach((e) => {
      const k1 = toDateKey(e.lastAccessed);
      const k2 = toDateKey(e.enrolledAt || e.createdAt);
      if (k1) activeDateKeys.add(k1);
      if (k2) activeDateKeys.add(k2);
    });

    // Compute consecutive day streak ending today or most recent active day
    let streak = 0;
    if (activeDateKeys.size > 0) {
      const cursor = new Date();
      for (let i = 0; i < 365; i += 1) {
        const key = toDateKey(cursor);
        if (activeDateKeys.has(key)) {
          streak += 1;
        } else if (i > 0) {
          break;
        }
        cursor.setDate(cursor.getDate() - 1);
      }
      if (streak === 0) streak = activeDateKeys.size > 0 ? 1 : 0;
    }

    return { total, completed, inProgress, avgProgress, minutesStudied, activeDateKeys, streak };
  }, [enrollments]);

  const filteredEnrollments = useMemo(() => {
    if (tab === "completed") {
      return enrollments.filter((e) => e.isCompleted || e.progressPercentage >= 100);
    }
    if (tab === "in_progress") {
      return enrollments.filter((e) => !e.isCompleted && (e.progressPercentage || 0) < 100);
    }
    return enrollments;
  }, [enrollments, tab]);

  const continueItem = useMemo(() => {
    return (
      enrollments.find((e) => !e.isCompleted && (e.progressPercentage || 0) < 100) ||
      enrollments[0] ||
      null
    );
  }, [enrollments]);

  // Calendar grid generation
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDayOfWeek; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({
        day: d,
        key,
        isActive: stats.activeDateKeys.has(key),
        isToday: key === toDateKey(new Date()),
      });
    }
    return cells;
  }, [calendarMonth, stats.activeDateKeys]);

  const monthLabel = calendarMonth.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  const openLesson = (course) => {
    const lesson = getLastLessonInfo(course);
    navigate(`/learn/${course._id}/${lesson.id}`, { state: { course } });
  };

  if (loading) {
    return (
      <div style={{ maxWidth: "1240px", margin: "40px auto", padding: "0 20px" }}>
        <LoadingState message="Loading your learning dashboard..." />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "1240px", margin: "28px auto", padding: "0 20px 64px" }}>
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My Learning" }]} />

      <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.2rem)", marginBottom: "6px" }}>
        My Learning
      </h1>
      <p style={{ marginBottom: "24px" }}>
        Track your enrolled courses, study streak, and progress in real time.
      </p>

      {error && (
        <div style={{ marginBottom: "20px" }}>
          <ErrorMessage message={error} onRetry={loadEnrollments} />
        </div>
      )}

      {/* Derived Stats Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "14px",
          marginBottom: "26px",
        }}
      >
        {[
          { label: "Enrolled Courses", value: stats.total, icon: BookOpen, color: "var(--brand)" },
          { label: "Completed", value: stats.completed, icon: CheckCircle2, color: "#16a34a" },
          { label: "Daily Streak", value: `${stats.streak}d`, icon: Flame, color: "#ea580c" },
          { label: "Course Minutes", value: `${stats.minutesStudied}m`, icon: Clock, color: "#7c3aed" },
        ].map(({ label, value, icon, color }) => (
          <div
            key={label}
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
              padding: "18px",
              display: "flex",
              alignItems: "center",
              gap: "14px",
            }}
          >
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-secondary)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color,
              }}
            >
              {createElement(icon, { size: 22 })}
            </div>
            <div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "var(--text-primary)" }}>
                {value}
              </div>
              <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Main Layout: Left courses, Right calendar */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.8fr) minmax(280px, 1fr)",
          gap: "24px",
          alignItems: "start",
        }}
      >
        <div>
          {/* Continue Learning Highlight */}
          {continueItem && (
            <section
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
                marginBottom: "24px",
                display: "flex",
                flexWrap: "wrap",
                gap: "18px",
                alignItems: "center",
              }}
            >
              <img
                src={resolveImageUrl(continueItem.course?.image)}
                alt={continueItem.course?.title}
                style={{
                  width: "160px",
                  height: "105px",
                  objectFit: "cover",
                  borderRadius: "var(--radius-md)",
                  flexShrink: 0,
                }}
              />
              <div style={{ flex: 1, minWidth: "220px" }}>
                <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--brand)", marginBottom: "4px" }}>
                  CONTINUE LEARNING
                </div>
                <h2 style={{ fontSize: "1.15rem", marginBottom: "6px" }}>
                  {continueItem.course?.title}
                </h2>
                <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "10px" }}>
                  Next lesson: {getLastLessonInfo(continueItem.course).title}
                </div>
                <ProgressBar
                  value={continueItem.progressPercentage || 0}
                  label={continueItem.timeLeft || "In progress"}
                />
              </div>
              <Button variant="primary" onClick={() => openLesson(continueItem.course)}>
                <Play size={16} fill="currentColor" strokeWidth={0} />
                <span>Resume</span>
              </Button>
            </section>
          )}

          {/* Filter Tabs */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "18px" }}>
            {[
              { id: "all", label: `All Courses (${stats.total})` },
              { id: "in_progress", label: `In Progress (${stats.inProgress})` },
              { id: "completed", label: `Completed (${stats.completed})` },
            ].map((tItem) => (
              <Button
                key={tItem.id}
                size="sm"
                variant={tab === tItem.id ? "primary" : "secondary"}
                onClick={() => setTab(tItem.id)}
              >
                {tItem.label}
              </Button>
            ))}
          </div>

          {filteredEnrollments.length === 0 ? (
            <EmptyState
              title="No courses here yet"
              message={
                tab === "completed"
                  ? "Complete a course to see it listed here."
                  : "Explore our catalog and enroll in your first course."
              }
              actionLabel="Explore Courses"
              onAction={() => navigate("/explore")}
            />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {filteredEnrollments.map((enrollment) => {
                const course = enrollment.course;
                const lastLesson = getLastLessonInfo(course);
                return (
                  <article
                    key={enrollment._id}
                    style={{
                      background: "var(--bg-card)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-lg)",
                      padding: "16px",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "16px",
                      alignItems: "center",
                    }}
                  >
                    <img
                      src={resolveImageUrl(course.image)}
                      alt={course.title}
                      style={{
                        width: "130px",
                        height: "84px",
                        objectFit: "cover",
                        borderRadius: "var(--radius-md)",
                        cursor: "pointer",
                      }}
                      onClick={() => navigate(`/courses/${course._id}`, { state: { course } })}
                    />
                    <div style={{ flex: 1, minWidth: "200px" }}>
                      <h3
                        style={{ fontSize: "1.05rem", marginBottom: "4px", cursor: "pointer" }}
                        onClick={() => navigate(`/courses/${course._id}`, { state: { course } })}
                      >
                        {course.title}
                      </h3>
                      <div style={{ fontSize: "0.83rem", color: "var(--text-secondary)", marginBottom: "8px" }}>
                        {course.instructor?.name || "Learnova Expert"} • Last lesson: {lastLesson.title}
                      </div>
                      <ProgressBar
                        value={enrollment.progressPercentage || 0}
                        label={enrollment.timeLeft || ""}
                      />
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => openLesson(course)}>
                      {enrollment.isCompleted ? "Review" : "Continue"}
                    </Button>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Learning Calendar Card */}
        <aside
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            padding: "20px",
            position: "sticky",
            top: "88px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "14px",
            }}
          >
            <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1.05rem", margin: 0 }}>
              <CalendarIcon size={18} color="var(--brand)" />
              <span>Learning Calendar</span>
            </h2>
            <div style={{ display: "flex", gap: "4px" }}>
              <button
                type="button"
                className="ln-pagination__btn"
                style={{ minWidth: "30px", height: "30px" }}
                aria-label="Previous month"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                  )
                }
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                className="ln-pagination__btn"
                style={{ minWidth: "30px", height: "30px" }}
                aria-label="Next month"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                  )
                }
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div
            style={{
              textAlign: "center",
              fontWeight: 600,
              fontSize: "0.95rem",
              marginBottom: "10px",
              color: "var(--text-primary)",
            }}
          >
            {monthLabel}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, 1fr)",
              gap: "4px",
              textAlign: "center",
              fontSize: "0.75rem",
              color: "var(--text-muted)",
              marginBottom: "6px",
            }}
          >
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px" }}>
            {calendarDays.map((cell, idx) =>
              cell === null ? (
                <span key={`empty-${idx}`} />
              ) : (
                <div
                  key={cell.key}
                  title={cell.isActive ? "Active learning day" : undefined}
                  style={{
                    height: "34px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "0.84rem",
                    fontWeight: cell.isActive || cell.isToday ? 700 : 400,
                    background: cell.isActive
                      ? "var(--brand)"
                      : cell.isToday
                      ? "var(--brand-light)"
                      : "transparent",
                    color: cell.isActive
                      ? "#ffffff"
                      : cell.isToday
                      ? "var(--brand)"
                      : "var(--text-primary)",
                    border: cell.isToday && !cell.isActive ? "1px solid var(--brand)" : "none",
                  }}
                >
                  {cell.day}
                </div>
              )
            )}
          </div>

          <p style={{ fontSize: "0.8rem", marginTop: "14px", marginBottom: 0 }}>
            Highlighted days reflect actual course enrollments and study activity from your account.
          </p>
        </aside>
      </div>
    </div>
  );
}

export default MyLearning;
