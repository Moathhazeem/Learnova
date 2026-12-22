import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { fetchCurrentUser, getStoredToken } from "../services/api";

const AuthContext = createContext(null);

const readStoredUser = () => {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  const persistAuth = useCallback((nextToken, nextUser, rememberMe = true) => {
    setToken(nextToken);
    setUser(nextUser);

    if (nextToken) {
      if (rememberMe) {
        localStorage.setItem("token", nextToken);
        sessionStorage.removeItem("token");
      } else {
        sessionStorage.setItem("token", nextToken);
        localStorage.removeItem("token");
      }
    }

    if (nextUser) {
      localStorage.setItem("user", JSON.stringify(nextUser));
    }
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    localStorage.removeItem("user");
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem("user", JSON.stringify(nextUser));
    }
  }, []);

  // Re-validate stored token on app mount when backend is reachable
  useEffect(() => {
    let active = true;
    const storedToken = getStoredToken();
    if (!storedToken) {
      setLoading(false);
      return undefined;
    }

    fetchCurrentUser()
      .then((res) => {
        if (active && res?.user) {
          setUser(res.user);
          localStorage.setItem("user", JSON.stringify(res.user));
        }
      })
      .catch((err) => {
        // Only force logout on explicit 401; keep session on network/offline errors
        if (active && err.response?.status === 401) {
          logout();
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [logout]);

  const role = user?.role || "student";
  const isAuthenticated = Boolean(token && user);
  const isInstructor = isAuthenticated && role === "instructor";
  const isStudent = isAuthenticated && role === "student";

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role,
        loading,
        isAuthenticated,
        isInstructor,
        isStudent,
        login: persistAuth,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
