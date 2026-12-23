import { useState } from "react";
import { ShieldCheck, KeyRound, Smartphone } from "lucide-react";
import { changePassword } from "../services/api";
import { useAuth } from "../context/AuthContext";
import SettingsLayout from "../components/SettingsLayout";
import { Toast, Button, FormField, TextInput } from "../components";
import "./Security.css";

function Security() {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  // Phone verification UI state (demo 6-digit verification)
  const [phone, setPhone] = useState(user?.phoneNumber || "");
  const [codeSent, setCodeSent] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3500);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      showNotice("error", "Please complete all password fields.");
      return;
    }
    if (newPassword !== confirmPassword) {
      showNotice("error", "New passwords do not match.");
      return;
    }
    if (newPassword.length < 8) {
      showNotice("error", "Password must be at least 8 characters.");
      return;
    }

    setSaving(true);
    try {
      const res = await changePassword({ currentPassword, newPassword, confirmPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showNotice("success", res?.message || "Password updated successfully.");
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Failed to update password.");
    } finally {
      setSaving(false);
    }
  };

  const handleSendPhoneCode = () => {
    if (!phone.trim()) {
      showNotice("error", "Enter a phone number first.");
      return;
    }
    setCodeSent(true);
    showNotice("info", "Demo SMS verification code prepared (enter any 6 digits).");
  };

  const handleVerifyPhone = () => {
    if (!/^\d{6}$/.test(verifyCode.trim())) {
      showNotice("error", "Please enter a valid 6-digit code.");
      return;
    }
    setPhoneVerified(true);
    setCodeSent(false);
    showNotice("success", "Phone verification confirmed (demo mode).");
  };

  return (
    <SettingsLayout title="Security" subtitle="Update your password and manage account recovery options.">
      <Toast notice={notice} onClose={() => setNotice(null)} />

      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        {/* Change Password */}
        <form
          onSubmit={handlePasswordSubmit}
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
          <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1.15rem", margin: 0 }}>
            <KeyRound size={18} color="var(--brand)" />
            <span>Change Password</span>
          </h2>
          <FormField label="Current Password" required>
            <TextInput type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </FormField>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
            <FormField label="New Password" required hint="Minimum 8 characters">
              <TextInput type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </FormField>
            <FormField label="Confirm New Password" required>
              <TextInput type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </FormField>
          </div>
          <div>
            <Button type="submit" loading={saving}>Update Password</Button>
          </div>
        </form>

        {/* Phone Verification */}
        <section
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            padding: "24px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "1.15rem", margin: 0 }}>
            <Smartphone size={18} color="var(--brand)" />
            <span>Phone & SMS Recovery</span>
          </h2>
          {phoneVerified && (
            <div style={{ color: "#15803d", fontSize: "0.9rem", fontWeight: 600 }}>
              <ShieldCheck size={16} style={{ verticalAlign: "middle", marginInlineEnd: "6px" }} />
              Phone number verified (demo).
            </div>
          )}
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "flex-end" }}>
            <div style={{ flex: 1, minWidth: "220px" }}>
              <FormField label="Recovery Phone Number">
                <TextInput value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 555 0100" />
              </FormField>
            </div>
            <Button variant="secondary" onClick={handleSendPhoneCode}>
              Send 6-Digit Code
            </Button>
          </div>

          {codeSent && (
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "flex-end", marginTop: "6px" }}>
              <div style={{ width: "180px" }}>
                <FormField label="6-Digit Code">
                  <TextInput
                    maxLength={6}
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                  />
                </FormField>
              </div>
              <Button onClick={handleVerifyPhone}>Verify Code</Button>
            </div>
          )}
        </section>

        {/* Active Session */}
        <section
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            padding: "24px",
          }}
        >
          <h2 style={{ fontSize: "1.15rem", margin: "0 0 10px" }}>Active Session</h2>
          <p style={{ margin: 0, fontSize: "0.9rem" }}>
            Currently signed in as <strong>{user?.email}</strong> ({user?.provider || "local"} authentication).
          </p>
        </section>
      </div>
    </SettingsLayout>
  );
}

export default Security;
