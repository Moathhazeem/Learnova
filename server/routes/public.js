const express = require('express');
const router = express.Router();
const ContactMessage = require('../models/ContactMessage');
const FAQ = require('../models/FAQ');
const User = require('../models/User');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');

// POST /api/public/contact — Save submitted contact message in MongoDB
router.post('/contact', async (req, res, next) => {
    try {
        const { firstName, lastName, name, email, phone, location, subject, subjects, message } = req.body;
        const resolvedName = (name || `${firstName || ''} ${lastName || ''}`).trim();

        if (!resolvedName || !email || !message) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and message are required.',
            });
        }

        const resolvedSubject = Array.isArray(subjects) && subjects.length > 0
            ? subjects.join(', ')
            : (subject || 'General Inquiry');

        const detailParts = [];
        if (phone) detailParts.push(`Phone: ${phone}`);
        if (location) detailParts.push(`Location: ${typeof location === 'string' ? location : location.label || ''}`);
        const fullMessage = detailParts.length > 0
            ? `${message.trim()}\n\n---\n${detailParts.join(' | ')}`
            : message.trim();

        const saved = await ContactMessage.create({
            name: resolvedName,
            email: email.toLowerCase().trim(),
            subject: resolvedSubject,
            message: fullMessage,
            status: 'new',
        });

        return res.status(201).json({
            success: true,
            message: 'Your message has been sent. Our support team will reply soon.',
            data: saved,
        });
    } catch (error) {
        return next(error);
    }
});

// GET /api/public/faqs — Fetch published FAQs from MongoDB
router.get('/faqs', async (req, res, next) => {
    try {
        const { category, search } = req.query;
        const filter = { isPublished: { $ne: false } };

        if (category && category !== 'All') {
            filter.category = category;
        }
        if (search && search.trim()) {
            const regex = new RegExp(search.trim(), 'i');
            filter.$or = [{ question: regex }, { answer: regex }, { category: regex }];
        }

        const faqs = await FAQ.find(filter).sort({ order: 1, createdAt: 1 });
        return res.status(200).json({ success: true, count: faqs.length, data: faqs });
    } catch (error) {
        return next(error);
    }
});

// GET /api/public/stats — Real platform counts derived from MongoDB
router.get('/stats', async (req, res, next) => {
    try {
        const [students, instructors, courses, enrollments] = await Promise.all([
            User.countDocuments({ role: 'student' }),
            User.countDocuments({ role: 'instructor' }),
            Course.countDocuments({ isPublished: { $ne: false } }),
            Enrollment.countDocuments(),
        ]);

        return res.status(200).json({
            success: true,
            data: { students, instructors, courses, enrollments },
        });
    } catch (error) {
        return next(error);
    }
});

// GET /api/public/instructors — List instructors with derived course & student stats
router.get('/instructors', async (req, res, next) => {
    try {
        const instructors = await User.find({ role: 'instructor' })
            .select('firstName lastName email phoneNumber avatar bio title interests preferences createdAt')
            .sort({ createdAt: 1 });

        const results = await Promise.all(
            instructors.map(async (inst) => {
                const courses = await Course.find({
                    instructorId: inst._id,
                    isPublished: { $ne: false },
                }).select('studentsCount rating');
                const coursesCount = courses.length;
                const studentsCount = courses.reduce((sum, c) => sum + (c.studentsCount || 0), 0);
                const rating =
                    coursesCount > 0
                        ? Math.round((courses.reduce((sum, c) => sum + (c.rating || 0), 0) / coursesCount) * 10) / 10
                        : 5;

                return {
                    ...inst.toJSON(),
                    name: `${inst.firstName || ''} ${inst.lastName || ''}`.trim() || 'Learnova Instructor',
                    coursesCount,
                    studentsCount,
                    rating,
                };
            })
        );

        return res.status(200).json({ success: true, count: results.length, data: results });
    } catch (error) {
        return next(error);
    }
});

// GET /api/public/instructors/:instructorId — Instructor profile & their published courses
router.get('/instructors/:instructorId', async (req, res, next) => {
    try {
        const { instructorId } = req.params;
        const inst = await User.findOne({ _id: instructorId, role: 'instructor' }).select(
            'firstName lastName email phoneNumber avatar bio title interests preferences createdAt'
        );

        if (!inst) {
            return res.status(404).json({ success: false, message: 'Instructor not found.' });
        }

        const courses = await Course.find({
            instructorId: inst._id,
            isPublished: { $ne: false },
        }).sort({ createdAt: -1 });

        const studentsCount = courses.reduce((sum, c) => sum + (c.studentsCount || 0), 0);
        const rating =
            courses.length > 0
                ? Math.round((courses.reduce((sum, c) => sum + (c.rating || 0), 0) / courses.length) * 10) / 10
                : 5;

        return res.status(200).json({
            success: true,
            data: {
                instructor: {
                    ...inst.toJSON(),
                    name: `${inst.firstName || ''} ${inst.lastName || ''}`.trim() || 'Learnova Instructor',
                    coursesCount: courses.length,
                    studentsCount,
                    rating,
                },
                courses,
            },
        });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
