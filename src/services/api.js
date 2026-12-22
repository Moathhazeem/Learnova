import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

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

export default api;
