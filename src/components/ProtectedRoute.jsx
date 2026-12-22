import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { LoadingState, EmptyState } from "./UIStates";

/**
 * Guards routes requiring authentication and optional role restriction.
 * Shows a loading state while checking the session, redirects guests to login,
 * and shows an explicit Unauthorized state when a signed-in user lacks the required role.
 */
function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, role, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) {
    return <LoadingState message="Checking your session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return (
      <div style={{ maxWidth: "600px", margin: "64px auto", padding: "0 16px" }}>
        <EmptyState
          icon={<ShieldAlert size={24} />}
          title="Access Denied"
          message={`This page requires ${allowedRoles.join(" or ")} access. Your current role is "${role}".`}
          actionLabel="Back to Home"
          onAction={() => navigate("/")}
        />
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
