const express = require('express');
const router = express.Router();
const courseController = require('../controllers/courseController');
const upload = require('../middleware/upload');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');

// Saved Courses (authenticated)
router.get('/saved/list', authenticate, courseController.getSavedCourses);
router.post('/saved/:courseId', authenticate, courseController.toggleSaveCourse);

// Enrollments & Progress
router.post('/enroll', optionalAuth, courseController.enrollCourse);
router.get('/in-progress/:userId', optionalAuth, courseController.getInProgressCourses);
router.get('/enrolled/:userId', optionalAuth, courseController.getEnrolledCourses);
router.post('/progress/update', optionalAuth, courseController.updateProgress);

// AI Recommendations
router.get('/recommendations/:userId', optionalAuth, courseController.getRecommendations);

// Course Catalog (public read, instructor write)
router.get('/', courseController.getCourses);
router.get('/:id', courseController.getCourseById);
router.post('/', authenticate, requireRole('instructor'), upload.single('image'), courseController.createCourse);
router.put('/:id', authenticate, requireRole('instructor'), upload.single('image'), courseController.updateCourse);
router.patch('/:id/publish', authenticate, requireRole('instructor'), courseController.togglePublishCourse);
router.delete('/:id', authenticate, requireRole('instructor'), courseController.deleteCourse);

module.exports = router;
