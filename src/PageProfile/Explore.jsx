import { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { RotateCcw } from "lucide-react";
import { getAllCourses } from "../services/api";
import {
  Breadcrumbs,
  SearchBar,
  FilterDropdown,
  CourseCard,
  Pagination,
  LoadingState,
  ErrorMessage,
  EmptyState,
  Button,
} from "../components";
import "../config/i18n";
import "./Explore.css";

const PAGE_SIZE = 8;

const CATEGORIES = [
  { name: "All", icon: null },
  { name: "Healthcare", icon: "/photo_icons/Healthcare.png" },
  { name: "Computer Science", icon: "/photo_icons/Computer Science.png" },
  { name: "Data Science", icon: "/photo_icons/Data Science.png" },
  { name: "Artificial Intelligence", icon: "/photo_icons/Artificial Intelligence.png" },
  { name: "Business", icon: "/photo_icons/Business.png" },
  { name: "Marketing", icon: "/photo_icons/Marketing.png" },
  { name: "Graphic Design", icon: "/photo_icons/Graphic Design.png" },
  { name: "Web Development", icon: "/photo_icons/Web Development.png" },
  { name: "Game Development", icon: "/photo_icons/Game Development.png" },
  { name: "Mobile Development", icon: "/photo_icons/Mobile Development.png" },
  { name: "UI/UX Design", icon: "/photo_icons/UIUX Design.png" },
  { name: "3D Modeling & Animation", icon: "/photo_icons/3D Modeling & Animation.png" },
  { name: "Photography & Videography", icon: "/photo_icons/Photography & Videography.png" },
];

const PRICE_OPTIONS = [
  { label: "All Prices", value: "all" },
  { label: "Free", value: "free" },
  { label: "Under $50", value: "under50" },
  { label: "$50 – $75", value: "50to75" },
  { label: "Over $75", value: "over75" },
];

const LEVEL_OPTIONS = [
  { label: "All Levels", value: "All" },
  { label: "Beginner", value: "Beginner" },
  { label: "Intermediate", value: "Intermediate" },
  { label: "Advanced", value: "Advanced" },
];

const DURATION_OPTIONS = [
  { label: "All Durations", value: "all" },
  { label: "Short (< 6h)", value: "short" },
  { label: "Medium (6–12h)", value: "medium" },
  { label: "Long (12h+)", value: "long" },
];

const SORT_OPTIONS = [
  { label: "Newest", value: "newest" },
  { label: "Most Popular", value: "popular" },
  { label: "Highest Rated", value: "rating" },
  { label: "Price: Low to High", value: "price_asc" },
  { label: "Price: High to Low", value: "price_desc" },
];

function parseDurationHours(durationStr = "") {
  const matchH = String(durationStr).match(/(\d+(?:\.\d+)?)\s*h/i);
  const matchM = String(durationStr).match(/(\d+)\s*m/i);
  const hours = matchH ? parseFloat(matchH[1]) : 0;
  const mins = matchM ? parseInt(matchM[1], 10) / 60 : 0;
  return hours + mins;
}

function Explore() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  const initialCategory = location.state?.category || "All";
  const initialSearch = location.state?.search || location.state?.query || "";

  const [allCourses, setAllCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [priceRange, setPriceRange] = useState("all");
  const [level, setLevel] = useState("All");
  const [durationFilter, setDurationFilter] = useState("all");
  const [sort, setSort] = useState("popular");
  const [page, setPage] = useState(1);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAllCourses();
      setAllCourses(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load courses from the server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = allCourses.filter((course) => {
      if (category !== "All") {
        const courseCat = (course.category || "").toLowerCase();
        const selectedCat = category.toLowerCase();
        if (courseCat !== selectedCat) return false;
      }

      if (level !== "All" && (course.level || "").toLowerCase() !== level.toLowerCase()) {
        return false;
      }

      const price = Number(course.price) || 0;
      if (priceRange === "free" && price !== 0) return false;
      if (priceRange === "under50" && (price === 0 || price >= 50)) return false;
      if (priceRange === "50to75" && (price < 50 || price > 75)) return false;
      if (priceRange === "over75" && price <= 75) return false;

      if (durationFilter !== "all") {
        const hrs = parseDurationHours(course.duration);
        if (durationFilter === "short" && hrs >= 6) return false;
        if (durationFilter === "medium" && (hrs < 6 || hrs > 12)) return false;
        if (durationFilter === "long" && hrs <= 12) return false;
      }

      if (q) {
        const haystack = [
          course.title,
          course.subtitle,
          course.description,
          course.category,
          course.instructor?.name,
          ...(course.tags || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...list];
    if (sort === "price_asc") sorted.sort((a, b) => (a.price || 0) - (b.price || 0));
    else if (sort === "price_desc") sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
    else if (sort === "rating") sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (sort === "popular") sorted.sort((a, b) => (b.studentsCount || 0) - (a.studentsCount || 0));
    else sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    return sorted;
  }, [allCourses, category, level, priceRange, durationFilter, search, sort]);

  const totalPages = Math.max(1, Math.ceil(filteredCourses.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedCourses = filteredCourses.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const hasActiveFilters =
    search.trim() !== "" ||
    category !== "All" ||
    priceRange !== "all" ||
    level !== "All" ||
    durationFilter !== "all";

  const resetFilters = () => {
    setSearch("");
    setCategory("All");
    setPriceRange("all");
    setLevel("All");
    setDurationFilter("all");
    setSort("popular");
    setPage(1);
  };

  return (
    <div style={{ maxWidth: "1320px", margin: "28px auto", padding: "0 20px 48px" }}>
      <Breadcrumbs
        items={[
          { label: t("setting.home", "Home"), to: "/" },
          { label: t("setting.explore", "Explore Courses") },
        ]}
      />

      <div style={{ marginBottom: "24px" }}>
        <h1 style={{ fontSize: "clamp(1.75rem, 3vw, 2.25rem)", marginBottom: "8px" }}>
          {t("setting.explore", "Explore Courses")}
        </h1>
        <p style={{ margin: 0 }}>
          Discover expert-led courses across design, engineering, data, business, and more.
        </p>
      </div>

      {/* Category Chips */}
      <div
        style={{
          display: "flex",
          gap: "10px",
          overflowX: "auto",
          paddingBottom: "10px",
          marginBottom: "20px",
        }}
        role="tablist"
        aria-label="Course categories"
      >
        {CATEGORIES.map((cat) => {
          const active = category.toLowerCase() === cat.name.toLowerCase();
          return (
            <button
              key={cat.name}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setCategory(cat.name);
                setPage(1);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                padding: "8px 16px",
                borderRadius: "9999px",
                border: `1px solid ${active ? "var(--brand)" : "var(--border)"}`,
                backgroundColor: active ? "var(--brand)" : "var(--bg-card)",
                color: active ? "#ffffff" : "var(--text-primary)",
                fontSize: "0.88rem",
                fontWeight: 500,
                whiteSpace: "nowrap",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              {cat.icon && (
                <img
                  src={cat.icon}
                  alt=""
                  aria-hidden="true"
                  style={{ width: "16px", height: "16px", objectFit: "contain" }}
                />
              )}
              <span>{cat.name}</span>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Toolbar */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(220px, 1.8fr) repeat(4, minmax(140px, 1fr))",
          gap: "12px",
          alignItems: "center",
          marginBottom: "18px",
        }}
        className="explore-toolbar"
      >
        <SearchBar
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search courses, instructors, or topics..."
          ariaLabel="Search courses"
        />
        <FilterDropdown
          label="Price"
          value={priceRange}
          options={PRICE_OPTIONS}
          onChange={(val) => {
            setPriceRange(val);
            setPage(1);
          }}
        />
        <FilterDropdown
          label="Level"
          value={level}
          options={LEVEL_OPTIONS}
          onChange={(val) => {
            setLevel(val);
            setPage(1);
          }}
        />
        <FilterDropdown
          label="Duration"
          value={durationFilter}
          options={DURATION_OPTIONS}
          onChange={(val) => {
            setDurationFilter(val);
            setPage(1);
          }}
        />
        <FilterDropdown
          label="Sort"
          value={sort}
          options={SORT_OPTIONS}
          onChange={(val) => {
            setSort(val);
            setPage(1);
          }}
        />
      </div>

      {/* Results Count + Clear */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: "20px",
          color: "var(--text-secondary)",
          fontSize: "0.92rem",
        }}
      >
        <span>
          Showing <strong>{filteredCourses.length}</strong>{" "}
          {filteredCourses.length === 1 ? "course" : "courses"}
          {category !== "All" ? ` in ${category}` : ""}
        </span>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            <RotateCcw size={14} />
            <span>Reset Filters</span>
          </Button>
        )}
      </div>

      {/* Main Grid */}
      {loading ? (
        <LoadingState message="Loading courses..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={loadCourses} />
      ) : paginatedCourses.length === 0 ? (
        <EmptyState
          title="No matching courses"
          message="Try adjusting your search or clearing one of your active filters."
          actionLabel={hasActiveFilters ? "Reset Filters" : undefined}
          onAction={hasActiveFilters ? resetFilters : undefined}
        />
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(275px, 1fr))",
              gap: "20px",
            }}
          >
            {paginatedCourses.map((course) => (
              <CourseCard
                key={course._id}
                course={course}
                className="home-course-item"
                onClick={() => navigate(`/courses/${course._id}`, { state: { course } })}
              />
            ))}
          </div>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            onPageChange={(nextPage) => {
              setPage(nextPage);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </>
      )}
    </div>
  );
}

export default Explore;
