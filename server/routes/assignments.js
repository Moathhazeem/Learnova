const path = require('path');
const fs = require('fs');
const express = require('express');
const router = express.Router();
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Course = require('../models/Course');
const upload = require('../middleware/upload');
const { authenticate, requireRole } = require('../middleware/auth');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const sanitizeFileName = (name = 'submission') =>
    path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);

// GET /api/assignments/instructor/my — Instructor's assignments with submission counts
router.get('/instructor/my', authenticate, requireRole('instructor'), async (req, res, next) => {
    try {
        const assignments = await Assignment.find({ instructor: req.userId })
            .populate('course', 'title')
            .sort({ createdAt: -1 });

        const withCounts = await Promise.all(
            assignments.map(async (a) => {
                const count = await Submission.countDocuments({ assignment: a._id });
                return { ...a.toJSON(), submissionsCount: count };
            })
        );

        return res.status(200).json({ success: true, data: withCounts });
    } catch (error) {
        return next(error);
    }
});

// GET /api/assignments/course/:courseId — Course assignments + current student's submission
router.get('/course/:courseId', authenticate, async (req, res, next) => {
    try {
        const assignments = await Assignment.find({
            course: req.params.courseId,
            status: 'published',
        }).sort({ createdAt: 1 });

        const ids = assignments.map((a) => a._id);
        const mySubmissions = await Submission.find({
            assignment: { $in: ids },
            student: req.userId,
        });
        const subMap = new Map(mySubmissions.map((s) => [s.assignment.toString(), s]));

        const data = assignments.map((a) => ({
            ...a.toJSON(),
            mySubmission: subMap.get(a._id.toString()) || null,
        }));

        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
});

// POST /api/assignments — Create assignment (instructor only)
router.post('/', authenticate, requireRole('instructor'), async (req, res, next) => {
    try {
        const { courseId, title, description, dueDate, maxScore } = req.body;
        if (!courseId || !title?.trim()) {
            return res.status(400).json({ success: false, message: 'courseId and title are required.' });
        }
        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Course not found.' });
        }
        if (course.instructorId && course.instructorId.toString() !== req.userId.toString()) {
            return res.status(403).json({ success: false, message: 'Not authorized for this course.' });
        }
        const allowedStatuses = ['draft', 'published', 'closed'];
        const created = await Assignment.create({
            course: courseId,
            instructor: req.userId,
            title: title.trim(),
            description: (description || '').trim(),
            dueDate: dueDate || undefined,
            maxScore: Math.max(1, Number(maxScore) || 100),
            status: allowedStatuses.includes(req.body.status) ? req.body.status : 'published',
        });
        await created.populate('course', 'title');
        return res.status(201).json({ success: true, data: created });
    } catch (error) {
        return next(error);
    }
});

// PUT /api/assignments/:assignmentId — Update assignment (instructor owner only)
router.put('/:assignmentId', authenticate, requireRole('instructor'), async (req, res, next) => {
    try {
        const assignment = await Assignment.findById(req.params.assignmentId);
        if (!assignment) {
            return res.status(404).json({ success: false, message: 'Assignment not found.' });
        }
        if (assignment.instructor.toString() !== req.userId.toString()) {
            return res.status(403).json({ success: false, message: 'Not authorized to edit this assignment.' });
        }
        const { title, description, courseId, dueDate, maxScore, status } = req.body;
        if (title !== undefined) assignment.title = title.trim();
        if (description !== undefined) assignment.description = description.trim();
        if (courseId) assignment.course = courseId;
        if (dueDate !== undefined) assignment.dueDate = dueDate || undefined;
        if (maxScore !== undefined) assignment.maxScore = Math.max(1, Number(maxScore) || 100);
        if (['draft', 'published', 'closed'].includes(status)) assignment.status = status;
        await assignment.save();
        await assignment.populate('course', 'title');
        return res.status(200).json({ success: true, data: assignment });
    } catch (error) {
        return next(error);
    }
});

// DELETE /api/assignments/:assignmentId — Delete assignment & its submissions (instructor owner only)
router.delete('/:assignmentId', authenticate, requireRole('instructor'), async (req, res, next) => {
    try {
        const assignment = await Assignment.findById(req.params.assignmentId);
        if (!assignment) {
            return res.status(404).json({ success: false, message: 'Assignment not found.' });
        }
        if (assignment.instructor.toString() !== req.userId.toString()) {
            return res.status(403).json({ success: false, message: 'Not authorized to delete this assignment.' });
        }
        await Submission.deleteMany({ assignment: assignment._id });
        await assignment.deleteOne();
        return res.status(200).json({ success: true, message: 'Assignment deleted.' });
    } catch (error) {
        return next(error);
    }
});

// POST /api/assignments/:assignmentId/submit — Student submits text/file via Multer
router.post('/:assignmentId/submit', authenticate, upload.single('file'), async (req, res, next) => {
    try {
        const assignment = await Assignment.findById(req.params.assignmentId);
        if (!assignment) {
            if (req.file?.path) fs.unlink(req.file.path, () => {});
            return res.status(404).json({ success: false, message: 'Assignment not found.' });
        }

        const content = (req.body?.content || '').trim();
        if (!req.file && !content) {
            return res.status(400).json({
                success: false,
                message: 'Please attach a file or enter submission notes.',
            });
        }

        const updates = {
            content,
            status: 'submitted',
            submittedAt: new Date(),
        };

        if (req.file) {
            updates.originalFileName = sanitizeFileName(req.file.originalname);
            updates.storedFileName = path.basename(req.file.filename);
            updates.attachmentUrl = `/uploads/${updates.storedFileName}`;
            updates.mimeType = req.file.mimetype;
            updates.fileSize = req.file.size;
        }

        const submission = await Submission.findOneAndUpdate(
            { assignment: assignment._id, student: req.userId },
            { $set: updates },
            { upsert: true, returnDocument: 'after', runValidators: true }
        );

        return res.status(200).json({
            success: true,
            message: 'Assignment submitted successfully.',
            data: submission,
        });
    } catch (error) {
        if (req.file?.path) fs.unlink(req.file.path, () => {});
        return next(error);
    }
});

// GET /api/assignments/:assignmentId/submissions — Instructor views submissions
router.get('/:assignmentId/submissions', authenticate, requireRole('instructor'), async (req, res, next) => {
    try {
        const assignment = await Assignment.findById(req.params.assignmentId);
        if (!assignment) {
            return res.status(404).json({ success: false, message: 'Assignment not found.' });
        }
        if (assignment.instructor.toString() !== req.userId.toString()) {
            return res.status(403).json({ success: false, message: 'Not authorized to view these submissions.' });
        }

        const submissions = await Submission.find({ assignment: assignment._id })
            .populate('student', 'firstName lastName email avatar')
            .sort({ submittedAt: -1 });

        return res.status(200).json({ success: true, data: submissions });
    } catch (error) {
        return next(error);
    }
});

// GET /api/assignments/submissions/:submissionId/download — Authorized file download
router.get('/submissions/:submissionId/download', authenticate, async (req, res, next) => {
    try {
        const submission = await Submission.findById(req.params.submissionId).populate('assignment');
        if (!submission || !submission.storedFileName) {
            return res.status(404).json({ success: false, message: 'Submission file not found.' });
        }

        const isOwnerStudent = submission.student.toString() === req.userId.toString();
        const isAssignmentInstructor =
            submission.assignment?.instructor?.toString() === req.userId.toString();

        if (!isOwnerStudent && !isAssignmentInstructor) {
            return res.status(403).json({ success: false, message: 'Not authorized to download this file.' });
        }

        const safeName = path.basename(submission.storedFileName);
        const filePath = path.join(UPLOAD_DIR, safeName);
        if (!filePath.startsWith(UPLOAD_DIR) || !fs.existsSync(filePath)) {
            return res.status(404).json({ success: false, message: 'File no longer exists on server.' });
        }

        return res.download(filePath, submission.originalFileName || safeName);
    } catch (error) {
        return next(error);
    }
});

// PATCH /api/assignments/submissions/:submissionId/grade — Instructor grades & adds feedback
router.patch('/submissions/:submissionId/grade', authenticate, requireRole('instructor'), async (req, res, next) => {
    try {
        const submission = await Submission.findById(req.params.submissionId).populate('assignment');
        if (!submission) {
            return res.status(404).json({ success: false, message: 'Submission not found.' });
        }
        if (submission.assignment?.instructor?.toString() !== req.userId.toString()) {
            return res.status(403).json({ success: false, message: 'Not authorized to grade this submission.' });
        }

        const maxScore = submission.assignment?.maxScore || 100;
        if (req.body.score !== undefined && req.body.score !== '') {
            const numeric = Number(req.body.score);
            if (!Number.isFinite(numeric) || numeric < 0 || numeric > maxScore) {
                return res.status(400).json({
                    success: false,
                    message: `Score must be between 0 and ${maxScore}.`,
                });
            }
            submission.score = numeric;
        }
        if (req.body.feedback !== undefined) {
            submission.feedback = String(req.body.feedback).trim();
        }
        const allowedStatuses = ['submitted', 'graded', 'resubmit'];
        if (req.body.status && allowedStatuses.includes(req.body.status)) {
            submission.status = req.body.status;
        } else {
            submission.status = 'graded';
        }
        submission.gradedAt = new Date();
        await submission.save();
        await submission.populate('student', 'firstName lastName email avatar');

        return res.status(200).json({
            success: true,
            message: 'Submission updated.',
            data: submission,
        });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
