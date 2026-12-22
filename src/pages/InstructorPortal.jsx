import { createElement } from "react";
import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, BookOpen, Users, ClipboardList, MessageSquare } from "lucide-react";
import { Breadcrumbs, EmptyState } from "../components";
import InstructorSubmissionsView from "../components/InstructorSubmissionsView";
import InstructorDashboardView from "../components/InstructorDashboardView";
import InstructorCoursesView from "../components/InstructorCoursesView";
import InstructorStudentsView from "../components/InstructorStudentsView";
import MessagesView from "../components/MessagesView";

const NAV_ITEMS = [
  { to: "/teacher/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/teacher/courses", label: "Courses", icon: BookOpen },
  { to: "/teacher/students", label: "Students", icon: Users },
  { to: "/teacher/assignments", label: "Assignments", icon: ClipboardList },
  { to: "/teacher/messages", label: "Messages", icon: MessageSquare },
];

/**
 * Shared protected shell for instructor routes.
 * Enforces navigation consistency across /teacher/* until full instructor features are wired.
 */
function InstructorPortal({ section = "Dashboard", description }) {
  const location = useLocation();
  const activeItem = NAV_ITEMS.find((item) => item.to === location.pathname) || NAV_ITEMS[0];
  const Icon = activeItem.icon;

  return (
    <div style={{ maxWidth: "1200px", margin: "32px auto", padding: "0 20px" }}>
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Instructor Portal", to: "/teacher/dashboard" },
          { label: section },
        ]}
      />

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          marginBottom: "24px",
          paddingBottom: "14px",
          borderBottom: "1px solid var(--border)",
        }}
      >
        {NAV_ITEMS.map(({ to, label, icon }) => {
          const isActive = location.pathname === to;
          return (
            <Link
              key={to}
              to={to}
              className={`ln-btn ln-btn--sm ${isActive ? "ln-btn--primary" : "ln-btn--secondary"}`}
            >
              {createElement(icon, { size: 15 })}
              <span>{label}</span>
            </Link>
          );
        })}
      </div>

      {section === "Dashboard" ? (
        <InstructorDashboardView />
      ) : section === "Courses" ? (
        <InstructorCoursesView />
      ) : section === "Students" ? (
        <InstructorStudentsView />
      ) : section === "Assignments" ? (
        <InstructorSubmissionsView />
      ) : section === "Messages" ? (
        <MessagesView />
      ) : (
        <EmptyState
          icon={<Icon size={24} />}
          title={`Instructor ${section}`}
          message={
            description ||
            `You are signed in as an instructor with access to the ${section.toLowerCase()} workspace. Management features will be connected to live MongoDB data in the instructor module.`
          }
        />
      )}
    </div>
  );
}

export default InstructorPortal;
