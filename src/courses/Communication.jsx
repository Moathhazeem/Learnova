import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  MessageSquare,
  CheckCheck,
  Check,
  Trash2,
} from "lucide-react";
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
} from "../services/api";
import {
  Breadcrumbs,
  SearchBar,
  FilterDropdown,
  LoadingState,
  ErrorMessage,
  EmptyState,
  Toast,
  Button,
} from "../components";
import MessagesView from "../components/MessagesView";
import "./Communication.css";

const CATEGORY_OPTIONS = [
  { label: "All Categories", value: "all" },
  { label: "Course Updates", value: "course" },
  { label: "Achievements", value: "completion" },
  { label: "Assignments", value: "assignment" },
  { label: "Messages", value: "message" },
  { label: "Orders", value: "order" },
  { label: "Reviews", value: "review" },
  { label: "System", value: "system" },
];

const TYPE_LABELS = {
  course: "Course Update",
  completion: "Achievement",
  assignment: "Assignment",
  message: "Message",
  order: "Order",
  review: "Review",
  system: "System",
};

function Communication() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("notifications"); // notifications | messages

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [search, setSearch] = useState("");
  const [readFilter, setReadFilter] = useState("all"); // all | unread | read
  const [category, setCategory] = useState("all");

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3000);
  };

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getNotifications();
      setNotifications(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notifications.filter((n) => {
      if (readFilter === "unread" && n.isRead) return false;
      if (readFilter === "read" && !n.isRead) return false;
      if (category !== "all" && n.type !== category) return false;
      if (q && !(n.title || "").toLowerCase().includes(q) && !(n.message || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [notifications, readFilter, category, search]);

  const handleMarkRead = async (item, nextState = true) => {
    try {
      const res = await markNotificationRead(item._id, nextState);
      if (res?.data) {
        setNotifications((prev) => prev.map((n) => (n._id === item._id ? res.data : n)));
      }
    } catch {
      showNotice("error", "Could not update notification.");
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      showNotice("success", "All notifications marked as read.");
    } catch {
      showNotice("error", "Failed to mark all as read.");
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      showNotice("success", "Notification deleted.");
    } catch {
      showNotice("error", "Failed to delete notification.");
    }
  };

  return (
    <div style={{ maxWidth: "1240px", margin: "28px auto", padding: "0 20px 64px" }}>
      <Toast notice={notice} onClose={() => setNotice(null)} />
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Communication" }]} />

      <div style={{ marginBottom: "20px" }}>
        <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.2rem)", marginBottom: "6px" }}>
          Communication Center
        </h1>
        <p style={{ margin: 0 }}>
          Stay up to date with course notifications and message your instructors or classmates.
        </p>
      </div>

      {/* Main Tabs */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: "22px",
          paddingBottom: "14px",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <Button
          variant={activeTab === "notifications" ? "primary" : "secondary"}
          onClick={() => setActiveTab("notifications")}
        >
          <Bell size={16} />
          <span>Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}</span>
        </Button>
        <Button
          variant={activeTab === "messages" ? "primary" : "secondary"}
          onClick={() => setActiveTab("messages")}
        >
          <MessageSquare size={16} />
          <span>Messages</span>
        </Button>
      </div>

      {activeTab === "messages" ? (
        <MessagesView />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Notification Toolbar */}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", flex: 1, minWidth: "240px" }}>
              <div style={{ flex: 1, minWidth: "200px", maxWidth: "340px" }}>
                <SearchBar value={search} onChange={setSearch} placeholder="Search notifications..." />
              </div>
              <FilterDropdown
                label="Status"
                value={readFilter}
                options={[
                  { label: "All", value: "all" },
                  { label: "Unread", value: "unread" },
                  { label: "Read", value: "read" },
                ]}
                onChange={setReadFilter}
              />
              <FilterDropdown
                label="Category"
                value={category}
                options={CATEGORY_OPTIONS}
                onChange={setCategory}
              />
            </div>

            {unreadCount > 0 && (
              <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
                <CheckCheck size={16} />
                <span>Mark All Read</span>
              </Button>
            )}
          </div>

          {loading ? (
            <LoadingState message="Loading notifications..." />
          ) : error ? (
            <ErrorMessage message={error} onRetry={loadNotifications} />
          ) : filteredNotifications.length === 0 ? (
            <EmptyState
              icon={<Bell size={24} />}
              title="No notifications"
              message={notifications.length === 0 ? "You're all caught up!" : "No notifications match your current filters."}
            />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {filteredNotifications.map((item) => (
                <article
                  key={item._id}
                  style={{
                    background: item.isRead ? "var(--bg-card)" : "var(--brand-light)",
                    border: `1px solid ${item.isRead ? "var(--border)" : "var(--brand)"}`,
                    borderRadius: "var(--radius-md)",
                    padding: "16px 18px",
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <div
                    style={{ flex: 1, minWidth: "220px", cursor: item.link ? "pointer" : "default" }}
                    onClick={() => {
                      if (!item.isRead) handleMarkRead(item, true);
                      if (item.link) navigate(item.link);
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          padding: "2px 8px",
                          borderRadius: "9999px",
                          background: "var(--bg-secondary)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {TYPE_LABELS[item.type] || "Update"}
                      </span>
                      <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {item.title && <strong style={{ display: "block", fontSize: "0.96rem" }}>{item.title}</strong>}
                    <p style={{ margin: "2px 0 0", fontSize: "0.9rem" }}>{item.message}</p>
                  </div>

                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleMarkRead(item, !item.isRead)}
                      title={item.isRead ? "Mark as unread" : "Mark as read"}
                    >
                      <Check size={15} />
                      <span>{item.isRead ? "Unread" : "Read"}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(item._id)}
                      aria-label="Delete notification"
                    >
                      <Trash2 size={15} color="#dc2626" />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default Communication;
