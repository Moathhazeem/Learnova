import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAllCourses } from "./services/api";
import CourseCard from "./components/CourseCard";
import "./LandingPage.css";

/**
 * Curated fallback list shown when the backend is offline or empty,
 * ensuring the public landing page always looks complete.
 */
const FEATURED_COURSES = [
    {
        image: "/Photo/Adobe Illustrator logo design.png",
        title: "Adobe Illustrator — Logo Design",
        price: "$50",
        duration: "1h",
        level: "Beginner",
        instructorName: "Dimitri Abdelhak",
        instructorImage: "/Photo/Dimitri Abdelhak.png",
        rating: 5.0,
    },
    {
        image: "/Photo/Adobe Photoshop - Social media designs.png",
        title: "Adobe Photoshop — Social Media Designs",
        price: "$50",
        duration: "1h",
        level: "Intermediate",
        instructorName: "Dimitri Abdelhak",
        instructorImage: "/Photo/Dimitri Abdelhak.png",
        rating: 5.0,
    },
    {
        image: "/Photo/Adobe InDesign - Book cover designs.png",
        title: "Adobe InDesign — Book Cover Designs",
        price: "$50",
        duration: "1h",
        level: "Advanced",
        instructorName: "Dimitri Abdelhak",
        instructorImage: "/Photo/Dimitri Abdelhak.png",
        rating: 5.0,
    },
    {
        image: "/Photo/figma.jfif",
        title: "Figma — UI Fundamentals",
        price: "$80",
        duration: "3h",
        level: "Beginner",
        instructorName: "Rawand Issa",
        instructorImage: "/Photo/women_suites_1.jpg",
        rating: 5.0,
    },
    {
        image: "/Photo/UI Design.jfif",
        title: "UI Design Masterclass",
        price: "$20",
        duration: "12h",
        level: "Advanced",
        instructorName: "Zyad Barzanji",
        instructorImage: "/Photo/man_suites_4.jpg",
        rating: 4.5,
    },
    {
        image: "/Photo/UX design.jfif",
        title: "UX Design — Research to Prototype",
        price: "$50",
        duration: "12h",
        level: "Advanced",
        instructorName: "Omed Jabar",
        instructorImage: "/Photo/man_suites_5.jpg",
        rating: 4.5,
    },
    {
        image: "/Photo/Adobe_XD.jfif",
        title: "Adobe XD — Rapid Prototyping",
        price: "$20",
        duration: "12h",
        level: "Beginner",
        instructorName: "Zyad Barzanji",
        instructorImage: "/Photo/man_suites_4.jpg",
        rating: 4.5,
    },
];

/**
 * LandingPage — Unauthenticated Home view (`/`).
 * Displays the hero section, primary CTAs, and Popular Courses
 * (loads live courses from API with graceful static fallback).
 */
function LandingPage() {
    const navigate = useNavigate();
    const [popularCourses, setPopularCourses] = useState(FEATURED_COURSES);

    useEffect(() => {
        let isMounted = true;
        getAllCourses({ sort: "popular", limit: 8 })
            .then((res) => {
                if (isMounted && Array.isArray(res?.data) && res.data.length > 0) {
                    setPopularCourses(res.data);
                }
            })
            .catch(() => {
                // Keep curated fallback silently when backend is unreachable
            });
        return () => {
            isMounted = false;
        };
    }, []);

    return (
        <div className="landing-page">
            {/* Hero Header & Description */}
            <div className="page-content">
                <h1 className="page-title">
                    Master new skills with <span className="page-title-2">world-class mentors</span>
                </h1>
                <p className="page-description">
                    Join over 10,000 students learning design, development, and business strategies.
                    Start your journey today.
                </p>
            </div>

            {/* CTA Buttons */}
            <div className="auth-buttons">
                <button className="Started" onClick={() => navigate("/sign_up")}>
                    Get Started For Free
                </button>
                <button className="View-courses" onClick={() => navigate("/Explore")}>
                    View All Courses
                </button>
            </div>

            {/* Popular Courses Showcase */}
            <section className="popular-courses-section">
                <h2 className="popular-courses-title">Popular Courses</h2>

                <div className="courses-container">
                    {popularCourses.map((course, index) => (
                        <CourseCard
                            key={course._id || index}
                            course={course}
                            className="landing-course-item"
                            onClick={() => navigate("/Explore/Course", { state: { course, courseId: course?._id } })}
                        />
                    ))}
                </div>
            </section>
        </div>
    );
}

export default LandingPage;
