import { createElement } from "react";
import { Link, useLocation } from "react-router-dom";
import { User, Shield, Sliders, Lock, Bell, CreditCard } from "lucide-react";
import { Breadcrumbs } from "./index";

const SETTINGS_TABS = [
  { to: "/settings/profile", label: "Profile", icon: User, aliases: ["/setting/profile"] },
  { to: "/settings/security", label: "Security", icon: Shield, aliases: ["/setting/security"] },
  { to: "/settings/preferences", label: "Preferences", icon: Sliders, aliases: ["/setting/preferences"] },
  { to: "/settings/privacy", label: "Privacy", icon: Lock, aliases: ["/setting/privacy"] },
  { to: "/settings/notifications", label: "Notification", icon: Bell, aliases: ["/setting/notification"] },
  { to: "/settings/payment", label: "Payment", icon: CreditCard, aliases: ["/setting/payment"] },
];

function SettingsLayout({ title = "Settings", subtitle, children }) {
  const location = useLocation();
  const path = location.pathname.toLowerCase();

  return (
    <div style={{ maxWidth: "1100px", margin: "28px auto", padding: "0 20px 64px" }}>
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Settings", to: "/settings/profile" },
          { label: title },
        ]}
      />

      <div style={{ marginBottom: "20px" }}>
        <h1 style={{ fontSize: "clamp(1.6rem, 3vw, 2.1rem)", marginBottom: "4px" }}>{title}</h1>
        {subtitle && <p style={{ margin: 0 }}>{subtitle}</p>}
      </div>

      {/* Shared Tabs Bar */}
      <nav
        aria-label="Settings sections"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          marginBottom: "24px",
          paddingBottom: "14px",
          borderBottom: "1px solid var(--border)",
        }}
      >
        {SETTINGS_TABS.map(({ to, label, icon, aliases }) => {
          const isActive = path === to || aliases.includes(path);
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
      </nav>

      {children}
    </div>
  );
}

export default SettingsLayout;
