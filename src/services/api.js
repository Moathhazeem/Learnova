import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");

export const getStoredToken = () =>
  localStorage.getItem("token") || sessionStorage.getItem("token") || null;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/* ── Auth API ─────────────────────────────────────────────── */
export const loginUser = async (credentials) => {
  const res = await api.post("/auth/login", credentials);
  return res.data;
};

export const signupUser = async (payload) => {
  const res = await api.post("/auth/signup", payload);
  return res.data;
};

export const fetchCurrentUser = async () => {
  const res = await api.get("/auth/me");
  return res.data;
};

export const updateUserProfile = async (payload) => {
  const isFormData = payload instanceof FormData;
  const res = await api.put("/auth/profile", payload, {
    headers: isFormData ? { "Content-Type": "multipart/form-data" } : undefined,
  });
  return res.data;
};

export const forgotPassword = async (email) => {
  const res = await api.post("/auth/forgot-password", { email });
  return res.data;
};

export const verifyResetCode = async ({ email, code }) => {
  const res = await api.post("/auth/verify-code", { email, code });
  return res.data;
};

export const resetPassword = async ({ email, code, newPassword, confirmPassword }) => {
  const res = await api.post("/auth/reset-password", {
    email,
    code,
    newPassword,
    confirmPassword,
  });
  return res.data;
};

/* ── Courses & Enrollments API ────────────────────────────── */
export const getAllCourses = async (params = {}) => {
  const res = await api.get("/courses", { params });
  return res.data;
};

export const getCourseById = async (courseId) => {
  const res = await api.get(`/courses/${courseId}`);
  return res.data;
};

export const getInProgressCourses = async (userId) => {
  const res = await api.get(`/courses/in-progress/${userId}`);
  return res.data;
};

export const getEnrolledCourses = async (userId) => {
  const res = await api.get(`/courses/enrolled/${userId}`);
  return res.data;
};

export const getAIRecommendations = async (userId) => {
  const res = await api.get(`/courses/recommendations/${userId}`);
  return res.data;
};

export const updateCourseProgress = async (payload) => {
  const res = await api.post("/courses/progress/update", payload);
  return res.data;
};

export const enrollCourse = async (payload) => {
  const res = await api.post("/courses/enroll", payload);
  return res.data;
};

export const getSavedCourses = async () => {
  const res = await api.get("/courses/saved/list");
  return res.data;
};

export const toggleSaveCourse = async (courseId) => {
  const res = await api.post(`/courses/saved/${courseId}`);
  return res.data;
};

/* ── Reviews & Cart API ───────────────────────────────────── */
export const getCourseReviews = async (courseId) => {
  const res = await api.get(`/courses/${courseId}/reviews`);
  return res.data;
};

export const submitCourseReview = async (courseId, payload) => {
  const res = await api.post(`/courses/${courseId}/reviews`, payload);
  return res.data;
};

export const replyToCourseReview = async (courseId, reviewId, payload) => {
  const res = await api.post(`/courses/${courseId}/reviews/${reviewId}/reply`, payload);
  return res.data;
};

export const getCart = async () => {
  const res = await api.get("/courses/cart/items");
  return res.data;
};

export const addToCart = async (courseId) => {
  const res = await api.post("/courses/cart/items", { courseId });
  return res.data;
};

export const removeFromCart = async (courseId) => {
  const res = await api.delete(`/courses/cart/items/${courseId}`);
  return res.data;
};

/* ── Course Player API (Enrollment, Notes, Q&A) ───────────── */
export const getCourseEnrollment = async (courseId) => {
  const res = await api.get(`/courses/${courseId}/enrollment`);
  return res.data;
};

export const toggleLessonComplete = async (courseId, lessonId, completed) => {
  const res = await api.post(`/courses/${courseId}/lessons/${lessonId}/complete`, { completed });
  return res.data;
};

export const getLessonNotes = async (courseId, lessonId) => {
  const res = await api.get(`/courses/${courseId}/lessons/${lessonId}/notes`);
  return res.data;
};

export const createLessonNote = async (courseId, lessonId, payload) => {
  const res = await api.post(`/courses/${courseId}/lessons/${lessonId}/notes`, payload);
  return res.data;
};

export const updateLessonNote = async (noteId, payload) => {
  const res = await api.put(`/courses/notes/${noteId}`, payload);
  return res.data;
};

export const deleteLessonNote = async (noteId) => {
  const res = await api.delete(`/courses/notes/${noteId}`);
  return res.data;
};

export const getLessonQuestions = async (courseId, lessonId) => {
  const res = await api.get(`/courses/${courseId}/lessons/${lessonId}/questions`);
  return res.data;
};

export const createLessonQuestion = async (courseId, lessonId, payload) => {
  const res = await api.post(`/courses/${courseId}/lessons/${lessonId}/questions`, payload);
  return res.data;
};

export const answerLessonQuestion = async (questionId, payload) => {
  const res = await api.post(`/courses/questions/${questionId}/answer`, payload);
  return res.data;
};

/* ── Assignments & Submissions API ────────────────────────── */
export const getCourseAssignments = async (courseId) => {
  const res = await api.get(`/assignments/course/${courseId}`);
  return res.data;
};

export const submitAssignment = async (assignmentId, formData) => {
  const res = await api.post(`/assignments/${assignmentId}/submit`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};

export const getInstructorAssignments = async () => {
  const res = await api.get("/assignments/instructor/my");
  return res.data;
};

export const createAssignment = async (payload) => {
  const res = await api.post("/assignments", payload);
  return res.data;
};

export const updateAssignment = async (assignmentId, payload) => {
  const res = await api.put(`/assignments/${assignmentId}`, payload);
  return res.data;
};

export const deleteAssignment = async (assignmentId) => {
  const res = await api.delete(`/assignments/${assignmentId}`);
  return res.data;
};

export const getInstructorStudents = async () => {
  const res = await api.get("/instructor/students");
  return res.data;
};

export const getAssignmentSubmissions = async (assignmentId) => {
  const res = await api.get(`/assignments/${assignmentId}/submissions`);
  return res.data;
};

export const gradeSubmission = async (submissionId, payload) => {
  const res = await api.patch(`/assignments/submissions/${submissionId}/grade`, payload);
  return res.data;
};

export const downloadSubmissionFile = async (submissionId, fallbackName = "submission") => {
  const res = await api.get(`/assignments/submissions/${submissionId}/download`, {
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", fallbackName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

/* ── Public API (Contact, FAQs, Stats) ────────────────────── */
export const submitContactMessage = async (payload) => {
  const res = await api.post("/public/contact", payload);
  return res.data;
};

export const getPublicFaqs = async (params = {}) => {
  const res = await api.get("/public/faqs", { params });
  return res.data;
};

export const getPublicStats = async () => {
  const res = await api.get("/public/stats");
  return res.data;
};

/* ── Public Instructors API ───────────────────────────────── */
export const getInstructors = async () => {
  const res = await api.get("/public/instructors");
  return res.data;
};

export const getInstructorById = async (instructorId) => {
  const res = await api.get(`/public/instructors/${instructorId}`);
  return res.data;
};

/* ── Instructor Analytics & Course Management API ─────────── */
export const getInstructorAnalytics = async (params = {}) => {
  const res = await api.get("/instructor/analytics", { params });
  return res.data;
};

export const getInstructorCourses = async () => {
  const res = await api.get("/instructor/courses");
  return res.data;
};

export const createCourse = async (formData) => {
  const res = await api.post("/courses", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};

export const updateCourse = async (courseId, formData) => {
  const res = await api.put(`/courses/${courseId}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};

export const togglePublishCourse = async (courseId, isPublished) => {
  const res = await api.patch(`/courses/${courseId}/publish`, { isPublished });
  return res.data;
};

export const deleteCourse = async (courseId) => {
  const res = await api.delete(`/courses/${courseId}`);
  return res.data;
};

/* ── Messaging API (Shared Student & Instructor) ──────────── */
export const getConversations = async () => {
  const res = await api.get("/messages/conversations");
  return res.data;
};

export const startConversation = async ({ recipientId, courseId }) => {
  const res = await api.post("/messages/conversations", { recipientId, courseId });
  return res.data;
};

export const getConversationMessages = async (conversationId) => {
  const res = await api.get(`/messages/conversations/${conversationId}`);
  return res.data;
};

export const sendMessage = async (conversationId, text) => {
  const res = await api.post(`/messages/conversations/${conversationId}`, { text });
  return res.data;
};

export const markConversationRead = async (conversationId) => {
  const res = await api.patch(`/messages/conversations/${conversationId}/read`);
  return res.data;
};

/* ── Orders & Checkout API ────────────────────────────────── */
export const validateCoupon = async (code, subtotal) => {
  const res = await api.post("/orders/coupon/validate", { code, subtotal });
  return res.data;
};

export const completeCheckout = async ({ paymentMethod, couponCode }) => {
  const res = await api.post("/orders/checkout", { paymentMethod, couponCode });
  return res.data;
};

export const getMyOrders = async () => {
  const res = await api.get("/orders/my");
  return res.data;
};

/* ── Notifications API ────────────────────────────────────── */
export const getNotifications = async () => {
  const res = await api.get("/notifications");
  return res.data;
};

export const markNotificationRead = async (id, isRead = true) => {
  const res = await api.patch(`/notifications/${id}/read`, { isRead });
  return res.data;
};

export const markAllNotificationsRead = async () => {
  const res = await api.patch("/notifications/read-all");
  return res.data;
};

export const deleteNotification = async (id) => {
  const res = await api.delete(`/notifications/${id}`);
  return res.data;
};

/* ── Account Settings API ─────────────────────────────────── */
export const changePassword = async (payload) => {
  const res = await api.put("/auth/change-password", payload);
  return res.data;
};

export const exportUserData = async () => {
  const res = await api.get("/auth/export-data");
  return res.data;
};

export const deleteUserAccount = async (confirmation) => {
  const res = await api.delete("/auth/account", { data: { confirmation } });
  return res.data;
};

export default api;
