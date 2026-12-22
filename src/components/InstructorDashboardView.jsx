import { useState, useEffect, useCallback, createElement } from "react";
import { Users, Activity, DollarSign, Award, Info } from "lucide-react";
import { getInstructorAnalytics } from "../services/api";
import {
  FilterDropdown,
  DataTable,
  LoadingState,
  ErrorMessage,
  EmptyState,
  ProgressBar,
} from "./index";

const PIE_COLORS = ["#0789E5", "#16a34a", "#7c3aed", "#ea580c", "#0891b2", "#db2777"];

function BarSeriesChart({ data = [], valuePrefix = "", color = "#0789E5", emptyMessage = "No data for this period." }) {
  const maxVal = Math.max(...data.map((d) => d.value), 0);
  if (maxVal === 0) {
    return <EmptyState message={emptyMessage} />;
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`, gap: "6px", alignItems: "end", height: "180px", paddingTop: "16px" }}>
      {data.map((d) => {
        const pct = maxVal > 0 ? Math.max((d.value / maxVal) * 100, d.value > 0 ? 6 : 0) : 0;
        return (
          <div key={d.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end", gap: "6px" }}>
            <span style={{ fontSize: "0.72rem", color: "var(--text-secondary)", fontWeight: 600 }}>
              {d.value > 0 ? `${valuePrefix}${d.value}` : ""}
            </span>
            <div
              title={`${d.label}: ${valuePrefix}${d.value}`}
              style={{
                width: "100%",
                maxWidth: "34px",
                height: `${pct}%`,
                background: color,
                borderRadius: "6px 6px 0 0",
                transition: "height 0.25s ease",
                minHeight: d.value > 0 ? "6px" : "2px",
                opacity: d.value > 0 ? 1 : 0.2,
              }}
            />
            <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function HorizontalBars({ items = [], valueKey, valuePrefix = "", emptyMessage = "No records yet." }) {
  const maxVal = Math.max(...items.map((i) => Number(i[valueKey]) || 0), 0);
  if (!items.length || maxVal === 0) {
    return <EmptyState message={emptyMessage} />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      {items.map((item, idx) => {
        const val = Number(item[valueKey]) || 0;
        const pct = maxVal > 0 ? (val / maxVal) * 100 : 0;
        return (
          <div key={item._id || item.title} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem", gap: "8px" }}>
              <span style={{ fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {item.title}
              </span>
              <strong style={{ flexShrink: 0 }}>
                {valuePrefix}
                {val}
              </strong>
            </div>
            <div style={{ height: "10px", background: "var(--bg-secondary)", borderRadius: "9999px", overflow: "hidden" }}>
              <div
                style={{
                  width: `${pct}%`,
                  height: "100%",
                  background: PIE_COLORS[idx % PIE_COLORS.length],
                  borderRadius: "9999px",
                  transition: "width 0.25s ease",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function InstructorDashboardView() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [courseId, setCourseId] = useState("all");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { year };
      if (courseId && courseId !== "all") params.courseId = courseId;
      const res = await getInstructorAnalytics(params);
      setAnalytics(res?.data || null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load instructor analytics.");
    } finally {
      setLoading(false);
    }
  }, [year, courseId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading && !analytics) {
    return <LoadingState message="Loading analytics from MongoDB..." />;
  }
  if (error) {
    return <ErrorMessage message={error} onRetry={loadAnalytics} />;
  }
  if (!analytics) {
    return <EmptyState message="No analytics data available yet." />;
  }

  const {
    summary,
    availableYears = [],
    coursesList = [],
    enrollmentGrowth = [],
    activeByMonth = [],
    participantDistribution = [],
    courseProfitability = [],
    topPerformingCourses = [],
  } = analytics;

  const yearOptions = availableYears.map((y) => ({ label: String(y), value: String(y) }));
  const courseOptions = [
    { label: "All Courses", value: "all" },
    ...coursesList.map((c) => ({ label: c.title, value: c._id })),
  ];

  const cards = [
    { label: "Total Students", value: summary.totalStudents, icon: Users, color: "var(--brand)" },
    { label: "Active Participants (30d)", value: summary.activeParticipants, icon: Activity, color: "#16a34a" },
    { label: "Total Revenue", value: `$${summary.totalRevenue}`, icon: DollarSign, color: "#7c3aed" },
    { label: "Course Completion", value: `${summary.courseCompletionRate}%`, icon: Award, color: "#ea580c" },
  ];

  const tableColumns = [
    { key: "title", label: "Course" },
    { key: "category", label: "Category" },
    { key: "enrollments", label: "Enrollments" },
    {
      key: "avgCompletion",
      label: "Avg. Completion",
      render: (row) => <ProgressBar value={row.avgCompletion} showPercent />,
    },
    {
      key: "revenue",
      label: "Revenue",
      render: (row) => <strong>${row.revenue}</strong>,
    },
    {
      key: "rating",
      label: "Rating",
      render: (row) => Number(row.rating || 0).toFixed(1),
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
      {/* Filters Bar */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
        <h2 style={{ margin: 0, fontSize: "1.35rem" }}>Analytics Overview</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
          <FilterDropdown label="Year" value={year} options={yearOptions} onChange={setYear} />
          <FilterDropdown label="Course" value={courseId} options={courseOptions} onChange={setCourseId} />
        </div>
      </div>

      {/* Revenue Note if 0 paid orders */}
      {summary.paidOrdersCount === 0 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "10px 14px",
            borderRadius: "var(--radius-md)",
            background: "var(--bg-secondary)",
            border: "1px solid var(--border)",
            fontSize: "0.85rem",
            color: "var(--text-secondary)",
          }}
        >
          <Info size={16} color="var(--brand)" style={{ flexShrink: 0 }} />
          <span>
            Revenue is computed strictly from paid <code>Order</code> records in MongoDB. No paid orders exist yet for this selection.
          </span>
        </div>
      )}

      {/* Analytics Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "14px" }}>
        {cards.map(({ label, value, icon, color }) => (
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
                width: "46px",
                height: "46px",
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
              <div style={{ fontSize: "1.45rem", fontWeight: 700, color: "var(--text-primary)" }}>{value}</div>
              <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "18px" }}>
        <section style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "20px" }}>
          <h3 style={{ margin: "0 0 12px", fontSize: "1.05rem" }}>Enrollment Growth ({year})</h3>
          <BarSeriesChart data={enrollmentGrowth} color="#0789E5" emptyMessage={`No enrollments recorded in ${year}.`} />
        </section>

        <section style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "20px" }}>
          <h3 style={{ margin: "0 0 12px", fontSize: "1.05rem" }}>Active Participants ({year})</h3>
          <BarSeriesChart data={activeByMonth} color="#16a34a" emptyMessage={`No participant activity recorded in ${year}.`} />
        </section>
      </div>

      {/* Charts Row 2 */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "18px" }}>
        <section style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "20px" }}>
          <h3 style={{ margin: "0 0 14px", fontSize: "1.05rem" }}>Participant Distribution</h3>
          <HorizontalBars items={participantDistribution} valueKey="enrollments" emptyMessage="No enrollments across your courses yet." />
        </section>

        <section style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "20px" }}>
          <h3 style={{ margin: "0 0 14px", fontSize: "1.05rem" }}>Course Profitability ({year})</h3>
          <HorizontalBars items={courseProfitability} valueKey="revenue" valuePrefix="$" emptyMessage={`No paid order revenue recorded in ${year}.`} />
        </section>
      </div>

      {/* Top Performing Courses Table */}
      <section>
        <h3 style={{ margin: "0 0 12px", fontSize: "1.1rem" }}>Top Performing Courses</h3>
        <DataTable
          columns={tableColumns}
          rows={topPerformingCourses}
          emptyMessage="Publish a course to start tracking performance."
        />
      </section>
    </div>
  );
}

export default InstructorDashboardView;
