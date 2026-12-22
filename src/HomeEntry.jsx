import { useAuth } from "./context/AuthContext";
import Home from "./Home";
import LandingPage from "./LandingPage";
import { LoadingState } from "./components/UIStates";

/**
 * Unified Home route (`/`) supporting both:
 * - Authenticated visitor -> personalized learning dashboard (Home)
 * - Unauthenticated visitor -> marketing hero & popular courses (LandingPage)
 */
function HomeEntry() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <LoadingState message="Loading Learnova..." />;
  }

  return isAuthenticated ? <Home /> : <LandingPage />;
}

export default HomeEntry;
