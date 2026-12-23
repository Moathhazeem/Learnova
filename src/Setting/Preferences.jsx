import { useState, useEffect } from "react";
import { Save } from "lucide-react";
import i18n from "../config/i18n";
import { useAuth } from "../context/AuthContext";
import { updateUserProfile } from "../services/api";
import SettingsLayout from "../components/SettingsLayout";
import { Toast, Button, FormField, SelectField, TextInput } from "../components";
import "./Preferences.css";

function Preferences() {
  const { user, updateUser } = useAuth();
  const [language, setLanguage] = useState(user?.preferences?.language || "en");
  const [theme, setTheme] = useState(user?.preferences?.theme || "light");
  const [autoplayVideos, setAutoplayVideos] = useState(user?.preferences?.autoplayVideos ?? true);
  const [timezone, setTimezone] = useState(user?.preferences?.timezone || "UTC");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!user?.preferences) return;
    setLanguage(user.preferences.language || "en");
    setTheme(user.preferences.theme || "light");
    setAutoplayVideos(user.preferences.autoplayVideos ?? true);
    setTimezone(user.preferences.timezone || "UTC");
  }, [user]);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3500);
  };

  const applyThemeAndLanguage = (nextLang, nextTheme) => {
    i18n.changeLanguage(nextLang);
    document.documentElement.lang = nextLang;
    document.documentElement.dir = nextLang === "ar" ? "rtl" : "ltr";

    if (nextTheme === "dark") {
      document.body.classList.add("dark");
    } else if (nextTheme === "light") {
      document.body.classList.remove("dark");
    } else {
      const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
      document.body.classList.toggle("dark", Boolean(prefersDark));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateUserProfile({
        preferences: { language, theme, autoplayVideos, timezone },
      });
      if (res?.user) {
        updateUser(res.user);
        applyThemeAndLanguage(language, theme);
        showNotice("success", "Preferences saved!");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Failed to save preferences.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsLayout title="Preferences" subtitle="Customize your language, theme, and learning playback experience.">
      <Toast notice={notice} onClose={() => setNotice(null)} />

      <form
        onSubmit={handleSave}
        style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-lg)",
          padding: "24px",
          display: "flex",
          flexDirection: "column",
          gap: "18px",
        }}
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
          <FormField label="Language">
            <SelectField
              value={language}
              options={[
                { label: "English (LTR)", value: "en" },
                { label: "Arabic (RTL)", value: "ar" },
              ]}
              onChange={(e) => setLanguage(e.target.value)}
            />
          </FormField>

          <FormField label="Theme">
            <SelectField
              value={theme}
              options={[
                { label: "Light", value: "light" },
                { label: "Dark", value: "dark" },
                { label: "System Default", value: "system" },
              ]}
              onChange={(e) => setTheme(e.target.value)}
            />
          </FormField>
        </div>

        <FormField label="Timezone">
          <TextInput value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="UTC" />
        </FormField>

        <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", fontSize: "0.94rem" }}>
          <input
            type="checkbox"
            checked={autoplayVideos}
            onChange={(e) => setAutoplayVideos(e.target.checked)}
          />
          <span>Autoplay next lesson video automatically</span>
        </label>

        <div>
          <Button type="submit" loading={saving}>
            <Save size={16} />
            <span>Save Preferences</span>
          </Button>
        </div>
      </form>
    </SettingsLayout>
  );
}

export default Preferences;
