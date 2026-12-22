import { useState, useEffect, useCallback } from "react";
import { useParams, useLocation, useNavigate, Link } from "react-router-dom";
import {
  PlayCircle,
  CheckCircle2,
  Clock,
  SlidersHorizontal,
  Star,
  Heart,
  ShoppingCart,
  ChevronDown,
  Globe,
  Calendar,
  Reply,
  FileText,
  BookOpen,
} from "lucide-react";
import {
  getCourseById,
  getCourseReviews,
  submitCourseReview,
  replyToCourseReview,
  toggleSaveCourse,
  addToCart,
  getSavedCourses,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Breadcrumbs,
  LoadingState,
  ErrorMessage,
  EmptyState,
  Toast,
  Button,
  TextArea,
  FormField,
  resolveImageUrl,
} from "../components";
import "./Course.css";

function Course() {
  const { courseId: paramId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const resolvedId = paramId || location.state?.courseId || location.state?.course?._id;

  const [course, setCourse] = useState(location.state?.course || null);
  const [loading, setLoading] = useState(!location.state?.course && Boolean(resolvedId));
  const [error, setError] = useState(null);

  const [reviews, setReviews] = useState([]);
  const [openSections, setOpenSections] = useState({});
  const [isSaved, setIsSaved] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  // Review form state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // Nested reply state
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3500);
  };

  const loadData = useCallback(async () => {
    if (!resolvedId) {
      setLoading(false);
      setError("No course selected. Browse our catalog to view course details.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [courseRes, reviewsRes] = await Promise.all([
        getCourseById(resolvedId),
        getCourseReviews(resolvedId).catch(() => ({ data: [] })),
      ]);
      if (courseRes?.data) {
        setCourse(courseRes.data);
        if (courseRes.data.sections?.length > 0) {
          setOpenSections({ 0: true });
        }
      }
      setReviews(Array.isArray(reviewsRes?.data) ? reviewsRes.data : []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load course details.");
    } finally {
      setLoading(false);
    }
  }, [resolvedId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!isAuthenticated || !resolvedId) return;
    let active = true;
    getSavedCourses()
      .then((res) => {
        if (active && Array.isArray(res?.data)) {
          setIsSaved(res.data.some((c) => (c._id || c) === resolvedId));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, resolvedId]);

  const requireAuth = () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location.pathname } });
      return false;
    }
    return true;
  };

  const handleToggleWishlist = async () => {
    if (!requireAuth() || !course?._id) return;
    setSaveBusy(true);
    try {
      const res = await toggleSaveCourse(course._id);
      setIsSaved(Boolean(res?.saved));
      showNotice("success", res?.saved ? "Added to your wishlist." : "Removed from wishlist.");
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not update wishlist.");
    } finally {
      setSaveBusy(false);
    }
  };

  const handleAddToCart = async (goCheckout = false) => {
    if (!requireAuth() || !course?._id) return;
    setCartBusy(true);
    try {
      await addToCart(course._id);
      if (goCheckout) {
        navigate("/checkout", { state: { course } });
      } else {
        showNotice("success", "Course added to your cart.");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not add course to cart.");
    } finally {
      setCartBusy(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!requireAuth() || !course?._id) return;
    if (!comment.trim()) {
      showNotice("error", "Please write a short review comment.");
      return;
    }
    setReviewSubmitting(true);
    try {
      const res = await submitCourseReview(course._id, { rating, comment: comment.trim() });
      if (res?.data) {
        setReviews((prev) => {
          const idx = prev.findIndex((r) => r._id === res.data._id);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = res.data;
            return copy;
          }
          return [res.data, ...prev];
        });
        setCourse((prev) =>
          prev
            ? {
                ...prev,
                rating: res.courseRating ?? prev.rating,
                reviewsCount: res.reviewsCount ?? prev.reviewsCount,
              }
            : prev
        );
        setComment("");
        showNotice("success", "Review published!");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Failed to save review.");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleReplySubmit = async (reviewId) => {
    if (!requireAuth() || !course?._id) return;
    if (!replyText.trim()) return;
    setReplySubmitting(true);
    try {
      const res = await replyToCourseReview(course._id, reviewId, {
        comment: replyText.trim(),
      });
      if (res?.data) {
        setReviews((prev) => prev.map((r) => (r._id === reviewId ? res.data : r)));
        setReplyText("");
        setReplyingTo(null);
        showNotice("success", "Reply posted.");
      }
    } catch (err) {
      showNotice("error", err.response?.data?.message || "Could not post reply.");
    } finally {
      setReplySubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: "1200px", margin: "40px auto", padding: "0 20px" }}>
        <LoadingState message="Loading course details..." />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div style={{ maxWidth: "900px", margin: "40px auto", padding: "0 20px" }}>
        <ErrorMessage
          message={error || "Course not found."}
          onRetry={resolvedId ? loadData : () => navigate("/explore")}
          retryLabel={resolvedId ? "Retry" : "Explore Courses"}
        />
      </div>
    );
  }

  const outcomes = course.whatYouWillLearn || course.learningOutcomes || [];
  const requirements = course.requirements || [];
  const sections = course.sections || [];
  const updatedLabel = course.updatedAt
    ? new Date(course.updatedAt).toLocaleDateString()
    : "Recently";

  return (
    <div style={{ maxWidth: "1240px", margin: "28px auto", padding: "0 20px 64px" }}>
      <Toast notice={notice} onClose={() => setNotice(null)} />

      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Explore", to: "/explore" },
          { label: course.title },
        ]}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.8fr) minmax(300px, 1fr)",
          gap: "28px",
          alignItems: "start",
        }}
        className="course-detail-grid"
      >
        {/* Left Main Content */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <section
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
              padding: "24px",
            }}
          >
            <span
              style={{
                display: "inline-block",
                padding: "4px 12px",
                borderRadius: "9999px",
                background: "var(--brand-light)",
                color: "var(--brand)",
                fontSize: "0.82rem",
                fontWeight: 600,
                marginBottom: "12px",
              }}
            >
              {course.category || "General"}
            </span>
            <h1 style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)", marginBottom: "10px" }}>
              {course.title}
            </h1>
            {course.subtitle && (
              <p style={{ fontSize: "1.02rem", marginBottom: "14px" }}>{course.subtitle}</p>
            )}
            <p style={{ marginBottom: "18px" }}>
              {course.description || "Explore practical, structured lessons designed by industry experts."}
            </p>

            {/* Meta Badges */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "16px",
                fontSize: "0.9rem",
                color: "var(--text-secondary)",
                paddingTop: "14px",
                borderTop: "1px solid var(--border)",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <Star size={16} fill="#ffc107" stroke="#ffc107" />
                <strong>{Number(course.rating || 5).toFixed(1)}</strong>
                <span>({course.reviewsCount || reviews.length} reviews)</span>
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <SlidersHorizontal size={15} />
                {course.level || "Beginner"}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <Clock size={15} />
                {course.duration || "Self-paced"}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <Calendar size={15} />
                Updated {updatedLabel}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <Globe size={15} />
                English / Arabic
              </span>
            </div>

            {/* Instructor */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                marginTop: "18px",
                paddingTop: "16px",
                borderTop: "1px solid var(--border)",
              }}
            >
              <img
                src={resolveImageUrl(course.instructor?.avatar, "/Photo/Dimitri Abdelhak.png")}
                alt={course.instructor?.name || "Instructor"}
                style={{ width: "44px", height: "44px", borderRadius: "9999px", objectFit: "cover" }}
              />
              <div>
                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Created by</div>
                <Link
                  to={course.instructorId ? `/instructors/${course.instructorId}` : "/Teacher"}
                  style={{ fontWeight: 600, color: "var(--brand)" }}
                >
                  {course.instructor?.name || "Learnova Expert"}
                </Link>
              </div>
            </div>
          </section>

          {/* Learning Outcomes */}
          {outcomes.length > 0 && (
            <section
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-lg)",
                padding: "24px",
              }}
            >
              <h2 style={{ fontSize: "1.25rem", marginBottom: "14px" }}>What you&apos;ll learn</h2>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                  gap: "10px",
                }}
              >
                {outcomes.map((item, idx) => (
                  <div key={idx} style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
                    <CheckCircle2 size={18} color="#16a34a" style={{ flexShrink: 0, marginTop: "2px" }} />
                    <span style={{ fontSize: "0.92rem", color: "var(--text-secondary)" }}>{item}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Requirements */}
          {requirements.length > 0 && (
            <section
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-lg)",
                padding: "24px",
              }}
            >
              <h2 style={{ fontSize: "1.25rem", marginBottom: "12px" }}>Requirements</h2>
              <ul style={{ paddingInlineStart: "20px", display: "flex", flexDirection: "column", gap: "6px" }}>
                {requirements.map((req, idx) => (
                  <li key={idx} style={{ fontSize: "0.92rem", color: "var(--text-secondary)" }}>
                    {req}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Curriculum */}
          <section
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
              padding: "24px",
            }}
          >
            <h2 style={{ fontSize: "1.25rem", marginBottom: "14px" }}>Course Curriculum</h2>
            {sections.length === 0 ? (
              <EmptyState message="Curriculum sections will be published soon." />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {sections.map((section, sIdx) => {
                  const isOpen = Boolean(openSections[sIdx]);
                  return (
                    <div
                      key={section._id || sIdx}
                      style={{
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius-md)",
                        overflow: "hidden",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenSections((prev) => ({ ...prev, [sIdx]: !prev[sIdx] }))
                        }
                        style={{
                          width: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "14px 16px",
                          background: "var(--bg-secondary)",
                          border: "none",
                          cursor: "pointer",
                          color: "var(--text-primary)",
                          fontWeight: 600,
                          textAlign: "start",
                        }}
                      >
                        <span>
                          Section {sIdx + 1}: {section.title}
                        </span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                          {section.lessons?.length || 0} lessons
                          <ChevronDown
                            size={16}
                            style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}
                          />
                        </span>
                      </button>
                      {isOpen && (
                        <div>
                          {(section.lessons || []).map((lesson, lIdx) => (
                            <Link
                              key={lesson._id || lIdx}
                              to={`/learn/${course._id}/${lesson._id || lIdx}`}
                              state={{ course }}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                padding: "12px 16px",
                                borderTop: "1px solid var(--border)",
                                fontSize: "0.9rem",
                              }}
                            >
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                                {lesson.type === "reading" ? (
                                  <BookOpen size={15} color="var(--brand)" />
                                ) : lesson.type === "resource" ? (
                                  <FileText size={15} color="var(--brand)" />
                                ) : (
                                  <PlayCircle size={15} color="var(--brand)" />
                                )}
                                <span>{lesson.title}</span>
                              </span>
                              <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                                {lesson.duration || "5:00"}
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Reviews & Nested Replies */}
          <section
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
              padding: "24px",
            }}
          >
            <h2 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>
              Reviews & Discussion ({reviews.length})
            </h2>

            <form
              onSubmit={handleSubmitReview}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                marginBottom: "24px",
                padding: "16px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-secondary)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "0.9rem", fontWeight: 600 }}>Your Rating:</span>
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    aria-label={`Rate ${num} stars`}
                    onClick={() => setRating(num)}
                    style={{ background: "none", border: "none", cursor: "pointer", padding: "2px" }}
                  >
                    <Star
                      size={20}
                      fill={num <= rating ? "#ffc107" : "none"}
                      stroke={num <= rating ? "#ffc107" : "var(--text-muted)"}
                    />
                  </button>
                ))}
              </div>
              <FormField>
                <TextArea
                  placeholder={
                    isAuthenticated
                      ? "Share your thoughts about this course..."
                      : "Sign in to leave a review."
                  }
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </FormField>
              <div>
                <Button type="submit" loading={reviewSubmitting}>
                  Post Review
                </Button>
              </div>
            </form>

            {reviews.length === 0 ? (
              <EmptyState message="No reviews yet. Be the first to review this course!" />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {reviews.map((rev) => {
                  const author =
                    `${rev.user?.firstName || ""} ${rev.user?.lastName || ""}`.trim() ||
                    "Learnova Learner";
                  return (
                    <div
                      key={rev._id}
                      style={{
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius-md)",
                        padding: "16px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: "8px",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <img
                            src={resolveImageUrl(rev.user?.avatar, "/Photo/man_1.jpg")}
                            alt={author}
                            style={{ width: "34px", height: "34px", borderRadius: "9999px", objectFit: "cover" }}
                          />
                          <div>
                            <strong style={{ fontSize: "0.92rem" }}>{author}</strong>
                            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                              {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString() : ""}
                            </div>
                          </div>
                        </div>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
                          <Star size={14} fill="#ffc107" stroke="#ffc107" />
                          <strong>{rev.rating}</strong>
                        </span>
                      </div>

                      <p style={{ fontSize: "0.92rem", marginBottom: "10px" }}>{rev.comment}</p>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setReplyingTo(replyingTo === rev._id ? null : rev._id);
                          setReplyText("");
                        }}
                      >
                        <Reply size={14} />
                        <span>Reply</span>
                      </Button>

                      {/* Nested Replies */}
                      {rev.replies?.length > 0 && (
                        <div
                          style={{
                            marginTop: "12px",
                            paddingInlineStart: "18px",
                            borderInlineStart: "2px solid var(--border)",
                            display: "flex",
                            flexDirection: "column",
                            gap: "10px",
                          }}
                        >
                          {rev.replies.map((rep, rIdx) => {
                            const repAuthor =
                              `${rep.user?.firstName || ""} ${rep.user?.lastName || ""}`.trim() ||
                              (user?.firstName || "Member");
                            return (
                              <div key={rep._id || rIdx} style={{ fontSize: "0.88rem" }}>
                                <strong>{repAuthor}</strong>{" "}
                                <span style={{ color: "var(--text-muted)", fontSize: "0.78rem" }}>
                                  {rep.createdAt ? new Date(rep.createdAt).toLocaleDateString() : ""}
                                </span>
                                <p style={{ margin: "4px 0 0" }}>{rep.comment}</p>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {replyingTo === rev._id && (
                        <div style={{ marginTop: "10px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
                          <TextArea
                            placeholder="Write a reply..."
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            style={{ minHeight: "64px" }}
                          />
                          <Button
                            size="sm"
                            loading={replySubmitting}
                            onClick={() => handleReplySubmit(rev._id)}
                          >
                            Send Reply
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Purchase Card */}
        <aside
          style={{
            position: "sticky",
            top: "88px",
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            overflow: "hidden",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          <img
            src={resolveImageUrl(course.image || course.thumbnail)}
            alt={course.title}
            style={{ width: "100%", height: "200px", objectFit: "cover", display: "block" }}
          />
          <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ fontSize: "1.8rem", fontWeight: 800, color: "var(--text-primary)" }}>
              {Number(course.price) === 0 ? "Free" : `$${course.price}`}
            </div>

            <Button
              variant="primary"
              size="lg"
              loading={cartBusy}
              onClick={() => handleAddToCart(true)}
            >
              Buy Now
            </Button>

            <Button
              variant="secondary"
              loading={cartBusy}
              onClick={() => handleAddToCart(false)}
            >
              <ShoppingCart size={17} />
              <span>Add to Cart</span>
            </Button>

            <Button
              variant="ghost"
              loading={saveBusy}
              onClick={handleToggleWishlist}
            >
              <Heart
                size={17}
                fill={isSaved ? "#dc2626" : "none"}
                stroke={isSaved ? "#dc2626" : "currentColor"}
              />
              <span>{isSaved ? "Saved to Wishlist" : "Add to Wishlist"}</span>
            </Button>

            <div
              style={{
                borderTop: "1px solid var(--border)",
                paddingTop: "12px",
                fontSize: "0.86rem",
                color: "var(--text-secondary)",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
              }}
            >
              <span>• Lifetime access on web and mobile</span>
              <span>• {sections.length} sections with structured lessons</span>
              <span>• Certificate of completion</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default Course;
