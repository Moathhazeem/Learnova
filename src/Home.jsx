import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BookOpen, Play, ChevronRight } from "lucide-react";
import { useAuth } from "./context/AuthContext";
import {
    getAllCourses,
    getInProgressCourses,
    getAIRecommendations,
    updateCourseProgress,
} from "./services/api";
import CourseCard, { resolveImageUrl } from "./components/CourseCard";
import ProgressBar from "./components/ProgressBar";
import Toast from "./components/Toast";
import { LoadingState, ErrorMessage, EmptyState } from "./components/UIStates";
import "./Home.css";

const CATEGORIES = [
    { name: "Healthcare", white: "/photo_icons/heart-health-white.png", blue: "/photo_icons/heart-health-blue.png" },
    { name: "Computer Science", white: "/photo_icons/Computer-science-white.png", blue: "/photo_icons/Computer-science-blue.png" },
    { name: "Data Science", white: "/photo_icons/data-science-white.png", blue: "/photo_icons/data-science-blue.png" },
    { name: "Artificial Intelligence", white: "/photo_icons/artificial-intelligence-white.png", blue: "/photo_icons/artificial-intelligence-blue.png" },
    { name: "Business", white: "/photo_icons/Business-white.png", blue: "/photo_icons/Business-blue.png" },
];

function Home() {
    const { user } = useAuth();
    const navigate = useNavigate();

    const userId = user?.id || user?._id || null;
    const userName = user?.firstName || "Learner";

    // In-progress course state
    const [activeCourse, setActiveCourse] = useState(null);
    const [progress, setProgress] = useState(0);
    const [timeLeft, setTimeLeft] = useState("0h left");
    const [loadingCourses, setLoadingCourses] = useState(true);
    const [errorCourses, setErrorCourses] = useState(null);

    // Recommended / catalog courses state
    const [courses, setCourses] = useState([]);
    const [loadingRecs, setLoadingRecs] = useState(true);
    const [errorRecs, setErrorRecs] = useState(null);

    // UI feedback
    const [notice, setNotice] = useState(null);
    const [hoveredCat, setHoveredCat] = useState(null);

    const loadDashboardData = useCallback(async () => {
        setLoadingRecs(true);
        setErrorRecs(null);
        try {
            if (userId) {
                const recRes = await getAIRecommendations(userId);
                const recData = recRes?.data || [];
                if (recData.length > 0) {
                    setCourses(recData);
                } else {
                    const allRes = await getAllCourses({ limit: 8 });
                    setCourses(allRes?.data || []);
                }
            } else {
                const allRes = await getAllCourses({ limit: 8 });
                setCourses(allRes?.data || []);
            }
        } catch (err) {
            console.error("Error fetching courses:", err);
            setErrorRecs(err.response?.data?.message || "Failed to load recommended courses.");
        } finally {
            setLoadingRecs(false);
        }

        if (!userId) {
            setActiveCourse(null);
            setLoadingCourses(false);
            return;
        }

        setLoadingCourses(true);
        setErrorCourses(null);
        try {
            const response = await getInProgressCourses(userId);
            const enrollments = response?.data || [];
            if (enrollments.length > 0) {
                const firstItem = enrollments[0];
                setActiveCourse(firstItem.course || firstItem);
                setProgress(firstItem.progressPercentage ?? 0);
                setTimeLeft(firstItem.timeLeft || "In progress");
            } else {
                setActiveCourse(null);
            }
        } catch (err) {
            console.error("Error fetching in-progress courses:", err);
            setErrorCourses("Unable to load your in-progress courses.");
        } finally {
            setLoadingCourses(false);
        }
    }, [userId]);

    useEffect(() => {
        loadDashboardData();
    }, [loadDashboardData]);

    const handleProgressIncrement = async (e) => {
        e.stopPropagation();
        if (!activeCourse?._id || !userId) return;

        const nextVal = Math.min(progress + 10, 100);
        const updatedTimeLeft = nextVal >= 100 ? "Completed" : "5h 45m left";

        try {
            await updateCourseProgress({
                userId,
                courseId: activeCourse._id,
                progressPercentage: nextVal,
                timeLeft: updatedTimeLeft,
            });
            setProgress(nextVal);
            setTimeLeft(updatedTimeLeft);
            setNotice({ type: "success", text: `Progress updated to ${nextVal}%!` });
        } catch (err) {
            console.error("Failed to update progress:", err);
            setNotice({ type: "error", text: "Could not update progress. Please retry." });
        } finally {
            setTimeout(() => setNotice(null), 3000);
        }
    };

    const handleOpenCourse = (course) => {
        navigate("/Explore/Course", { state: { course, courseId: course?._id } });
    };

    return (
        <div className="home-container">
            <Toast notice={notice} />

            {/* 1. DASHBOARD WELCOME HEADER */}
            <div className="home-welcome-section">
                <div className="welcome-text-block">
                    <p className="welcome-eyebrow">Your learning dashboard</p>
                    <h1>Welcome back, {userName}!</h1>
                    <p className="welcome-subtitle">
                        Pick up where you left off and discover something new today.
                    </p>
                </div>
            </div>

            {/* 2. CONTINUE LEARNING / IN PROGRESS */}
            <section className="in-progress-section">
                <div className="section-title">
                    <span className="section-icon-wrap">
                        <BookOpen size={20} strokeWidth={2.25} />
                    </span>
                    <h2>Continue Learning</h2>
                </div>

                {loadingCourses ? (
                    <LoadingState message="Loading active courses..." />
                ) : errorCourses ? (
                    <ErrorMessage message={errorCourses} onRetry={loadDashboardData} />
                ) : activeCourse ? (
                    <article
                        className="progress-card"
                        onClick={() => navigate("/Course_start", { state: { course: activeCourse } })}
                    >
                        <div className="progress-card-image">
                            <img
                                src={resolveImageUrl(activeCourse?.image || activeCourse?.thumbnail)}
                                alt={activeCourse?.title || "Course thumbnail"}
                                onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = "/Photo/Adobe Illustrator logo design.png";
                                }}
                            />
                            <span className="progress-card-badge">
                                {activeCourse?.category || "Design"}
                            </span>
                        </div>

                        <div className="progress-card-info">
                            <div className="info-top">
                                <span className="learning-label">Continue learning</span>
                                <button
                                    type="button"
                                    className="play-button"
                                    aria-label="Update progress (+10%)"
                                    title="Mark +10% progress"
                                    onClick={handleProgressIncrement}
                                >
                                    <Play size={16} fill="currentColor" strokeWidth={0} />
                                </button>
                            </div>
                            <h3 className="course-title">
                                {activeCourse?.title || "Active Course"}
                            </h3>

                            <ProgressBar value={progress} label={timeLeft} />
                        </div>
                    </article>
                ) : (
                    <EmptyState
                        message="No courses in progress yet. Explore our recommendations below to start learning!"
                        actionLabel="Explore Courses"
                        onAction={() => navigate("/Explore")}
                    />
                )}
            </section>

            {/* 3. EXPLORE CATEGORIES */}
            <section className="explore-section">
                <div className="section-header">
                    <h2>Explore Categories</h2>
                    <Link to="/Explore" className="show-more">
                        Show More
                        <ChevronRight size={18} strokeWidth={2.5} />
                    </Link>
                </div>

                <div className="categories-grid">
                    {CATEGORIES.map((cat, index) => (
                        <button
                            key={cat.name}
                            type="button"
                            className={`category-tag ${hoveredCat === index ? "is-hovered" : ""}`}
                            onMouseEnter={() => setHoveredCat(index)}
                            onMouseLeave={() => setHoveredCat(null)}
                            onClick={() => navigate("/Explore", { state: { category: cat.name } })}
                        >
                            <span className="category-tag-icon">
                                <img
                                    src={hoveredCat === index ? cat.white : cat.blue}
                                    alt=""
                                    aria-hidden="true"
                                />
                            </span>
                            <span>{cat.name}</span>
                        </button>
                    ))}
                </div>
            </section>

            {/* 4. RECOMMENDED COURSES */}
            <section className="recommended-section">
                <div className="section-header">
                    <h2>Recommended for You</h2>
                    <Link to="/Explore" className="show-more">
                        View all
                        <ChevronRight size={18} strokeWidth={2.5} />
                    </Link>
                </div>

                {loadingRecs ? (
                    <LoadingState message="Loading recommendations..." />
                ) : errorRecs ? (
                    <ErrorMessage message={errorRecs} onRetry={loadDashboardData} />
                ) : courses.length === 0 ? (
                    <EmptyState
                        message="No courses available currently."
                        actionLabel="Browse Catalog"
                        onAction={() => navigate("/Explore")}
                    />
                ) : (
                    <div className="courses-container">
                        {courses.map((course, index) => (
                            <CourseCard
                                key={course._id || index}
                                course={course}
                                className="home-course-item"
                                onClick={() => handleOpenCourse(course)}
                            />
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

export default Home;
