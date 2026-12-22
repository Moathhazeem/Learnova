const express = require('express');
const router = express.Router();
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Order = require('../models/Order');
const { authenticate, requireRole } = require('../middleware/auth');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// GET /api/instructor/courses — List only the logged-in instructor's own courses (draft & published)
router.get('/courses', authenticate, requireRole('instructor'), async (req, res, next) => {
    try {
        const courses = await Course.find({ instructorId: req.userId }).sort({ createdAt: -1 });
        return res.status(200).json({ success: true, count: courses.length, data: courses });
    } catch (error) {
        return next(error);
    }
});

// GET /api/instructor/students — Real student & lesson analytics for instructor's courses
router.get('/students', authenticate, requireRole('instructor'), async (req, res, next) => {
    try {
        const myCourses = await Course.find({ instructorId: req.userId });
        const courseIds = myCourses.map((c) => c._id);

        if (!courseIds.length) {
            return res.status(200).json({
                success: true,
                data: {
                    summary: { totalStudents: 0, completionRate: 0, avgRating: 0, monthlyRevenue: 0, lectureCompletion: 0 },
                    students: [],
                    mostActive: [],
                    mostInactive: [],
                    topPerformingLessons: [],
                    lessonsNeedingAttention: [],
                    studentActivity: MONTHS.slice(-6).map((label) => ({ label, value: 0 })),
                },
            });
        }

        const [enrollments, paidOrders] = await Promise.all([
            Enrollment.find({ course: { $in: courseIds } })
                .populate('user', 'firstName lastName email avatar')
                .populate('course', 'title'),
            Order.find({ status: 'paid', 'items.course': { $in: courseIds } }),
        ]);

        const now = new Date();
        const thirtyDaysAgo = now.getTime() - 30 * 24 * 60 * 60 * 1000;
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        const courseIdSet = new Set(courseIds.map((id) => id.toString()));
        let monthlyRevenue = 0;
        paidOrders.forEach((order) => {
            const dt = new Date(order.createdAt);
            if (dt.getMonth() === currentMonth && dt.getFullYear() === currentYear) {
                (order.items || []).forEach((item) => {
                    if (courseIdSet.has(item.course?.toString())) {
                        monthlyRevenue += Number(item.price) || 0;
                    }
                });
            }
        });

        const avgRating = myCourses.length
            ? Math.round((myCourses.reduce((s, c) => s + (Number(c.rating) || 0), 0) / myCourses.length) * 10) / 10
            : 0;

        const completionRate = enrollments.length
            ? Math.round(enrollments.reduce((s, e) => s + (Number(e.progressPercentage) || 0), 0) / enrollments.length)
            : 0;

        // Per-student aggregation
        const studentMap = new Map();
        const completedLessonCounts = new Map();
        enrollments.forEach((enr) => {
            if (!enr.user) return;
            const uid = enr.user._id.toString();
            const existing = studentMap.get(uid) || {
                _id: uid,
                name: `${enr.user.firstName || ''} ${enr.user.lastName || ''}`.trim() || enr.user.email,
                email: enr.user.email,
                avatar: enr.user.avatar || '',
                coursesCount: 0,
                progressSum: 0,
                completedLessonsCount: 0,
                lastAccessed: enr.lastAccessed || enr.updatedAt,
            };
            existing.coursesCount += 1;
            existing.progressSum += Number(enr.progressPercentage) || 0;
            existing.completedLessonsCount += (enr.completedLessons || []).length;
            const acc = new Date(enr.lastAccessed || enr.updatedAt);
            if (acc > new Date(existing.lastAccessed)) existing.lastAccessed = acc;
            studentMap.set(uid, existing);

            (enr.completedLessons || []).forEach((lid) => {
                const key = lid.toString();
                completedLessonCounts.set(key, (completedLessonCounts.get(key) || 0) + 1);
            });
        });

        const students = Array.from(studentMap.values()).map((st) => {
            const avgProgress = st.coursesCount ? Math.round(st.progressSum / st.coursesCount) : 0;
            const isActive = new Date(st.lastAccessed).getTime() >= thirtyDaysAgo;
            return { ...st, avgProgress, isActive };
        });

        const mostActive = [...students]
            .sort((a, b) => b.avgProgress - a.avgProgress || b.completedLessonsCount - a.completedLessonsCount)
            .slice(0, 5);
        const mostInactive = [...students]
            .sort((a, b) => new Date(a.lastAccessed) - new Date(b.lastAccessed))
            .slice(0, 5);

        // Lesson completion metrics
        const lessonStats = [];
        let totalLessonPossible = 0;
        let totalLessonDone = 0;
        const enrolledPerCourse = new Map();
        enrollments.forEach((e) => {
            const cid = e.course?._id?.toString() || e.course?.toString();
            if (cid) enrolledPerCourse.set(cid, (enrolledPerCourse.get(cid) || 0) + 1);
        });

        myCourses.forEach((course) => {
            const courseEnrCount = enrolledPerCourse.get(course._id.toString()) || 0;
            (course.sections || []).forEach((sec) => {
                (sec.lessons || []).forEach((les) => {
                    const done = completedLessonCounts.get(les._id.toString()) || 0;
                    const rate = courseEnrCount > 0 ? Math.min(100, Math.round((done / courseEnrCount) * 100)) : 0;
                    totalLessonPossible += courseEnrCount;
                    totalLessonDone += done;
                    lessonStats.push({
                        _id: les._id,
                        title: les.title,
                        courseTitle: course.title,
                        completions: done,
                        enrolledCount: courseEnrCount,
                        rate,
                    });
                });
            });
        });

        const lectureCompletion = totalLessonPossible > 0 ? Math.round((totalLessonDone / totalLessonPossible) * 100) : 0;
        const topPerformingLessons = [...lessonStats].sort((a, b) => b.rate - a.rate || b.completions - a.completions).slice(0, 5);
        const lessonsNeedingAttention = [...lessonStats]
            .filter((l) => l.enrolledCount > 0)
            .sort((a, b) => a.rate - b.rate)
            .slice(0, 5);

        // Last 6 months activity
        const studentActivity = [];
        for (let i = 5; i >= 0; i -= 1) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const m = d.getMonth();
            const y = d.getFullYear();
            const count = enrollments.filter((e) => {
                const dt = new Date(e.lastAccessed || e.updatedAt);
                return dt.getMonth() === m && dt.getFullYear() === y;
            }).length;
            studentActivity.push({ label: MONTHS[m], value: count });
        }

        return res.status(200).json({
            success: true,
            data: {
                summary: {
                    totalStudents: students.length,
                    completionRate,
                    avgRating,
                    monthlyRevenue: Math.round(monthlyRevenue * 100) / 100,
                    lectureCompletion,
                },
                students,
                mostActive,
                mostInactive,
                topPerformingLessons,
                lessonsNeedingAttention,
                studentActivity,
            },
        });
    } catch (error) {
        return next(error);
    }
});

// GET /api/instructor/analytics?year=2026&courseId=...
router.get('/analytics', authenticate, requireRole('instructor'), async (req, res, next) => {
    try {
        const allMyCourses = await Course.find({ instructorId: req.userId }).select(
            'title category price rating studentsCount status isPublished createdAt'
        );

        const currentYear = new Date().getFullYear();
        const selectedYear = parseInt(req.query.year, 10) || currentYear;
        const selectedCourseId = req.query.courseId && req.query.courseId !== 'all' ? req.query.courseId : null;

        let targetCourses = allMyCourses;
        if (selectedCourseId) {
            const found = allMyCourses.find((c) => c._id.toString() === selectedCourseId);
            if (!found) {
                return res.status(403).json({
                    success: false,
                    message: 'Not authorized to view analytics for this course.',
                });
            }
            targetCourses = [found];
        }

        const targetIds = targetCourses.map((c) => c._id);
        const courseMap = new Map(targetCourses.map((c) => [c._id.toString(), c]));

        const [enrollments, paidOrders] = await Promise.all([
            targetIds.length
                ? Enrollment.find({ course: { $in: targetIds } })
                : [],
            targetIds.length
                ? Order.find({ status: 'paid', 'items.course': { $in: targetIds } })
                : [],
        ]);

        // Collect available years from actual data
        const yearSet = new Set([currentYear]);
        enrollments.forEach((e) => {
            const dt = new Date(e.enrolledAt || e.createdAt);
            if (!Number.isNaN(dt.getTime())) yearSet.add(dt.getFullYear());
        });
        paidOrders.forEach((o) => {
            const dt = new Date(o.createdAt);
            if (!Number.isNaN(dt.getTime())) yearSet.add(dt.getFullYear());
        });
        const availableYears = Array.from(yearSet).sort((a, b) => b - a);

        // Summary metrics
        const uniqueStudents = new Set(enrollments.map((e) => e.user.toString()));
        const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
        const activeStudentSet = new Set(
            enrollments
                .filter((e) => new Date(e.lastAccessed || e.updatedAt).getTime() >= thirtyDaysAgo)
                .map((e) => e.user.toString())
        );

        const avgCompletion =
            enrollments.length > 0
                ? Math.round(
                      enrollments.reduce((sum, e) => sum + (Number(e.progressPercentage) || 0), 0) /
                          enrollments.length
                  )
                : 0;

        // Monthly series for selectedYear
        const enrollmentGrowth = MONTHS.map((label) => ({ label, value: 0 }));
        const activeByMonth = MONTHS.map((label) => ({ label, value: 0 }));

        enrollments.forEach((e) => {
            const enrDate = new Date(e.enrolledAt || e.createdAt);
            if (enrDate.getFullYear() === selectedYear) {
                enrollmentGrowth[enrDate.getMonth()].value += 1;
            }
            const accDate = new Date(e.lastAccessed || e.updatedAt);
            if (accDate.getFullYear() === selectedYear) {
                activeByMonth[accDate.getMonth()].value += 1;
            }
        });

        // Revenue strictly from paid Order records
        let totalRevenue = 0;
        const revenueByCourse = new Map();
        paidOrders.forEach((order) => {
            const orderDate = new Date(order.createdAt);
            if (orderDate.getFullYear() !== selectedYear) return;
            (order.items || []).forEach((item) => {
                const cid = item.course?.toString();
                if (!cid || !courseMap.has(cid)) return;
                const price = Number(item.price) || 0;
                totalRevenue += price;
                revenueByCourse.set(cid, (revenueByCourse.get(cid) || 0) + price);
            });
        });

        // Per-course distribution & top performing
        const perCourseMap = new Map();
        targetCourses.forEach((c) => {
            perCourseMap.set(c._id.toString(), {
                _id: c._id,
                title: c.title,
                category: c.category,
                price: c.price,
                rating: c.rating || 0,
                enrollments: 0,
                completedCount: 0,
                progressSum: 0,
                revenue: revenueByCourse.get(c._id.toString()) || 0,
            });
        });

        enrollments.forEach((e) => {
            const entry = perCourseMap.get(e.course.toString());
            if (!entry) return;
            entry.enrollments += 1;
            entry.progressSum += Number(e.progressPercentage) || 0;
            if (e.isCompleted || (e.progressPercentage || 0) >= 100) {
                entry.completedCount += 1;
            }
        });

        const courseStats = Array.from(perCourseMap.values()).map((entry) => ({
            ...entry,
            avgCompletion:
                entry.enrollments > 0 ? Math.round(entry.progressSum / entry.enrollments) : 0,
        }));

        const participantDistribution = courseStats
            .filter((c) => c.enrollments > 0)
            .sort((a, b) => b.enrollments - a.enrollments);

        const courseProfitability = [...courseStats].sort((a, b) => b.revenue - a.revenue);
        const topPerformingCourses = [...courseStats]
            .sort((a, b) => b.enrollments - a.enrollments || b.avgCompletion - a.avgCompletion)
            .slice(0, 6);

        return res.status(200).json({
            success: true,
            data: {
                year: selectedYear,
                courseId: selectedCourseId || 'all',
                availableYears,
                coursesList: allMyCourses.map((c) => ({ _id: c._id, title: c.title })),
                summary: {
                    totalStudents: uniqueStudents.size,
                    activeParticipants: activeStudentSet.size,
                    totalRevenue: Math.round(totalRevenue * 100) / 100,
                    courseCompletionRate: avgCompletion,
                    paidOrdersCount: paidOrders.length,
                },
                enrollmentGrowth,
                activeByMonth,
                participantDistribution,
                courseProfitability,
                topPerformingCourses,
            },
        });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
