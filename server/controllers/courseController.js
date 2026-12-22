const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const SavedCourse = require('../models/SavedCourse');
const Review = require('../models/Review');
const Cart = require('../models/Cart');
const LessonNote = require('../models/LessonNote');
const LessonQuestion = require('../models/LessonQuestion');
const { GoogleGenAI } = require('@google/genai');

// Lazily initialize Gemini client so missing API key never crashes server startup
let geminiClient = null;
const getGeminiClient = () => {
    if (!process.env.GEMINI_API_KEY) return null;
    if (!geminiClient) {
        geminiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    }
    return geminiClient;
};

const parseJsonFields = (body) => {
    ['sections', 'whatYouWillLearn', 'requirements', 'tags'].forEach((field) => {
        if (typeof body[field] === 'string') {
            try {
                body[field] = JSON.parse(body[field]);
            } catch {
                // Leave as-is if not valid JSON
            }
        }
    });
    if (body.isPublished === 'true') body.isPublished = true;
    else if (body.isPublished === 'false') body.isPublished = false;
    if (body.price !== undefined) body.price = Number(body.price) || 0;
};

// 1. Create a new course (supports optional multipart thumbnail upload)
exports.createCourse = async (req, res, next) => {
    try {
        const body = { ...req.body };
        parseJsonFields(body);

        if (req.file) {
            body.image = `/uploads/${req.file.filename}`;
        } else if (!body.image) {
            body.image = '/Photo/Adobe Illustrator logo design.png';
        }

        if (req.user) {
            body.instructorId = req.user._id;
            body.instructor = {
                name:
                    body.instructor?.name ||
                    `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() ||
                    'Learnova Instructor',
                avatar:
                    body.instructor?.avatar ||
                    req.user.avatar ||
                    '/Photo/Dimitri Abdelhak.png',
            };
        }

        const newCourse = new Course(body);
        const savedCourse = await newCourse.save();
        return res.status(201).json({ success: true, data: savedCourse });
    } catch (error) {
        return next(error);
    }
};

// 2. Update an existing course
exports.updateCourse = async (req, res, next) => {
    try {
        const { id } = req.params;
        const course = await Course.findById(id);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Course not found' });
        }

        if (
            course.instructorId &&
            req.user &&
            course.instructorId.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({ success: false, message: 'Not authorized to update this course.' });
        }

        const updates = { ...req.body };
        parseJsonFields(updates);
        if (req.file) {
            updates.image = `/uploads/${req.file.filename}`;
        }

        Object.assign(course, updates);
        await course.save();

        return res.status(200).json({
            success: true,
            message: 'Course updated successfully',
            data: course,
        });
    } catch (error) {
        return next(error);
    }
};

// 3. Toggle publish status
exports.togglePublishCourse = async (req, res, next) => {
    try {
        const course = await Course.findById(req.params.id);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Course not found' });
        }

        if (
            course.instructorId &&
            req.user &&
            course.instructorId.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({ success: false, message: 'Not authorized to modify this course.' });
        }

        course.isPublished = typeof req.body.isPublished === 'boolean'
            ? req.body.isPublished
            : !course.isPublished;
        await course.save();

        return res.status(200).json({
            success: true,
            message: course.isPublished ? 'Course published' : 'Course unpublished',
            data: course,
        });
    } catch (error) {
        return next(error);
    }
};

// 4. Delete a course
exports.deleteCourse = async (req, res, next) => {
    try {
        const { id } = req.params;
        const course = await Course.findById(id);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Course not found' });
        }

        if (
            course.instructorId &&
            req.user &&
            course.instructorId.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({ success: false, message: 'Not authorized to delete this course.' });
        }

        await course.deleteOne();
        return res.status(200).json({
            success: true,
            message: 'Course deleted successfully',
            data: course,
        });
    } catch (error) {
        return next(error);
    }
};

// 5. Get all courses with optional search, filters, sorting, and pagination
exports.getCourses = async (req, res, next) => {
    try {
        const {
            search,
            category,
            level,
            minPrice,
            maxPrice,
            minRating,
            sort,
            page,
            limit,
            includeUnpublished,
        } = req.query;

        const filter = {};
        if (includeUnpublished !== 'true') {
            filter.isPublished = { $ne: false };
        }

        if (category && category !== 'All') {
            filter.category = new RegExp(`^${category}$`, 'i');
        }
        if (level && level !== 'All') {
            filter.level = new RegExp(`^${level}$`, 'i');
        }
        if (minPrice !== undefined || maxPrice !== undefined) {
            filter.price = {};
            if (minPrice !== undefined && minPrice !== '') filter.price.$gte = Number(minPrice);
            if (maxPrice !== undefined && maxPrice !== '') filter.price.$lte = Number(maxPrice);
        }
        if (minRating !== undefined && minRating !== '') {
            filter.rating = { $gte: Number(minRating) };
        }
        if (search && search.trim()) {
            const regex = new RegExp(search.trim(), 'i');
            filter.$or = [
                { title: regex },
                { category: regex },
                { tags: regex },
                { 'instructor.name': regex },
            ];
        }

        let sortOption = { createdAt: -1 };
        if (sort === 'price_asc') sortOption = { price: 1 };
        else if (sort === 'price_desc') sortOption = { price: -1 };
        else if (sort === 'rating') sortOption = { rating: -1 };
        else if (sort === 'popular') sortOption = { studentsCount: -1, rating: -1 };

        const pageNum = Math.max(parseInt(page, 10) || 1, 1);
        const limitNum = limit ? Math.max(parseInt(limit, 10) || 12, 1) : 0;

        const total = await Course.countDocuments(filter);
        let query = Course.find(filter).sort(sortOption);

        if (limitNum > 0) {
            query = query.skip((pageNum - 1) * limitNum).limit(limitNum);
        }

        const courses = await query;

        return res.status(200).json({
            success: true,
            count: courses.length,
            total,
            page: pageNum,
            totalPages: limitNum > 0 ? Math.ceil(total / limitNum) : 1,
            data: courses,
        });
    } catch (error) {
        return next(error);
    }
};

exports.getAllCourses = exports.getCourses;

// 6. Get single course by ID
exports.getCourseById = async (req, res, next) => {
    try {
        const course = await Course.findById(req.params.id);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Course not found' });
        }
        return res.status(200).json({ success: true, data: course });
    } catch (error) {
        return next(error);
    }
};

// 7. Enroll a user in a course
exports.enrollCourse = async (req, res, next) => {
    try {
        const userId = req.userId || req.body.userId;
        const { courseId } = req.body;
        if (!userId || !courseId) {
            return res.status(400).json({ success: false, message: 'userId and courseId are required' });
        }

        const existingEnrollment = await Enrollment.findOne({ user: userId, course: courseId });
        if (existingEnrollment) {
            return res.status(400).json({
                success: false,
                message: 'Already enrolled in this course',
                data: existingEnrollment,
            });
        }

        const newEnrollment = new Enrollment({
            user: userId,
            course: courseId,
            progressPercentage: 0,
            timeLeft: 'In progress',
            isCompleted: false,
        });

        await newEnrollment.save();
        await Course.findByIdAndUpdate(courseId, { $inc: { studentsCount: 1 } }).catch(() => {});
        await newEnrollment.populate('course');

        return res.status(201).json({
            success: true,
            message: 'Enrolled successfully',
            data: newEnrollment,
        });
    } catch (error) {
        return next(error);
    }
};

// 8. Get in-progress courses for a user
exports.getInProgressCourses = async (req, res, next) => {
    try {
        const targetUserId = req.params.userId || req.userId;
        const enrollments = await Enrollment.find({
            user: targetUserId,
            isCompleted: false,
        })
            .sort({ lastAccessed: -1 })
            .populate('course');

        return res.status(200).json({ success: true, data: enrollments });
    } catch (error) {
        return next(error);
    }
};

// 9. Get all enrolled courses for a user
exports.getEnrolledCourses = async (req, res, next) => {
    try {
        const targetUserId = req.params.userId || req.userId;
        const enrollments = await Enrollment.find({ user: targetUserId })
            .sort({ lastAccessed: -1 })
            .populate('course');

        return res.status(200).json({ success: true, data: enrollments });
    } catch (error) {
        return next(error);
    }
};

// 10. Update course progress
exports.updateProgress = async (req, res, next) => {
    try {
        const userId = req.userId || req.body.userId;
        const { courseId, progressPercentage, timeLeft } = req.body;
        if (!userId || !courseId) {
            return res.status(400).json({ success: false, message: 'userId and courseId are required' });
        }

        const clampedProgress = Math.max(0, Math.min(100, Number(progressPercentage) || 0));
        let enrollment = await Enrollment.findOne({ user: userId, course: courseId });

        if (!enrollment) {
            enrollment = new Enrollment({
                user: userId,
                course: courseId,
                progressPercentage: clampedProgress,
                timeLeft: timeLeft || 'In progress',
                isCompleted: clampedProgress >= 100,
            });
        } else {
            enrollment.progressPercentage = clampedProgress;
            enrollment.timeLeft = clampedProgress >= 100 ? 'Completed' : (timeLeft || enrollment.timeLeft);
            enrollment.lastAccessed = Date.now();
            enrollment.isCompleted = clampedProgress >= 100;
        }

        await enrollment.save();
        return res.status(200).json({
            success: true,
            message: 'Progress updated successfully',
            data: enrollment,
        });
    } catch (error) {
        return next(error);
    }
};

// 11. Save / unsave a course for the authenticated user
exports.toggleSaveCourse = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId);
        const { courseId } = req.params;
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const index = user.savedCourses.findIndex((id) => id.toString() === courseId);
        let saved = false;
        if (index === -1) {
            user.savedCourses.push(courseId);
            await SavedCourse.findOneAndUpdate(
                { user: req.userId, course: courseId },
                { user: req.userId, course: courseId },
                { upsert: true }
            );
            saved = true;
        } else {
            user.savedCourses.splice(index, 1);
            await SavedCourse.deleteOne({ user: req.userId, course: courseId });
            saved = false;
        }

        await user.save();
        return res.status(200).json({
            success: true,
            saved,
            savedCourses: user.savedCourses,
            message: saved ? 'Course saved' : 'Course removed from saved',
        });
    } catch (error) {
        return next(error);
    }
};

// 12. Get authenticated user's saved courses
exports.getSavedCourses = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId).populate('savedCourses');
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        return res.status(200).json({
            success: true,
            data: user.savedCourses || [],
        });
    } catch (error) {
        return next(error);
    }
};

// 13. AI Recommendations with safe fallback
exports.getRecommendations = async (req, res) => {
    try {
        const { userId } = req.params;
        const userEnrollments = await Enrollment.find({ user: userId }).populate('course');
        const watchedCoursesTitles = userEnrollments.filter((e) => e.course).map((e) => e.course.title);
        const allCourses = await Course.find({ isPublished: { $ne: false } });

        if (watchedCoursesTitles.length === 0) {
            return res.status(200).json({
                success: true,
                data: allCourses.slice(0, 4),
            });
        }

        const watchedIdsStr = userEnrollments.map((e) => e.course?._id?.toString()).filter(Boolean);
        const availableCourses = allCourses.filter((c) => !watchedIdsStr.includes(c._id.toString()));

        if (availableCourses.length === 0) {
            return res.status(200).json({ success: true, data: [] });
        }

        const ai = getGeminiClient();
        if (!ai) {
            return res.status(200).json({
                success: true,
                message: 'Fallback recommendations',
                data: availableCourses.slice(0, 4),
            });
        }

        const prompt = `
            You are an AI recommendation system for an e-learning platform named Learnova.
            The user has watched/is currently studying these courses: ${JSON.stringify(watchedCoursesTitles)}.
            
            Here is the list of available courses they haven't taken yet:
            ${JSON.stringify(availableCourses.map((c) => ({ id: c._id, title: c.title, category: c.category, tags: c.tags })))}

            Task: Select the best 4 courses from the available courses that match the user's interests based on what they watched.
            Output format: Return ONLY a valid JSON array containing ONLY the MongoDB course IDs (_id) of the selected 4 courses. Example: ["id1", "id2", "id3", "id4"]. Do not include markdown code blocks or extra text.
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });

        const cleanJsonText = response.text.trim().replace(/```json/g, '').replace(/```/g, '').trim();
        const recommendedIds = JSON.parse(cleanJsonText);
        const recommendedCourses = await Course.find({ _id: { $in: recommendedIds } });

        return res.status(200).json({
            success: true,
            message: 'AI recommendations fetched successfully',
            data: recommendedCourses,
        });
    } catch (error) {
        console.error('Gemini AI Error / Fallback:', error.message);
        const fallbackCourses = await Course.find({ isPublished: { $ne: false } }).limit(4);
        return res.status(200).json({
            success: true,
            message: 'Fallback recommendations',
            data: fallbackCourses,
        });
    }
};

// 14. Get reviews & nested replies for a course
exports.getCourseReviews = async (req, res, next) => {
    try {
        const reviews = await Review.find({ course: req.params.id })
            .sort({ createdAt: -1 })
            .populate('user', 'firstName lastName avatar role')
            .populate('replies.user', 'firstName lastName avatar role');

        return res.status(200).json({
            success: true,
            count: reviews.length,
            data: reviews,
        });
    } catch (error) {
        return next(error);
    }
};

// 15. Create or update a review for a course & recompute course rating
exports.upsertCourseReview = async (req, res, next) => {
    try {
        const courseId = req.params.id;
        const { rating, comment } = req.body;
        const numericRating = Number(rating);

        if (!numericRating || numericRating < 1 || numericRating > 5) {
            return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5.' });
        }

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Course not found.' });
        }

        const review = await Review.findOneAndUpdate(
            { user: req.userId, course: courseId },
            { rating: numericRating, comment: (comment || '').trim() },
            { upsert: true, returnDocument: 'after', runValidators: true }
        );

        const stats = await Review.aggregate([
            { $match: { course: course._id } },
            { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
        ]);
        if (stats.length > 0) {
            course.rating = Math.round(stats[0].avg * 10) / 10;
            course.reviewsCount = stats[0].count;
            await course.save();
        }

        await review.populate('user', 'firstName lastName avatar role');
        await review.populate('replies.user', 'firstName lastName avatar role');

        return res.status(200).json({
            success: true,
            message: 'Review saved.',
            data: review,
            courseRating: course.rating,
            reviewsCount: course.reviewsCount,
        });
    } catch (error) {
        return next(error);
    }
};

// 16. Add a nested reply to a review
exports.addReviewReply = async (req, res, next) => {
    try {
        const { id: courseId, reviewId } = req.params;
        const { comment } = req.body;

        if (!comment || !comment.trim()) {
            return res.status(400).json({ success: false, message: 'Reply text is required.' });
        }

        const review = await Review.findOne({ _id: reviewId, course: courseId });
        if (!review) {
            return res.status(404).json({ success: false, message: 'Review not found.' });
        }

        review.replies.push({ user: req.userId, comment: comment.trim() });
        await review.save();
        await review.populate('user', 'firstName lastName avatar role');
        await review.populate('replies.user', 'firstName lastName avatar role');

        return res.status(201).json({
            success: true,
            message: 'Reply added.',
            data: review,
        });
    } catch (error) {
        return next(error);
    }
};

// 17. Get authenticated user's cart
exports.getCart = async (req, res, next) => {
    try {
        const cart = await Cart.findOne({ user: req.userId }).populate('items.course');
        return res.status(200).json({
            success: true,
            data: cart ? cart.items.filter((i) => i.course) : [],
        });
    } catch (error) {
        return next(error);
    }
};

// 18. Add course to cart
exports.addToCart = async (req, res, next) => {
    try {
        const { courseId } = req.body;
        if (!courseId) {
            return res.status(400).json({ success: false, message: 'courseId is required.' });
        }

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Course not found.' });
        }

        let cart = await Cart.findOne({ user: req.userId });
        if (!cart) {
            cart = new Cart({ user: req.userId, items: [{ course: courseId }] });
        } else {
            const exists = cart.items.some((item) => item.course.toString() === courseId);
            if (!exists) {
                cart.items.push({ course: courseId });
            }
        }
        await cart.save();
        await cart.populate('items.course');

        return res.status(200).json({
            success: true,
            message: 'Added to cart.',
            data: cart.items.filter((i) => i.course),
        });
    } catch (error) {
        return next(error);
    }
};

// 19. Remove course from cart
exports.removeFromCart = async (req, res, next) => {
    try {
        const { courseId } = req.params;
        const cart = await Cart.findOne({ user: req.userId });
        if (!cart) {
            return res.status(200).json({ success: true, data: [] });
        }

        cart.items = cart.items.filter((item) => item.course.toString() !== courseId);
        await cart.save();
        await cart.populate('items.course');

        return res.status(200).json({
            success: true,
            message: 'Removed from cart.',
            data: cart.items.filter((i) => i.course),
        });
    } catch (error) {
        return next(error);
    }
};

// 20. Get authenticated user's enrollment for a single course
exports.getCourseEnrollment = async (req, res, next) => {
    try {
        const enrollment = await Enrollment.findOne({
            user: req.userId,
            course: req.params.id,
        });
        return res.status(200).json({
            success: true,
            data: enrollment || null,
        });
    } catch (error) {
        return next(error);
    }
};

// 21. Toggle or mark a lesson complete & recompute enrollment progress from actual lessons
exports.toggleLessonComplete = async (req, res, next) => {
    try {
        const { id: courseId, lessonId } = req.params;
        const { completed } = req.body || {};

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Course not found.' });
        }

        const totalLessons = (course.sections || []).reduce(
            (sum, sec) => sum + (sec.lessons?.length || 0),
            0
        );

        let enrollment = await Enrollment.findOne({ user: req.userId, course: courseId });
        if (!enrollment) {
            enrollment = new Enrollment({
                user: req.userId,
                course: courseId,
                completedLessons: [],
                progressPercentage: 0,
                timeLeft: 'In progress',
                isCompleted: false,
            });
            await Course.findByIdAndUpdate(courseId, { $inc: { studentsCount: 1 } }).catch(() => {});
        }

        const existingIndex = enrollment.completedLessons.findIndex(
            (id) => id.toString() === lessonId
        );
        const shouldComplete = typeof completed === 'boolean' ? completed : existingIndex === -1;

        if (shouldComplete && existingIndex === -1) {
            enrollment.completedLessons.push(lessonId);
        } else if (!shouldComplete && existingIndex !== -1) {
            enrollment.completedLessons.splice(existingIndex, 1);
        }

        const completedCount = enrollment.completedLessons.length;
        const pct = totalLessons > 0 ? Math.min(100, Math.round((completedCount / totalLessons) * 100)) : 0;
        enrollment.progressPercentage = pct;
        enrollment.isCompleted = pct >= 100;
        enrollment.timeLeft = pct >= 100 ? 'Completed' : `${Math.max(totalLessons - completedCount, 0)} lessons left`;
        enrollment.lastAccessed = Date.now();
        await enrollment.save();

        return res.status(200).json({
            success: true,
            completed: shouldComplete,
            data: enrollment,
        });
    } catch (error) {
        return next(error);
    }
};

// 22. Lesson Notes CRUD
exports.getLessonNotes = async (req, res, next) => {
    try {
        const notes = await LessonNote.find({
            user: req.userId,
            course: req.params.id,
            lessonId: req.params.lessonId,
        }).sort({ createdAt: -1 });
        return res.status(200).json({ success: true, data: notes });
    } catch (error) {
        return next(error);
    }
};

exports.createLessonNote = async (req, res, next) => {
    try {
        const { content, timestampSeconds } = req.body;
        if (!content || !content.trim()) {
            return res.status(400).json({ success: false, message: 'Note content is required.' });
        }
        const note = await LessonNote.create({
            user: req.userId,
            course: req.params.id,
            lessonId: req.params.lessonId,
            timestampSeconds: Math.max(0, Number(timestampSeconds) || 0),
            content: content.trim(),
        });
        return res.status(201).json({ success: true, data: note });
    } catch (error) {
        return next(error);
    }
};

exports.updateLessonNote = async (req, res, next) => {
    try {
        const { content } = req.body;
        if (!content || !content.trim()) {
            return res.status(400).json({ success: false, message: 'Note content is required.' });
        }
        const updated = await LessonNote.findOneAndUpdate(
            { _id: req.params.noteId, user: req.userId },
            { content: content.trim() },
            { returnDocument: 'after', runValidators: true }
        );
        if (!updated) {
            return res.status(404).json({ success: false, message: 'Note not found.' });
        }
        return res.status(200).json({ success: true, data: updated });
    } catch (error) {
        return next(error);
    }
};

exports.deleteLessonNote = async (req, res, next) => {
    try {
        const deleted = await LessonNote.findOneAndDelete({
            _id: req.params.noteId,
            user: req.userId,
        });
        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Note not found.' });
        }
        return res.status(200).json({ success: true, message: 'Note deleted.' });
    } catch (error) {
        return next(error);
    }
};

// 23. Lesson Q&A
exports.getLessonQuestions = async (req, res, next) => {
    try {
        const questions = await LessonQuestion.find({
            course: req.params.id,
            lessonId: req.params.lessonId,
        })
            .sort({ createdAt: -1 })
            .populate('user', 'firstName lastName avatar role')
            .populate('answers.user', 'firstName lastName avatar role');
        return res.status(200).json({ success: true, data: questions });
    } catch (error) {
        return next(error);
    }
};

exports.createLessonQuestion = async (req, res, next) => {
    try {
        const { title, body } = req.body;
        if (!title?.trim() || !body?.trim()) {
            return res.status(400).json({ success: false, message: 'Question title and details are required.' });
        }
        const q = await LessonQuestion.create({
            user: req.userId,
            course: req.params.id,
            lessonId: req.params.lessonId,
            title: title.trim(),
            body: body.trim(),
        });
        await q.populate('user', 'firstName lastName avatar role');
        return res.status(201).json({ success: true, data: q });
    } catch (error) {
        return next(error);
    }
};

exports.answerLessonQuestion = async (req, res, next) => {
    try {
        const { body } = req.body;
        if (!body?.trim()) {
            return res.status(400).json({ success: false, message: 'Answer text is required.' });
        }
        const q = await LessonQuestion.findById(req.params.questionId);
        if (!q) {
            return res.status(404).json({ success: false, message: 'Question not found.' });
        }
        q.answers.push({
            user: req.userId,
            body: body.trim(),
            isInstructorReply: req.user?.role === 'instructor',
        });
        await q.save();
        await q.populate('user', 'firstName lastName avatar role');
        await q.populate('answers.user', 'firstName lastName avatar role');
        return res.status(201).json({ success: true, data: q });
    } catch (error) {
        return next(error);
    }
};
