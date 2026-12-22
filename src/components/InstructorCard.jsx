import { Star, BookOpen, Users } from "lucide-react";
import { resolveImageUrl } from "./CourseCard";
import "./SharedUI.css";

const DEFAULT_AVATAR = "/Photo/Dimitri Abdelhak.png";

/**
 * Reusable InstructorCard component matching Learnova's visual identity.
 */
function InstructorCard({ instructor = {}, onClick, className = "" }) {
  const fullName =
    instructor.name ||
    `${instructor.firstName || ""} ${instructor.lastName || ""}`.trim() ||
    "Learnova Instructor";
  const title = instructor.title || instructor.specialty || "Course Instructor";
  const avatar = resolveImageUrl(instructor.avatar || instructor.image, DEFAULT_AVATAR);
  const bio = instructor.bio || "";
  const rating = instructor.rating !== undefined ? Number(instructor.rating).toFixed(1) : null;
  const studentsCount =
    instructor.studentsCount !== undefined ? instructor.studentsCount : null;
  const coursesCount =
    instructor.coursesCount !== undefined ? instructor.coursesCount : null;

  const isClickable = typeof onClick === "function";

  return (
    <article
      className={`ln-instructor-card ${isClickable ? "ln-instructor-card--clickable" : ""} ${className}`.trim()}
      onClick={isClickable ? onClick : undefined}
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className="ln-instructor-card__header">
        <img
          src={avatar}
          alt={fullName}
          className="ln-instructor-card__avatar"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = DEFAULT_AVATAR;
          }}
        />
        <div className="ln-instructor-card__meta">
          <h3 className="ln-instructor-card__name">{fullName}</h3>
          <p className="ln-instructor-card__title">{title}</p>
        </div>
      </div>

      {bio && <p className="ln-instructor-card__bio">{bio}</p>}

      {(rating !== null || studentsCount !== null || coursesCount !== null) && (
        <div className="ln-instructor-card__stats">
          {rating !== null && (
            <span className="ln-instructor-card__stat">
              <Star size={14} fill="#ffc107" stroke="#ffc107" />
              <strong>{rating}</strong>
            </span>
          )}
          {studentsCount !== null && (
            <span className="ln-instructor-card__stat">
              <Users size={14} />
              <span>{studentsCount} students</span>
            </span>
          )}
          {coursesCount !== null && (
            <span className="ln-instructor-card__stat">
              <BookOpen size={14} />
              <span>{coursesCount} courses</span>
            </span>
          )}
        </div>
      )}
    </article>
  );
}

export default InstructorCard;
