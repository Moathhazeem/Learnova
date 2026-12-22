import { useNavigate } from "react-router-dom";
import { Compass } from "lucide-react";
import { EmptyState } from "../components";

function NotFound() {
  const navigate = useNavigate();
  return (
    <div style={{ maxWidth: "600px", margin: "72px auto", padding: "0 16px" }}>
      <EmptyState
        icon={<Compass size={26} />}
        title="Page Not Found"
        message="The page you're looking for doesn't exist or has been moved."
        actionLabel="Go to Home"
        onAction={() => navigate("/")}
      />
    </div>
  );
}

export default NotFound;
