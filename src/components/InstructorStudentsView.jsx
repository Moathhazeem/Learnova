import { useState, useEffect, useMemo, useCallback, createElement } from "react";
import { useNavigate } from "react-router-dom";
import { Users, CheckCircle2, Star, DollarSign, MessageSquare } from "lucide-react";
import { getInstructorStudents } from "../services/api";
import {
  DataTable,
  ProgressBar,
  LoadingState,
  ErrorMessage,
  EmptyState,
  Button,
} from "./index";

function InstructorStudentsView() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activityFilter, setActivityFilter] = useState("all"); // all | active | inactive

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getInstructorStudents();
      setData(res?.data || null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load student analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const students = data?.students;
  const filteredStudents = useMemo(() => {
    const list = students || [];
    if (activityFilter === "active") return list.filter((s) => s.isActive);
    if (activityFilter === "inactive") return list.filter((s) => !s.isActive);
    return list;
  }, [students, activityFilter]);

  if (loading) return <LoadingState message="Loading student analytics..." />;
  if (error) return <ErrorMessage message={error} onRetry={loadData} />;
  if (!data) return <EmptyState message="No student records found." />;

  const {
    summary,
    mostActive = [],
    mostInactive = [],
    topPerformingLessons = [],
    lessonsNeedingAttention = [],
    studentActivity = [],
  } = data;

  const cards = [
    { label: "Total Students", value: summary.totalStudents, icon: Users, color: "var(--brand)" },
    { label: "Completion Rate", value: `${summary.completionRate}%`, icon: CheckCircle2, color: "#16a34a" },
    { label: "Average Rating", value: Number(summary.avgRating || 0).toFixed(1), icon: Star, color: "#d97706" },
    { label: "Monthly Revenue", value: `$${summary.monthlyRevenue}`, icon: DollarSign, color: "#7c3aed" },
  ];

  const maxActivity = Math.max(...studentActivity.map((a) => a.value), 0);

  const columns = [
    {
      key: "name",
      label: "Student",
      render: (row) => (
        <div>
          <strong>{row.name}</strong>
          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>{row.email}</div>
        </div>
      ),
    },
    { key: "coursesCount", label: "Courses" },
    {
      key: "avgProgress",
      label: "Avg. Progress",
      render: (row) => <ProgressBar value={row.avgProgress} showPercent />,
    },
    {
      key: "isActive",
      label: "Status",
      render: (row) => (
        <span
          style={{
            padding: "3px 10px",
            borderRadius: "9999px",
            fontSize: "0.78rem",
            fontWeight: 600,
            background: row.isActive ? "#dcfce7" : "var(--bg-secondary)",
            color: row.isActive ? "#15803d" : "var(--text-secondary)",
          }}
        >
          {row.isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Action",
      render: (row) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            navigate("/teacher/messages", {
              state: { recipientId: row._id, recipientName: row.name },
            })
          }
        >
          <MessageSquare size={14} />
          <span>Message</span>
        </Button>
      ),
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
      {/* Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px" }}>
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
            <div style={{ width: "44px", height: "44px", borderRadius: "var(--radius-md)", background: "var(--bg-secondary)", display: "flex", alignItems: "center", justifyContent: "center", color }}>
              {createElement(icon, { size: 22 })}
            </div>
            <div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700 }}>{value}</div>
              <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Activity Chart & Lecture Completion */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "18px" }}>
        <section style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "20px" }}>
          <h3 style={{ margin: "0 0 12px", fontSize: "1.05rem" }}>Student Activity (Last 6 Months)</h3>
          {maxActivity === 0 ? (
            <EmptyState message="No recent student activity recorded." />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "8px", alignItems: "end", height: "140px" }}>
              {studentActivity.map((item) => {
                const h = Math.max((item.value / maxActivity) * 100, item.value > 0 ? 10 : 0);
                return (
                  <div key={item.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end", gap: "4px" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: 600 }}>{item.value || ""}</span>
                    <div style={{ width: "100%", maxWidth: "36px", height: `${h}%`, background: "var(--brand)", borderRadius: "6px 6px 0 0", minHeight: "3px", opacity: item.value > 0 ? 1 : 0.2 }} />
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{item.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "20px" }}>
          <h3 style={{ margin: "0 0 14px", fontSize: "1.05rem" }}>Lecture Completion</h3>
          <ProgressBar value={summary.lectureCompletion || 0} label="Across all curriculum lessons" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "18px" }}>
            <div>
              <h4 style={{ fontSize: "0.86rem", color: "#15803d", margin: "0 0 6px" }}>Top Performing Lessons</h4>
              {topPerformingLessons.length === 0 ? (
                <p style={{ fontSize: "0.82rem", margin: 0 }}>No data yet.</p>
              ) : (
                topPerformingLessons.slice(0, 3).map((l) => (
                  <div key={l._id} style={{ fontSize: "0.82rem", marginBottom: "4px" }}>
                    {l.title} — <strong>{l.rate}%</strong>
                  </div>
                ))
              )}
            </div>
            <div>
              <h4 style={{ fontSize: "0.86rem", color: "#b45309", margin: "0 0 6px" }}>Needs Attention</h4>
              {lessonsNeedingAttention.length === 0 ? (
                <p style={{ fontSize: "0.82rem", margin: 0 }}>No data yet.</p>
              ) : (
                lessonsNeedingAttention.slice(0, 3).map((l) => (
                  <div key={l._id} style={{ fontSize: "0.82rem", marginBottom: "4px" }}>
                    {l.title} — <strong>{l.rate}%</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Most Active vs Most Inactive */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "18px" }}>
        <section style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "18px" }}>
          <h3 style={{ margin: "0 0 10px", fontSize: "1rem" }}>Most Active Students</h3>
          {mostActive.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.88rem" }}>No students yet.</p>
          ) : (
            mostActive.map((s) => (
              <div key={s._id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem", padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                <span>{s.name}</span>
                <strong>{s.avgProgress}%</strong>
              </div>
            ))
          )}
        </section>

        <section style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: "18px" }}>
          <h3 style={{ margin: "0 0 10px", fontSize: "1rem" }}>Most Inactive Students</h3>
          {mostInactive.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.88rem" }}>No students yet.</p>
          ) : (
            mostInactive.map((s) => (
              <div key={s._id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem", padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                <span>{s.name}</span>
                <span style={{ color: "var(--text-muted)" }}>{new Date(s.lastAccessed).toLocaleDateString()}</span>
              </div>
            ))
          )}
        </section>
      </div>

      {/* Student Roster with Active / Inactive Filters */}
      <section>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "12px" }}>
          <h3 style={{ margin: 0, fontSize: "1.1rem" }}>Students ({filteredStudents.length})</h3>
          <div style={{ display: "flex", gap: "8px" }}>
            {[
              { id: "all", label: "All" },
              { id: "active", label: "Active" },
              { id: "inactive", label: "Inactive" },
            ].map((f) => (
              <Button
                key={f.id}
                size="sm"
                variant={activityFilter === f.id ? "primary" : "secondary"}
                onClick={() => setActivityFilter(f.id)}
              >
                {f.label}
              </Button>
            ))}
          </div>
        </div>
        <DataTable columns={columns} rows={filteredStudents} emptyMessage="No students match this filter." />
      </section>
    </div>
  );
}

export default InstructorStudentsView;
