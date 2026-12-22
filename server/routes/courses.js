const express = require('express');
const router = express.Router();
const courseController = require('../controllers/courseController');
const upload = require('../middleware/upload');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');

// Saved Courses (authenticated)
router.get('/saved/list', authenticate, courseController.getSavedCourses);
router.post('/saved/:courseId', authenticate, courseController.toggleSaveCourse);

// Cart (authenticated)
router.get('/cart/items', authenticate, courseController.getCart);
router.post('/cart/items', authenticate, courseController.addToCart);
router.delete('/cart/items/:courseId', authenticate, courseController.removeFromCart);

// Lesson Notes & Q&A direct item routes
router.put('/notes/:noteId', authenticate, courseController.updateLessonNote);
router.delete('/notes/:noteId', authenticate, courseController.deleteLessonNote);
router.post('/questions/:questionId/answer', authenticate, courseController.answerLessonQuestion);

// Enrollments & Progress
router.post('/enroll', optionalAuth, courseController.enrollCourse);
router.get('/in-progress/:userId', optionalAuth, courseController.getInProgressCourses);
router.get('/enrolled/:userId', optionalAuth, courseController.getEnrolledCourses);
router.post('/progress/update', optionalAuth, courseController.updateProgress);

// AI Recommendations
router.get('/recommendations/:userId', optionalAuth, courseController.getRecommendations);

// Course Reviews & Nested Replies
router.get('/:id/reviews', courseController.getCourseReviews);
router.post('/:id/reviews', authenticate, courseController.upsertCourseReview);
router.post('/:id/reviews/:reviewId/reply', authenticate, courseController.addReviewReply);

// Course Player: Enrollment, Lesson Completion, Notes & Q&A
router.get('/:id/enrollment', authenticate, courseController.getCourseEnrollment);
router.post('/:id/lessons/:lessonId/complete', authenticate, courseController.toggleLessonComplete);
router.get('/:id/lessons/:lessonId/notes', authenticate, courseController.getLessonNotes);
router.post('/:id/lessons/:lessonId/notes', authenticate, courseController.createLessonNote);
router.get('/:id/lessons/:lessonId/questions', courseController.getLessonQuestions);
router.post('/:id/lessons/:lessonId/questions', authenticate, courseController.createLessonQuestion);

// Course Catalog (public read, instructor write)
router.get('/', courseController.getCourses);
router.get('/:id', courseController.getCourseById);
router.post('/', authenticate, requireRole('instructor'), upload.single('image'), courseController.createCourse);
router.put('/:id', authenticate, requireRole('instructor'), upload.single('image'), courseController.updateCourse);
router.patch('/:id/publish', authenticate, requireRole('instructor'), courseController.togglePublishCourse);
router.delete('/:id', authenticate, requireRole('instructor'), courseController.deleteCourse);

module.exports = router;
