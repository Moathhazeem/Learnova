import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { Send, MessageSquare } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  getConversations,
  startConversation,
  getConversationMessages,
  sendMessage,
} from "../services/api";
import {
  SearchBar,
  FilterDropdown,
  LoadingState,
  ErrorMessage,
  EmptyState,
  Toast,
  Button,
  resolveImageUrl,
} from "./index";

function MessagesView() {
  const { user } = useAuth();
  const location = useLocation();
  const myId = String(user?.id || user?._id || "");

  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [search, setSearch] = useState("");
  const [readFilter, setReadFilter] = useState("all"); // all | unread | read
  const [roleFilter, setRoleFilter] = useState("all"); // all | student | instructor
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const endRef = useRef(null);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3000);
  };

  const getOtherParticipant = useCallback(
    (conv) => {
      return (conv?.participants || []).find((p) => String(p._id || p) !== myId) || conv?.participants?.[0];
    },
    [myId]
  );

  const loadConversations = useCallback(async () => {
    setError(null);
    try {
      const res = await getConversations();
      const list = Array.isArray(res?.data) ? res.data : [];
      setConversations(list);
      return list;
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load conversations.");
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load + optional recipient auto-open from navigation state
  useEffect(() => {
    let active = true;
    const recipientId = location.state?.recipientId;
    const courseId = location.state?.courseId;

    (async () => {
      const list = await loadConversations();
      if (!active) return;

      if (recipientId) {
        try {
          const started = await startConversation({ recipientId, courseId });
          if (started?.data && active) {
            setConversations((prev) => {
              const exists = prev.some((c) => c._id === started.data._id);
              return exists ? prev : [started.data, ...prev];
            });
            setSelectedId(started.data._id);
            return;
          }
        } catch {
          // Fall through to first conversation
        }
      }
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0]._id);
      }
    })();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state?.recipientId, location.state?.courseId]);

  const loadThread = useCallback(async (convId, silent = false) => {
    if (!convId) return;
    if (!silent) setLoadingMsgs(true);
    try {
      const res = await getConversationMessages(convId);
      const msgs = res?.data?.messages || [];
      setMessages(msgs);
      setConversations((prev) =>
        prev.map((c) => (c._id === convId ? { ...c, unreadCount: 0 } : c))
      );
    } catch {
      if (!silent) setMessages([]);
    } finally {
      if (!silent) setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return undefined;
    }
    loadThread(selectedId, false);
    const interval = setInterval(() => {
      loadThread(selectedId, true);
    }, 10000); // Lightweight 10s REST polling
    return () => clearInterval(interval);
  }, [selectedId, loadThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((conv) => {
      const other = getOtherParticipant(conv);
      const name = `${other?.firstName || ""} ${other?.lastName || ""}`.trim().toLowerCase();
      const courseTitle = (conv.course?.title || "").toLowerCase();
      const isUnread = (conv.unreadCount || 0) > 0;

      if (readFilter === "unread" && !isUnread) return false;
      if (readFilter === "read" && isUnread) return false;
      if (roleFilter !== "all" && other?.role !== roleFilter) return false;
      if (q && !name.includes(q) && !courseTitle.includes(q) && !(conv.lastMessageText || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [conversations, search, readFilter, roleFilter, getOtherParticipant]);

  const activeConv = conversations.find((c) => c._id === selectedId);
  const activeOther = activeConv ? getOtherParticipant(activeConv) : null;

  const handleSend = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !selectedId) return;
    setSending(true);
    try {
      const res = await sendMessage(selectedId, draft.trim());
      if (res?.data) {
        setMessages((prev) => [...prev, res.data]);
        setConversations((prev) =>
          prev.map((c) =>
            c._id === selectedId
              ? { ...c, lastMessageText: res.data.text, lastMessageAt: res.data.createdAt }
              : c
          )
        );
        setDraft("");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  if (loading) return <LoadingState message="Loading conversations..." />;
  if (error) return <ErrorMessage message={error} onRetry={loadConversations} />;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <Toast notice={notice} onClose={() => setNotice(null)} />

      {/* Search & Filters */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
        <div style={{ flex: 1, minWidth: "220px", maxWidth: "360px" }}>
          <SearchBar value={search} onChange={setSearch} placeholder="Search by name, course, or message..." />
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
          label="Role"
          value={roleFilter}
          options={[
            { label: "All Roles", value: "all" },
            { label: "Students", value: "student" },
            { label: "Instructors", value: "instructor" },
          ]}
          onChange={setRoleFilter}
        />
      </div>

      {/* Two-Column Messaging Workspace */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(260px, 340px) minmax(0, 1fr)",
          gap: "18px",
          minHeight: "520px",
        }}
      >
        {/* Conversations List */}
        <aside
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            overflowY: "auto",
            maxHeight: "620px",
          }}
        >
          {filteredConversations.length === 0 ? (
            <div style={{ padding: "20px" }}>
              <EmptyState icon={<MessageSquare size={22} />} message="No conversations found." />
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const other = getOtherParticipant(conv);
              const name = `${other?.firstName || ""} ${other?.lastName || ""}`.trim() || other?.email || "Member";
              const isSelected = conv._id === selectedId;
              const unread = conv.unreadCount || 0;

              return (
                <button
                  key={conv._id}
                  type="button"
                  onClick={() => setSelectedId(conv._id)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "12px",
                    padding: "14px 16px",
                    border: "none",
                    borderBottom: "1px solid var(--border)",
                    background: isSelected ? "var(--brand-light)" : "transparent",
                    textAlign: "start",
                    cursor: "pointer",
                    color: "var(--text-primary)",
                  }}
                >
                  <img
                    src={resolveImageUrl(other?.avatar, "/Photo/man_1.jpg")}
                    alt={name}
                    style={{ width: "42px", height: "42px", borderRadius: "9999px", objectFit: "cover", flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "6px" }}>
                      <strong style={{ fontSize: "0.92rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {name}
                      </strong>
                      {unread > 0 && (
                        <span style={{ background: "var(--brand)", color: "#fff", fontSize: "0.72rem", fontWeight: 700, padding: "1px 7px", borderRadius: "9999px" }}>
                          {unread}
                        </span>
                      )}
                    </div>
                    {conv.course?.title && (
                      <div style={{ fontSize: "0.76rem", color: "var(--brand)", fontWeight: 500, marginTop: "1px" }}>
                        {conv.course.title}
                      </div>
                    )}
                    <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginTop: "3px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {conv.lastMessageText || "No messages yet"}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </aside>

        {/* Active Conversation Thread */}
        <section
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            maxHeight: "620px",
          }}
        >
          {!activeConv ? (
            <div style={{ margin: "auto", padding: "24px" }}>
              <EmptyState icon={<MessageSquare size={24} />} title="Select a conversation" message="Choose a conversation from the list to view messages." />
            </div>
          ) : (
            <>
              <div style={{ padding: "14px 18px", borderBottom: "1px solid var(--border)", background: "var(--bg-secondary)", display: "flex", alignItems: "center", gap: "12px" }}>
                <img
                  src={resolveImageUrl(activeOther?.avatar, "/Photo/man_1.jpg")}
                  alt="Participant"
                  style={{ width: "38px", height: "38px", borderRadius: "9999px", objectFit: "cover" }}
                />
                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.96rem" }}>
                    {`${activeOther?.firstName || ""} ${activeOther?.lastName || ""}`.trim() || activeOther?.email || "Member"}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", textTransform: "capitalize" }}>
                    {activeOther?.role || "member"}
                    {activeConv.course?.title ? ` • ${activeConv.course.title}` : ""}
                  </div>
                </div>
              </div>

              <div style={{ flex: 1, overflowY: "auto", padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {loadingMsgs ? (
                  <LoadingState message="Loading messages..." />
                ) : messages.length === 0 ? (
                  <EmptyState message="Say hello to start this conversation!" />
                ) : (
                  messages.map((msg) => {
                    const isMine = String(msg.sender?._id || msg.sender) === myId;
                    const senderName = `${msg.sender?.firstName || ""} ${msg.sender?.lastName || ""}`.trim();
                    return (
                      <div
                        key={msg._id}
                        style={{
                          alignSelf: isMine ? "flex-end" : "flex-start",
                          maxWidth: "75%",
                          padding: "10px 14px",
                          borderRadius: "var(--radius-md)",
                          background: isMine ? "var(--brand)" : "var(--bg-secondary)",
                          color: isMine ? "#ffffff" : "var(--text-primary)",
                        }}
                      >
                        {!isMine && senderName && (
                          <div style={{ fontSize: "0.72rem", fontWeight: 700, marginBottom: "3px", opacity: 0.85 }}>
                            {senderName}
                          </div>
                        )}
                        <div style={{ fontSize: "0.92rem", whiteSpace: "pre-line" }}>{msg.text}</div>
                        <div style={{ fontSize: "0.68rem", opacity: 0.75, marginTop: "4px", textAlign: "end" }}>
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              <form
                onSubmit={handleSend}
                style={{
                  display: "flex",
                  gap: "10px",
                  padding: "12px 16px",
                  borderTop: "1px solid var(--border)",
                  background: "var(--bg-secondary)",
                }}
              >
                <input
                  type="text"
                  className="ln-input"
                  placeholder="Write a message..."
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <Button type="submit" loading={sending} disabled={!draft.trim()}>
                  <Send size={16} />
                  <span>Send</span>
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default MessagesView;
