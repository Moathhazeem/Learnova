import { useState, useEffect } from "react";
import { Save } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { updateUserProfile } from "../services/api";
import SettingsLayout from "../components/SettingsLayout";
import { Toast, Button } from "../components";
import "./Notification.css";

function Notification() {
  const { user, updateUser } = useAuth();
  const [settings, setSettings] = useState({
    emailUpdates: user?.notificationSettings?.emailUpdates ?? true,
    courseAnnouncements: user?.notificationSettings?.courseAnnouncements ?? true,
    assignmentReminders: user?.notificationSettings?.assignmentReminders ?? true,
    messages: user?.notificationSettings?.messages ?? true,
    promotions: user?.notificationSettings?.promotions ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!user?.notificationSettings) return;
    setSettings({
      emailUpdates: user.notificationSettings.emailUpdates ?? true,
      courseAnnouncements: user.notificationSettings.courseAnnouncements ?? true,
      assignmentReminders: user.notificationSettings.assignmentReminders ?? true,
      messages: user.notificationSettings.messages ?? true,
      promotions: user.notificationSettings.promotions ?? false,
    });
  }, [user]);

  const toggle = (key) => setSettings((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await updateUserProfile({ notificationSettings: settings });
      if (res?.user) {
        updateUser(res.user);
        setNotice({ type: "success", text: "Notification preferences saved." });
        setTimeout(() => setNotice(null), 3000);
      }
    } catch (err) {
      setNotice({ type: "error", text: err.response?.data?.message || "Failed to save preferences." });
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const ITEMS = [
    { key: "courseAnnouncements", label: "Course Updates & Announcements", desc: "Receive alerts when instructors publish new lessons or reviews." },
    { key: "assignmentReminders", label: "Assignment Reminders", desc: "Get notified about upcoming deadlines and graded submissions." },
    { key: "messages", label: "Direct Messages", desc: "Notify me when I receive a message from an instructor or student." },
    { key: "emailUpdates", label: "Order & Completion Summaries", desc: "Receive updates for completed courses and checkout orders." },
    { key: "promotions", label: "Promotions & Offers", desc: "Occasional updates about discounts and new course launches." },
  ];

  return (
    <SettingsLayout title="Notification" subtitle="Choose which Learnova notifications you want to receive.">
      <Toast notice={notice} onClose={() => setNotice(null)} />
      <section
        style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-lg)",
          padding: "24px",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        {ITEMS.map(({ key, label, desc }) => (
          <label
            key={key}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "12px",
              paddingBottom: "12px",
              borderBottom: "1px solid var(--border)",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={settings[key]}
              onChange={() => toggle(key)}
              style={{ marginTop: "4px" }}
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: "0.94rem" }}>{label}</div>
              <div style={{ fontSize: "0.84rem", color: "var(--text-secondary)" }}>{desc}</div>
            </div>
          </label>
        ))}

        <div>
          <Button loading={saving} onClick={handleSave}>
            <Save size={16} />
            <span>Save Notification Settings</span>
          </Button>
        </div>
      </section>
    </SettingsLayout>
  );
}

export default Notification;
