import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Download, Trash2, Save } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { updateUserProfile, exportUserData, deleteUserAccount } from "../services/api";
import SettingsLayout from "../components/SettingsLayout";
import { Toast, Button, Modal, FormField, TextInput } from "../components";
import "./Privacy.css";

function Privacy() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [profileVisible, setProfileVisible] = useState(user?.privacySettings?.profileVisible ?? true);
  const [showEnrolledCourses, setShowEnrolledCourses] = useState(user?.privacySettings?.showEnrolledCourses ?? false);
  const [allowMessages, setAllowMessages] = useState(user?.privacySettings?.allowMessages ?? true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!user?.privacySettings) return;
    setProfileVisible(user.privacySettings.profileVisible ?? true);
    setShowEnrolledCourses(user.privacySettings.showEnrolledCourses ?? false);
    setAllowMessages(user.privacySettings.allowMessages ?? true);
  }, [user]);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3500);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await updateUserProfile({
        privacySettings: { profileVisible, showEnrolledCourses, allowMessages },
      });
      if (res?.user) {
        updateUser(res.user);
        showNotice("success", "Privacy settings saved.");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Failed to save privacy settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadData = async () => {
    setExporting(true);
    try {
      const res = await exportUserData();
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `learnova-account-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showNotice("success", "Account data downloaded.");
    } catch {
      showNotice("error", "Could not export account data.");
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (confirmText !== "DELETE") {
      showNotice("error", "Please type DELETE to confirm.");
      return;
    }
    setDeleting(true);
    try {
      await deleteUserAccount("DELETE");
      logout();
      navigate("/");
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not delete account.");
      setDeleting(false);
    }
  };

  return (
    <SettingsLayout title="Privacy" subtitle="Control profile visibility, data exports, and account removal.">
      <Toast notice={notice} onClose={() => setNotice(null)} />

      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <section
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            padding: "24px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          <h2 style={{ fontSize: "1.15rem", margin: 0 }}>Visibility & Sharing</h2>

          <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
            <input type="checkbox" checked={profileVisible} onChange={(e) => setProfileVisible(e.target.checked)} />
            <span>Make my profile visible to other Learnova learners</span>
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
            <input type="checkbox" checked={showEnrolledCourses} onChange={(e) => setShowEnrolledCourses(e.target.checked)} />
            <span>Share my course progress on my profile</span>
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
            <input type="checkbox" checked={allowMessages} onChange={(e) => setAllowMessages(e.target.checked)} />
            <span>Allow instructors and classmates to send me messages</span>
          </label>

          <div style={{ paddingTop: "6px" }}>
            <Button loading={saving} onClick={handleSave}>
              <Save size={16} />
              <span>Save Privacy Settings</span>
            </Button>
          </div>
        </section>

        {/* Export Data */}
        <section
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            padding: "24px",
          }}
        >
          <h2 style={{ fontSize: "1.15rem", margin: "0 0 8px" }}>Download Your Data</h2>
          <p style={{ fontSize: "0.9rem", marginBottom: "14px" }}>
            Export a JSON copy of your profile, enrollments, and order history (excludes sensitive tokens/passwords).
          </p>
          <Button variant="secondary" loading={exporting} onClick={handleDownloadData}>
            <Download size={16} />
            <span>Download Data</span>
          </Button>
        </section>

        {/* Danger Zone */}
        <section
          style={{
            background: "var(--bg-card)",
            border: "1px solid #fecaca",
            borderRadius: "var(--radius-lg)",
            padding: "24px",
          }}
        >
          <h2 style={{ fontSize: "1.15rem", margin: "0 0 8px", color: "#dc2626" }}>Delete Account</h2>
          <p style={{ fontSize: "0.9rem", marginBottom: "14px" }}>
            Permanently remove your Learnova account. This action cannot be undone.
          </p>
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={16} />
            <span>Delete Account</span>
          </Button>
        </section>
      </div>

      <Modal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Confirm Account Deletion"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="danger" loading={deleting} onClick={handleDeleteAccount}>
              Permanently Delete
            </Button>
          </>
        }
      >
        <p style={{ marginBottom: "12px", fontSize: "0.92rem" }}>
          Type <strong>DELETE</strong> below to confirm permanent account removal.
        </p>
        <FormField>
          <TextInput
            placeholder="DELETE"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
          />
        </FormField>
      </Modal>
    </SettingsLayout>
  );
}

export default Privacy;
