import { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Mail,
  Phone,
  MapPin,
  Globe,
  Award,
  GraduationCap,
  Users,
  BookOpen,
  Star,
  RotateCcw,
} from "lucide-react";
import { getInstructors, getInstructorById } from "../services/api";
import {
  Breadcrumbs,
  InstructorCard,
  CourseCard,
  FilterDropdown,
  LoadingState,
  ErrorMessage,
  EmptyState,
  Button,
  resolveImageUrl,
} from "../components";
import "./Teacher.css";

const SORT_OPTIONS = [
  { label: "All", value: "all" },
  { label: "Most Popular", value: "popular" },
  { label: "Highest Rated", value: "rating" },
  { label: "Price Low", value: "price_asc" },
  { label: "Price High", value: "price_desc" },
  { label: "Shortest", value: "shortest" },
  { label: "Longest", value: "longest" },
];

const LEVEL_OPTIONS = ["All", "Beginner", "Intermediate", "Advanced"];

const PRICE_OPTIONS = [
  { label: "All Prices", value: "all" },
  { label: "Free", value: "free" },
  { label: "Under $50", value: "under50" },
  { label: "$50 – $75", value: "50to75" },
  { label: "Over $75", value: "over75" },
];

const RATING_OPTIONS = [
  { label: "All Ratings", value: "all" },
  { label: "4.5+", value: "4.5" },
  { label: "4.0+", value: "4" },
  { label: "3.0+", value: "3" },
];

const DURATION_OPTIONS = [
  { label: "All Durations", value: "all" },
  { label: "Short (< 6h)", value: "short" },
  { label: "Medium (6–12h)", value: "medium" },
  { label: "Long (12h+)", value: "long" },
];

function parseDurationHours(durationStr = "") {
  const matchH = String(durationStr).match(/(\d+(?:\.\d+)?)\s*h/i);
  const matchM = String(durationStr).match(/(\d+)\s*m/i);
  const hours = matchH ? parseFloat(matchH[1]) : 0;
  const mins = matchM ? parseInt(matchM[1], 10) / 60 : 0;
  return hours + mins;
}

function Teacher() {
  const { instructorId } = useParams();
  const navigate = useNavigate();

  // Directory mode (when no :instructorId param is present)
  const [directory, setDirectory] = useState([]);

  // Profile mode
  const [instructor, setInstructor] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters & sorting
  const [sort, setSort] = useState("all");
  const [level, setLevel] = useState("All");
  const [price, setPrice] = useState("all");
  const [minRating, setMinRating] = useState("all");
  const [duration, setDuration] = useState("all");
  const [topic, setTopic] = useState("All");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (instructorId) {
        const res = await getInstructorById(instructorId);
        setInstructor(res?.data?.instructor || null);
        setCourses(Array.isArray(res?.data?.courses) ? res.data.courses : []);
      } else {
        const res = await getInstructors();
        setDirectory(Array.isArray(res?.data) ? res.data : []);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load instructor data.");
    } finally {
      setLoading(false);
    }
  }, [instructorId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const topicOptions = useMemo(() => {
    const set = new Set();
    courses.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return ["All", ...Array.from(set)];
  }, [courses]);

  const filteredCourses = useMemo(() => {
    const list = courses.filter((c) => {
      if (level !== "All" && (c.level || "").toLowerCase() !== level.toLowerCase()) {
        return false;
      }
      if (topic !== "All" && (c.category || "").toLowerCase() !== topic.toLowerCase()) {
        return false;
      }
      const p = Number(c.price) || 0;
      if (price === "free" && p !== 0) return false;
      if (price === "under50" && (p === 0 || p >= 50)) return false;
      if (price === "50to75" && (p < 50 || p > 75)) return false;
      if (price === "over75" && p <= 75) return false;

      if (minRating !== "all" && Number(c.rating || 0) < Number(minRating)) {
        return false;
      }

      if (duration !== "all") {
        const hrs = parseDurationHours(c.duration);
        if (duration === "short" && hrs >= 6) return false;
        if (duration === "medium" && (hrs < 6 || hrs > 12)) return false;
        if (duration === "long" && hrs <= 12) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sort === "popular") sorted.sort((a, b) => (b.studentsCount || 0) - (a.studentsCount || 0));
    else if (sort === "rating") sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (sort === "price_asc") sorted.sort((a, b) => (a.price || 0) - (b.price || 0));
    else if (sort === "price_desc") sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
    else if (sort === "shortest") sorted.sort((a, b) => parseDurationHours(a.duration) - parseDurationHours(b.duration));
    else if (sort === "longest") sorted.sort((a, b) => parseDurationHours(b.duration) - parseDurationHours(a.duration));
    return sorted;
  }, [courses, level, topic, price, minRating, duration, sort]);

  const hasFilters =
    level !== "All" ||
    topic !== "All" ||
    price !== "all" ||
    minRating !== "all" ||
    duration !== "all" ||
    sort !== "all";

  const resetFilters = () => {
    setLevel("All");
    setTopic("All");
    setPrice("all");
    setMinRating("all");
    setDuration("all");
    setSort("all");
  };

  if (loading) {
    return (
      <div style={{ maxWidth: "1200px", margin: "40px auto", padding: "0 20px" }}>
        <LoadingState message="Loading instructor profile..." />
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ maxWidth: "900px", margin: "40px auto", padding: "0 20px" }}>
        <ErrorMessage message={error} onRetry={loadData} />
      </div>
    );
  }

  // Instructor directory view (/Teacher)
  if (!instructorId) {
    return (
      <div style={{ maxWidth: "1200px", margin: "28px auto", padding: "0 20px 56px" }}>
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Instructors" }]} />
        <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.2rem)", marginBottom: "8px" }}>
          Meet Our Instructors
        </h1>
        <p style={{ marginBottom: "24px" }}>
          Learn directly from experienced educators, engineers, and designers.
        </p>

        {directory.length === 0 ? (
          <EmptyState message="No instructors are listed yet." />
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
              gap: "20px",
            }}
          >
            {directory.map((inst) => (
              <InstructorCard
                key={inst._id}
                instructor={inst}
                onClick={() => navigate(`/instructors/${inst._id}`)}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  if (!instructor) {
    return (
      <div style={{ maxWidth: "900px", margin: "40px auto", padding: "0 20px" }}>
        <EmptyState
          title="Instructor Not Found"
          message="We couldn't find this instructor profile."
          actionLabel="Browse All Instructors"
          onAction={() => navigate("/Teacher")}
        />
      </div>
    );
  }

  const fullName =
    instructor.name ||
    `${instructor.firstName || ""} ${instructor.lastName || ""}`.trim() ||
    "Learnova Instructor";

  return (
    <div style={{ maxWidth: "1240px", margin: "28px auto", padding: "0 20px 64px" }}>
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Instructors", to: "/Teacher" },
          { label: fullName },
        ]}
      />

      {/* Profile Header Card */}
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "auto minmax(0, 1fr)",
          gap: "24px",
          alignItems: "center",
          padding: "28px",
          marginBottom: "28px",
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--shadow-xs)",
        }}
      >
        <img
          src={resolveImageUrl(instructor.avatar, "/Photo/Dimitri Abdelhak.png")}
          alt={fullName}
          style={{
            width: "120px",
            height: "120px",
            borderRadius: "9999px",
            objectFit: "cover",
            border: "3px solid var(--brand-light)",
          }}
        />
        <div>
          <h1 style={{ fontSize: "clamp(1.5rem, 3vw, 2.1rem)", marginBottom: "4px" }}>
            {fullName}
          </h1>
          <p style={{ color: "var(--brand)", fontWeight: 600, marginBottom: "10px" }}>
            {instructor.title || "Learnova Course Instructor"}
          </p>
          <p style={{ marginBottom: "14px" }}>
            {instructor.bio || "Experienced educator helping learners build practical, job-ready skills."}
          </p>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "18px",
              fontSize: "0.9rem",
              color: "var(--text-secondary)",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <Star size={16} fill="#ffc107" stroke="#ffc107" />
              <strong>{Number(instructor.rating || 5).toFixed(1)}</strong> Rating
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <Users size={16} />
              <strong>{instructor.studentsCount || 0}</strong> Students
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <BookOpen size={16} />
              <strong>{instructor.coursesCount || courses.length}</strong> Courses
            </span>
          </div>
        </div>
      </section>

      {/* Details Grid: Education, Certificates, Contact, Languages */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "18px",
          marginBottom: "32px",
        }}
      >
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "20px" }}>
          <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1.05rem", marginBottom: "10px" }}>
            <GraduationCap size={18} color="var(--brand)" />
            <span>Educational Background</span>
          </h2>
          <p style={{ fontSize: "0.9rem", margin: 0 }}>
            {instructor.title || "Senior Industry Specialist"} — verified Learnova educator teaching hands-on, project-based curricula.
          </p>
        </div>

        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "20px" }}>
          <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1.05rem", marginBottom: "10px" }}>
            <Award size={18} color="var(--brand)" />
            <span>Certificates</span>
          </h2>
          <p style={{ fontSize: "0.9rem", margin: 0 }}>
            Learnova Verified Instructor • Curriculum Quality Certification
          </p>
        </div>

        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "20px" }}>
          <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1.05rem", marginBottom: "10px" }}>
            <Mail size={18} color="var(--brand)" />
            <span>Contact & Details</span>
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
            {instructor.email && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <Mail size={14} /> {instructor.email}
              </span>
            )}
            {instructor.phoneNumber && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <Phone size={14} /> {instructor.phoneNumber}
              </span>
            )}
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <MapPin size={14} /> Remote / Global
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <Globe size={14} /> English, Arabic
            </span>
          </div>
        </div>
      </div>

      {/* Instructor Courses + Filters & Sort */}
      <section>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "10px",
            marginBottom: "16px",
          }}
        >
          <h2 style={{ fontSize: "1.35rem", margin: 0 }}>
            Courses by {fullName} ({filteredCourses.length})
          </h2>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              <RotateCcw size={14} />
              <span>Reset</span>
            </Button>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "10px",
            marginBottom: "22px",
          }}
        >
          <FilterDropdown label="Sort" value={sort} options={SORT_OPTIONS} onChange={setSort} />
          <FilterDropdown label="Level" value={level} options={LEVEL_OPTIONS} onChange={setLevel} />
          <FilterDropdown label="Price" value={price} options={PRICE_OPTIONS} onChange={setPrice} />
          <FilterDropdown label="Rating" value={minRating} options={RATING_OPTIONS} onChange={setMinRating} />
          <FilterDropdown label="Duration" value={duration} options={DURATION_OPTIONS} onChange={setDuration} />
          <FilterDropdown label="Topic" value={topic} options={topicOptions} onChange={setTopic} />
        </div>

        {filteredCourses.length === 0 ? (
          <EmptyState
            title="No courses match these filters"
            message="Try adjusting or resetting your filters to see all courses by this instructor."
            actionLabel={hasFilters ? "Reset Filters" : undefined}
            onAction={hasFilters ? resetFilters : undefined}
          />
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(275px, 1fr))",
              gap: "20px",
            }}
          >
            {filteredCourses.map((course) => (
              <CourseCard
                key={course._id}
                course={course}
                className="home-course-item"
                onClick={() => navigate(`/courses/${course._id}`, { state: { course } })}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default Teacher;
