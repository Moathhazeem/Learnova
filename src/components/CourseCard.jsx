import { CircleDollarSign, Clock, SlidersHorizontal, Star } from "lucide-react";

const PLACEHOLDER = "/Photo/Adobe Illustrator logo design.png";

export const resolveImageUrl = (path, fallback = PLACEHOLDER) => {
  if (!path) return fallback;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("/uploads/")) {
    const apiBase =
      import.meta.env.VITE_API_URL ||
      (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");
    const origin = apiBase.replace(/\/api\/?$/, "");
    return `${origin}${path}`;
  }
  return path.startsWith("/") ? path : `/${path}`;
};

/**
 * Reusable CourseCard component matching Learnova's visual identity.
 */
function CourseCard({ course, onClick, className = "home-course-item" }) {
  const title = course.title || "Untitled Course";
  const image = resolveImageUrl(course.image || course.thumbnail);
  const price =
    typeof course.price === "number" ? `$${course.price}` : course.price || "$0";
  const duration = course.duration || "N/A";
  const level = course.level || "Beginner";
  const instructorName =
    course.instructor?.name || course.instructorName || "Learnova Expert";
  const instructorAvatar = resolveImageUrl(
    course.instructor?.avatar || course.instructorImage,
    "/Photo/Dimitri Abdelhak.png"
  );
  const rating =
    course.rating !== undefined ? Number(course.rating).toFixed(1) : "5.0";

  const handleImgError = (e) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = PLACEHOLDER;
  };

  return (
    <article className={className} onClick={onClick} role="button" tabIndex={0} onKeyDown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick?.();
      }
    }}>
      <div className="course-item-image">
        <img src={image} alt={title} onError={handleImgError} loading="lazy" />
      </div>

      <div className="course-info">
        <h3 className="course-title">{title}</h3>

        <div className="course-info-PRL">
          <div className="course-info-PRL-item">
            <CircleDollarSign size={16} />
            <p className="course-price">{price}</p>
          </div>
          <div className="course-info-PRL-item">
            <Clock size={16} />
            <p className="course-duration">{duration}</p>
          </div>
          <div className="course-info-PRL-item">
            <SlidersHorizontal size={16} />
            <p className="course-level">{level}</p>
          </div>
        </div>

        <div className="course-info-IR">
          <div className="course-info-IR-item">
            <img
              src={instructorAvatar}
              alt={instructorName}
              onError={handleImgError}
            />
            <p className="course-instructor">{instructorName}</p>
          </div>
          <div className="course-info-IR-item">
            <Star size={16} fill="#ffc107" stroke="#ffc107" />
            <p className="course-rating">{rating}</p>
          </div>
        </div>
      </div>
    </article>
  );
}

export default CourseCard;
