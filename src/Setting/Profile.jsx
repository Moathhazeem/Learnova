import { useState, useEffect } from "react";
import { Upload, Eye, Save } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { updateUserProfile } from "../services/api";
import SettingsLayout from "../components/SettingsLayout";
import {
  Toast,
  Button,
  FormField,
  TextInput,
  TextArea,
  Modal,
  resolveImageUrl,
} from "../components";
import "./Profile.css";

function Profile() {
  const { user, updateUser } = useAuth();
  const [firstName, setFirstName] = useState(user?.firstName || "");
  const [lastName, setLastName] = useState(user?.lastName || "");
  const [title, setTitle] = useState(user?.title || "");
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [interests, setInterests] = useState((user?.interests || []).join(", "));
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar ? resolveImageUrl(user.avatar) : "");
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!user) return;
    setFirstName(user.firstName || "");
    setLastName(user.lastName || "");
    setTitle(user.title || "");
    setPhoneNumber(user.phoneNumber || "");
    setBio(user.bio || "");
    setInterests((user.interests || []).join(", "));
    if (user.avatar) setAvatarPreview(resolveImageUrl(user.avatar));
  }, [user]);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3500);
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("firstName", firstName.trim());
      fd.append("lastName", lastName.trim());
      fd.append("title", title.trim());
      fd.append("phoneNumber", phoneNumber.trim());
      fd.append("bio", bio.trim());
      fd.append(
        "interests",
        JSON.stringify(
          interests
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        )
      );
      if (avatarFile) fd.append("avatar", avatarFile);

      const res = await updateUserProfile(fd);
      if (res?.user) {
        updateUser(res.user);
        setAvatarFile(null);
        showNotice("success", "Profile saved to MongoDB!");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsLayout title="Profile" subtitle="Manage your public identity, photo, and learning interests.">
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
        {/* Photo Upload */}
        <div style={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap" }}>
          <img
            src={avatarPreview || "/Photo/Dimitri Abdelhak.png"}
            alt="Profile avatar"
            style={{ width: "80px", height: "80px", borderRadius: "9999px", objectFit: "cover", border: "2px solid var(--border)" }}
          />
          <div>
            <label className="ln-btn ln-btn--secondary ln-btn--sm" style={{ cursor: "pointer" }}>
              <Upload size={15} />
              <span>Upload Profile Photo</span>
              <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleAvatarChange} />
            </label>
            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "6px" }}>
              JPG, PNG, or WebP. Role: <strong style={{ textTransform: "capitalize" }}>{user?.role || "student"}</strong>
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
          <FormField label="First Name" required>
            <TextInput value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </FormField>
          <FormField label="Last Name" required>
            <TextInput value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </FormField>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
          <FormField label="Email" hint="Account email address">
            <TextInput value={user?.email || ""} disabled />
          </FormField>
          <FormField label="Phone Number">
            <TextInput value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+1 555 0100" />
          </FormField>
        </div>

        <FormField label="Headline / Title">
          <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Product Designer & Lifelong Learner" />
        </FormField>

        <FormField label="Description / Bio">
          <TextArea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell learners and instructors a bit about yourself..." />
        </FormField>

        <FormField label="Industry / Interests (comma-separated)">
          <TextInput value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="UI/UX Design, Web Development, AI" />
        </FormField>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", paddingTop: "8px" }}>
          <Button type="submit" loading={saving}>
            <Save size={16} />
            <span>Save Changes</span>
          </Button>
          <Button type="button" variant="secondary" onClick={() => setPreviewOpen(true)}>
            <Eye size={16} />
            <span>Preview Profile</span>
          </Button>
        </div>
      </form>

      <Modal isOpen={previewOpen} onClose={() => setPreviewOpen(false)} title="Public Profile Preview" size="sm">
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "10px" }}>
          <img
            src={avatarPreview || "/Photo/Dimitri Abdelhak.png"}
            alt="Preview"
            style={{ width: "84px", height: "84px", borderRadius: "9999px", objectFit: "cover" }}
          />
          <h3 style={{ margin: 0 }}>{`${firstName} ${lastName}`.trim() || "Learnova Member"}</h3>
          <div style={{ color: "var(--brand)", fontWeight: 600, fontSize: "0.9rem" }}>{title || user?.role}</div>
          <p style={{ margin: 0, fontSize: "0.9rem" }}>{bio || "No bio added yet."}</p>
        </div>
      </Modal>
    </SettingsLayout>
  );
}

export default Profile;
