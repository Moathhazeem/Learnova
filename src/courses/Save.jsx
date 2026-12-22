import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Trash2, RotateCcw } from "lucide-react";
import { getSavedCourses, toggleSaveCourse } from "../services/api";
import {
  Breadcrumbs,
  CourseCard,
  SearchBar,
  FilterDropdown,
  LoadingState,
  ErrorMessage,
  EmptyState,
  Toast,
  Button,
} from "../components";
import "./Save.css";

const LEVEL_OPTIONS = ["All", "Beginner", "Intermediate", "Advanced"];
const DURATION_OPTIONS = [
  { label: "All Durations", value: "all" },
  { label: "Short (< 6h)", value: "short" },
  { label: "Medium (6–12h)", value: "medium" },
  { label: "Long (12h+)", value: "long" },
];

function parseDurationHours(durationStr = "") {
  const matchH = String(durationStr).match(/(\d+(?:\.\d+)?)\s*h/i);
  const matchM = String(durationStr).match(/(\d+)\s*m/i);
  return (matchH ? parseFloat(matchH[1]) : 0) + (matchM ? parseInt(matchM[1], 10) / 60 : 0);
}

function Save() {
  const navigate = useNavigate();

  const [savedCourses, setSavedCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [level, setLevel] = useState("All");
  const [duration, setDuration] = useState("all");

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3000);
  };

  const loadSaved = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getSavedCourses();
      setSavedCourses(Array.isArray(res?.data) ? res.data.filter(Boolean) : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load saved courses.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  const categoryOptions = useMemo(() => {
    const set = new Set();
    savedCourses.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return ["All", ...Array.from(set)];
  }, [savedCourses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return savedCourses.filter((c) => {
      if (category !== "All" && (c.category || "").toLowerCase() !== category.toLowerCase()) {
        return false;
      }
      if (level !== "All" && (c.level || "").toLowerCase() !== level.toLowerCase()) {
        return false;
      }
      if (duration !== "all") {
        const hrs = parseDurationHours(c.duration);
        if (duration === "short" && hrs >= 6) return false;
        if (duration === "medium" && (hrs < 6 || hrs > 12)) return false;
        if (duration === "long" && hrs <= 12) return false;
      }
      if (q) {
        const hay = `${c.title || ""} ${c.category || ""} ${c.instructor?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [savedCourses, category, level, duration, search]);

  const handleRemove = async (e, courseId) => {
    e.stopPropagation();
    setRemovingId(courseId);
    try {
      await toggleSaveCourse(courseId);
      setSavedCourses((prev) => prev.filter((c) => c._id !== courseId));
      showNotice("success", "Removed from saved courses.");
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not remove course.");
    } finally {
      setRemovingId(null);
    }
  };

  const hasFilters = search !== "" || category !== "All" || level !== "All" || duration !== "all";
  const resetFilters = () => {
    setSearch("");
    setCategory("All");
    setLevel("All");
    setDuration("all");
  };

  return (
    <div style={{ maxWidth: "1240px", margin: "28px auto", padding: "0 20px 64px" }}>
      <Toast notice={notice} onClose={() => setNotice(null)} />
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Saved Courses" }]} />

      <div style={{ marginBottom: "22px" }}>
        <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.2rem)", marginBottom: "6px" }}>
          Saved Courses
        </h1>
        <p style={{ margin: 0 }}>
          Your personal wishlist synced with your Learnova account ({savedCourses.length}).
        </p>
      </div>

      {/* Search & Filters */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(220px, 1.8fr) repeat(3, minmax(150px, 1fr))",
          gap: "12px",
          marginBottom: "20px",
        }}
      >
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search saved courses..."
          ariaLabel="Search saved courses"
        />
        <FilterDropdown
          label="Category"
          value={category}
          options={categoryOptions}
          onChange={setCategory}
        />
        <FilterDropdown
          label="Level"
          value={level}
          options={LEVEL_OPTIONS}
          onChange={setLevel}
        />
        <FilterDropdown
          label="Duration"
          value={duration}
          options={DURATION_OPTIONS}
          onChange={setDuration}
        />
      </div>

      {hasFilters && (
        <div style={{ marginBottom: "16px" }}>
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            <RotateCcw size={14} />
            <span>Reset Filters</span>
          </Button>
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading your saved courses..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={loadSaved} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={savedCourses.length === 0 ? "No saved courses yet" : "No matches found"}
          message={
            savedCourses.length === 0
              ? "Save courses you're interested in from Explore or any course details page."
              : "Try clearing your search or filters."
          }
          actionLabel={savedCourses.length === 0 ? "Explore Courses" : "Reset Filters"}
          onAction={savedCourses.length === 0 ? () => navigate("/explore") : resetFilters}
        />
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(275px, 1fr))",
            gap: "20px",
          }}
        >
          {filtered.map((course) => (
            <div key={course._id} style={{ position: "relative" }}>
              <CourseCard
                course={course}
                className="home-course-item"
                onClick={() => navigate(`/courses/${course._id}`, { state: { course } })}
              />
              <Button
                variant="danger"
                size="sm"
                loading={removingId === course._id}
                onClick={(e) => handleRemove(e, course._id)}
                style={{
                  position: "absolute",
                  top: "12px",
                  insetInlineEnd: "12px",
                }}
                aria-label={`Remove ${course.title} from saved`}
              >
                <Trash2 size={14} />
                <span>Remove</span>
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Save;
