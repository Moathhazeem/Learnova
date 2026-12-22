/**
 * Idempotent development seed script for Learnova MongoDB database.
 * Run via: npm run seed (from /server)
 *
 * Safe to run repeatedly — uses upserts / existence checks to avoid duplicates.
 */

const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const User = require('../models/User');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Review = require('../models/Review');
const SavedCourse = require('../models/SavedCourse');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Notification = require('../models/Notification');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const FAQ = require('../models/FAQ');

const upsertUser = async ({ email, password, ...rest }) => {
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return existing;
    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(password, salt);
    return User.create({ email: email.toLowerCase(), password: hashed, ...rest });
};

const upsertCourse = async (courseData) => {
    const existing = await Course.findOne({ slug: courseData.slug });
    if (existing) return existing;
    return Course.create(courseData);
};

async function runSeed() {
    if (!process.env.MONGO_URI) {
        console.error('MONGO_URI is missing in server/.env');
        process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    // 1. Seed Demo & Additional Accounts
    const instructor1 = await upsertUser({
        firstName: 'Dimitri',
        lastName: 'Abdelhak',
        email: 'instructor@learnova.dev',
        password: process.env.SEED_INSTRUCTOR_PASSWORD || 'Instructor@123',
        phoneNumber: '+12025550101',
        role: 'instructor',
        avatar: '/Photo/Dimitri Abdelhak.png',
        title: 'Senior Design & Creative Director',
        bio: 'Award-winning designer teaching Adobe Creative Suite, branding, and visual storytelling.',
    });

    const instructor2 = await upsertUser({
        firstName: 'Alex',
        lastName: 'Johnson',
        email: 'alex.instructor@learnova.dev',
        password: process.env.SEED_INSTRUCTOR_PASSWORD || 'Instructor@123',
        phoneNumber: '+12025550102',
        role: 'instructor',
        avatar: '/Photo/Alex Johnson.png',
        title: 'Full-Stack Software Engineer',
        bio: 'Architecting scalable React, Node.js, and cloud-native applications for over 10 years.',
    });

    const student1 = await upsertUser({
        firstName: 'Maya',
        lastName: 'Hassan',
        email: 'student@learnova.dev',
        password: process.env.SEED_STUDENT_PASSWORD || 'Student@123',
        phoneNumber: '+12025550111',
        role: 'student',
        avatar: '/Photo/women_suites_1.jpg',
        title: 'Product Design Learner',
        interests: ['UI/UX Design', 'Computer Science', 'Business'],
    });

    const student2 = await upsertUser({
        firstName: 'Omar',
        lastName: 'Khalid',
        email: 'omar.student@learnova.dev',
        password: process.env.SEED_STUDENT_PASSWORD || 'Student@123',
        phoneNumber: '+12025550112',
        role: 'student',
        avatar: '/Photo/man_suites_4.jpg',
        title: 'Frontend Developer',
        interests: ['Web Development', 'Data Science', 'Artificial Intelligence'],
    });

    // 2. Seed Courses with Sections & Lessons
    const courseDefs = [
        {
            title: 'Adobe Illustrator — Logo Design',
            slug: 'adobe-illustrator-logo-design',
            subtitle: 'Master vector shapes, typography, and brand identity systems.',
            description: 'Learn professional logo design workflows from initial concept sketches to client-ready vector deliverables in Adobe Illustrator.',
            image: '/Photo/Adobe Illustrator logo design.png',
            price: 50,
            duration: '6h 30m',
            level: 'Beginner',
            category: 'Graphic Design',
            instructorId: instructor1._id,
            instructor: { name: 'Dimitri Abdelhak', avatar: '/Photo/Dimitri Abdelhak.png' },
            tags: ['illustrator', 'logo', 'branding', 'design'],
            whatYouWillLearn: [
                'Build crisp vector logos using the Pen and Shape Builder tools',
                'Select color palettes and typography that reinforce brand identity',
                'Prepare print and digital export packages for clients',
            ],
            requirements: ['Adobe Illustrator installed', 'No prior design experience required'],
            sections: [
                {
                    title: 'Foundations of Vector Design',
                    description: 'Core workspace, shapes, and anchor points.',
                    lessons: [
                        { title: 'Welcome & Course Overview', type: 'video', duration: '6:15', videoUrl: '/video/demo.mp4', isFreePreview: true },
                        { title: 'Navigating the Illustrator Workspace', type: 'video', duration: '12:40', videoUrl: '/video/demo_3.mp4', isFreePreview: true },
                        { title: 'Shape Builder Mastery', type: 'video', duration: '18:20', videoUrl: '/video/demo_4.mp4' },
                    ],
                },
                {
                    title: 'Real-World Logo Project',
                    description: 'From brief to final presentation.',
                    lessons: [
                        { title: 'Concept Sketching & Grids', type: 'reading', duration: '10:00', content: 'Review the brand brief and construct balanced geometric logo grids.' },
                        { title: 'Color Theory & Export Checklist', type: 'video', duration: '15:10', videoUrl: '/video/demo_5.mp4' },
                    ],
                },
            ],
        },
        {
            title: 'React.js Complete Masterclass',
            slug: 'reactjs-complete-masterclass',
            subtitle: 'Build modern, responsive SPAs with React Hooks and Router.',
            description: 'Go from fundamentals to production-ready React architecture with reusable components, API integration, and state management.',
            image: '/Photo/ReactJs.jfif',
            price: 65,
            duration: '12h 15m',
            level: 'Intermediate',
            category: 'Computer Science',
            instructorId: instructor2._id,
            instructor: { name: 'Alex Johnson', avatar: '/Photo/Alex Johnson.png' },
            tags: ['react', 'javascript', 'frontend', 'web'],
            whatYouWillLearn: [
                'Design modular, accessible React components',
                'Manage routing, forms, and authenticated API requests',
                'Optimize rendering performance and bundle size',
            ],
            requirements: ['Basic HTML, CSS, and JavaScript knowledge'],
            sections: [
                {
                    title: 'Modern React Essentials',
                    lessons: [
                        { title: 'Component Architecture & Props', type: 'video', duration: '14:20', videoUrl: '/video/demo.mp4', isFreePreview: true },
                        { title: 'Hooks Deep Dive (useState, useEffect, useCallback)', type: 'video', duration: '24:00', videoUrl: '/video/demo_3.mp4' },
                    ],
                },
                {
                    title: 'Full-Stack Integration',
                    lessons: [
                        { title: 'Axios Interceptors & JWT Auth', type: 'video', duration: '19:45', videoUrl: '/video/demo_6.mp4' },
                        { title: 'Building Protected Routes', type: 'reading', duration: '8:30', content: 'Implement role-based route protection cleanly with React Router.' },
                    ],
                },
            ],
        },
        {
            title: 'UI/UX Design — Research to Prototype',
            slug: 'ui-ux-design-research-to-prototype',
            subtitle: 'Design intuitive digital products users love.',
            description: 'Cover user research, wireframing, Figma prototyping, usability testing, and design systems end-to-end.',
            image: '/Photo/UX design.jfif',
            price: 55,
            duration: '9h 40m',
            level: 'Beginner',
            category: 'UI/UX Design',
            instructorId: instructor1._id,
            instructor: { name: 'Dimitri Abdelhak', avatar: '/Photo/Dimitri Abdelhak.png' },
            tags: ['ux', 'ui', 'figma', 'prototype'],
            whatYouWillLearn: [
                'Conduct lightweight user interviews and synthesize insights',
                'Create interactive Figma prototypes with auto-layout',
                'Validate designs with structured usability testing',
            ],
            requirements: ['A free Figma account'],
            sections: [
                {
                    title: 'Discovery & User Flows',
                    lessons: [
                        { title: 'Defining the Problem Statement', type: 'video', duration: '11:00', videoUrl: '/video/demo.mp4', isFreePreview: true },
                        { title: 'Information Architecture & Wireframes', type: 'video', duration: '16:50', videoUrl: '/video/demo_4.mp4' },
                    ],
                },
            ],
        },
        {
            title: 'Python for Data Science & Analytics',
            slug: 'python-for-data-science',
            subtitle: 'Analyze datasets, visualize insights, and build predictive models.',
            description: 'Hands-on data science bootcamp covering NumPy, Pandas, visualization techniques, and exploratory data analysis.',
            image: '/Photo/data_analytics.jfif',
            price: 70,
            duration: '14h 00m',
            level: 'Intermediate',
            category: 'Data Science',
            instructorId: instructor2._id,
            instructor: { name: 'Alex Johnson', avatar: '/Photo/Alex Johnson.png' },
            tags: ['python', 'data science', 'analytics', 'pandas'],
            whatYouWillLearn: [
                'Clean, transform, and aggregate tabular datasets with Pandas',
                'Produce clear executive charts and dashboards',
                'Apply foundational statistical analysis to business questions',
            ],
            requirements: ['Basic programming curiosity'],
            sections: [
                {
                    title: 'Getting Started with Python Data Tools',
                    lessons: [
                        { title: 'Environment Setup & Notebooks', type: 'video', duration: '9:10', videoUrl: '/video/demo.mp4', isFreePreview: true },
                        { title: 'DataFrames in Practice', type: 'video', duration: '21:30', videoUrl: '/video/demo_5.mp4' },
                    ],
                },
            ],
        },
        {
            title: 'Machine Learning Foundations',
            slug: 'machine-learning-foundations',
            subtitle: 'Understand supervised and unsupervised learning clearly.',
            description: 'Demystify regression, classification, clustering, and model evaluation with practical Python walkthroughs.',
            image: '/Photo/Machine Learning.jfif',
            price: 85,
            duration: '16h 20m',
            level: 'Advanced',
            category: 'Artificial Intelligence',
            instructorId: instructor2._id,
            instructor: { name: 'Alex Johnson', avatar: '/Photo/Alex Johnson.png' },
            tags: ['ai', 'machine learning', 'python'],
            whatYouWillLearn: [
                'Train and evaluate regression and classification models',
                'Avoid overfitting using cross-validation and regularization',
                'Interpret feature importance and metrics properly',
            ],
            requirements: ['Python basics and high school algebra'],
            sections: [
                {
                    title: 'Core ML Workflow',
                    lessons: [
                        { title: 'Bias, Variance & Generalization', type: 'video', duration: '17:25', videoUrl: '/video/demo.mp4', isFreePreview: true },
                    ],
                },
            ],
        },
        {
            title: 'Entrepreneurship & Business Strategy',
            slug: 'entrepreneurship-business-strategy',
            subtitle: 'Validate ideas, craft a BMC, and pitch investors confidently.',
            description: 'Step-by-step guide to launching a sustainable venture using lean canvas modeling, market analysis, and financial basics.',
            image: '/Photo/Entrepreneurship.jfif',
            price: 45,
            duration: '7h 15m',
            level: 'Beginner',
            category: 'Business',
            instructorId: instructor1._id,
            instructor: { name: 'Dimitri Abdelhak', avatar: '/Photo/Dimitri Abdelhak.png' },
            tags: ['business', 'startup', 'strategy', 'entrepreneurship'],
            whatYouWillLearn: [
                'Validate product-market fit before building',
                'Write a focused Business Model Canvas',
                'Estimate unit economics and runway',
            ],
            requirements: ['None'],
            sections: [
                {
                    title: 'Idea Validation',
                    lessons: [
                        { title: 'Introduction to Entrepreneurship', type: 'resource', duration: '15:00', resourceUrl: '/file/Part 1. Introduction to Entrepreneurship  creativity.pdf', isFreePreview: true },
                        { title: 'Developing Successful Business Ideas', type: 'resource', duration: '20:00', resourceUrl: '/file/Part 2. Developing Successful Business Ideas.pdf' },
                    ],
                },
            ],
        },
        {
            title: 'Public Health & Preventive Care',
            slug: 'public-health-preventive-care',
            subtitle: 'Modern frameworks for community wellness and health systems.',
            description: 'Explore epidemiology fundamentals, preventive care programs, and evidence-based public health communication.',
            image: '/Photo/Public Health.jfif',
            price: 40,
            duration: '5h 50m',
            level: 'Beginner',
            category: 'Healthcare',
            instructorId: instructor1._id,
            instructor: { name: 'Dimitri Abdelhak', avatar: '/Photo/Dimitri Abdelhak.png' },
            tags: ['healthcare', 'public health', 'preventive care'],
            whatYouWillLearn: [
                'Interpret key public health indicators',
                'Design effective community prevention campaigns',
            ],
            requirements: ['None'],
            sections: [
                {
                    title: 'Core Health Concepts',
                    lessons: [
                        { title: 'Preventive Care Principles', type: 'video', duration: '12:00', videoUrl: '/video/demo.mp4', isFreePreview: true },
                    ],
                },
            ],
        },
        {
            title: 'Node.js & Express API Engineering',
            slug: 'nodejs-express-api-engineering',
            subtitle: 'Build secure, maintainable REST APIs with MongoDB.',
            description: 'Design Express routers, Mongoose schemas, JWT auth middleware, file uploads, and centralized error handling.',
            image: '/Photo/ExpressJs&NodeJs.jfif',
            price: 60,
            duration: '10h 30m',
            level: 'Intermediate',
            category: 'Computer Science',
            instructorId: instructor2._id,
            instructor: { name: 'Alex Johnson', avatar: '/Photo/Alex Johnson.png' },
            tags: ['nodejs', 'express', 'mongodb', 'backend'],
            whatYouWillLearn: [
                'Structure REST APIs using MVC controllers and middleware',
                'Model relationships and indexes in MongoDB/Mongoose',
                'Secure endpoints with JWT and role-based access control',
            ],
            requirements: ['JavaScript ES6 fundamentals'],
            sections: [
                {
                    title: 'REST Architecture',
                    lessons: [
                        { title: 'Routing, Middleware & Error Handling', type: 'video', duration: '16:10', videoUrl: '/video/demo.mp4', isFreePreview: true },
                    ],
                },
            ],
        },
    ];

    const courses = [];
    for (const def of courseDefs) {
        courses.push(await upsertCourse(def));
    }

    // 3. Seed Enrollments
    const enrollmentPairs = [
        { user: student1._id, course: courses[0]._id, progressPercentage: 60, timeLeft: '2h 30m left', isCompleted: false },
        { user: student1._id, course: courses[1]._id, progressPercentage: 25, timeLeft: '9h 10m left', isCompleted: false },
        { user: student1._id, course: courses[5]._id, progressPercentage: 100, timeLeft: 'Completed', isCompleted: true },
        { user: student2._id, course: courses[1]._id, progressPercentage: 45, timeLeft: '6h 40m left', isCompleted: false },
        { user: student2._id, course: courses[3]._id, progressPercentage: 10, timeLeft: '12h 35m left', isCompleted: false },
    ];

    for (const ep of enrollmentPairs) {
        await Enrollment.findOneAndUpdate(
            { user: ep.user, course: ep.course },
            { $setOnInsert: ep },
            { upsert: true, new: true }
        );
    }

    // Sync course studentsCount from actual Enrollment records
    for (const course of courses) {
        const count = await Enrollment.countDocuments({ course: course._id });
        course.studentsCount = count;
        await course.save();
    }

    // 4. Seed Saved Courses (both SavedCourse collection and User.savedCourses mirror)
    const savedPairs = [
        { user: student1._id, course: courses[2]._id },
        { user: student1._id, course: courses[3]._id },
        { user: student2._id, course: courses[4]._id },
    ];
    for (const sp of savedPairs) {
        await SavedCourse.findOneAndUpdate(
            { user: sp.user, course: sp.course },
            { $setOnInsert: sp },
            { upsert: true }
        );
    }
    student1.savedCourses = [courses[2]._id, courses[3]._id];
    student2.savedCourses = [courses[4]._id];
    await student1.save();
    await student2.save();

    // 5. Seed Reviews and recompute Course ratings from actual Review records
    const reviewDefs = [
        { user: student1._id, course: courses[0]._id, rating: 5, comment: 'Clear explanations and practical logo exercises!' },
        { user: student2._id, course: courses[1]._id, rating: 5, comment: 'Best React course structure I have taken.' },
        { user: student1._id, course: courses[5]._id, rating: 4, comment: 'Great PDF templates and real startup frameworks.' },
    ];
    for (const rv of reviewDefs) {
        await Review.findOneAndUpdate(
            { user: rv.user, course: rv.course },
            { $setOnInsert: rv },
            { upsert: true }
        );
    }
    for (const course of courses) {
        const stats = await Review.aggregate([
            { $match: { course: course._id } },
            { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
        ]);
        if (stats.length > 0) {
            course.rating = Math.round(stats[0].avg * 10) / 10;
            course.reviewsCount = stats[0].count;
            await course.save();
        }
    }

    // 6. Seed Assignments & Submissions
    let assignment1 = await Assignment.findOne({ course: courses[0]._id, title: 'Design a Minimal Tech Logo' });
    if (!assignment1) {
        assignment1 = await Assignment.create({
            course: courses[0]._id,
            instructor: instructor1._id,
            title: 'Design a Minimal Tech Logo',
            description: 'Submit your grid rationale and vector concept summary for a fictional SaaS brand.',
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            maxScore: 100,
            status: 'published',
        });
    }
    await Submission.findOneAndUpdate(
        { assignment: assignment1._id, student: student1._id },
        {
            $setOnInsert: {
                content: 'Created a geometric mark using golden-ratio circles with Inter Bold wordmark.',
                status: 'graded',
                score: 94,
                feedback: 'Strong balance and clear contrast across light and dark backgrounds.',
                gradedAt: new Date(),
            },
        },
        { upsert: true }
    );

    // 7. Seed Notifications
    const notifCount = await Notification.countDocuments({ user: student1._id });
    if (notifCount === 0) {
        await Notification.insertMany([
            {
                user: student1._id,
                type: 'course',
                title: 'New lesson available',
                message: 'A new lesson was added to "Adobe Illustrator — Logo Design".',
                link: `/courses/${courses[0]._id}`,
                isRead: false,
            },
            {
                user: student1._id,
                type: 'assignment',
                title: 'Assignment graded',
                message: 'Your submission for "Design a Minimal Tech Logo" scored 94/100.',
                link: '/my-learning',
                isRead: false,
            },
            {
                user: student1._id,
                type: 'completion',
                title: 'Course completed!',
                message: 'Congratulations on completing "Entrepreneurship & Business Strategy"!',
                link: '/my-learning',
                isRead: true,
            },
        ]);
    }

    // 8. Seed Conversation & Messages
    let conv = await Conversation.findOne({
        participants: { $all: [student1._id, instructor1._id] },
        course: courses[0]._id,
    });
    if (!conv) {
        conv = await Conversation.create({
            participants: [student1._id, instructor1._id],
            course: courses[0]._id,
            lastMessageText: 'Happy to help! Try increasing the tracking slightly.',
            lastMessageAt: new Date(),
        });
        await Message.insertMany([
            {
                conversation: conv._id,
                sender: student1._id,
                text: 'Hi Dimitri, could you check the spacing on my logo wordmark?',
                readBy: [student1._id, instructor1._id],
            },
            {
                conversation: conv._id,
                sender: instructor1._id,
                text: 'Happy to help! Try increasing the tracking slightly.',
                readBy: [instructor1._id],
            },
        ]);
    }

    // 9. Seed FAQs
    const faqDefs = [
        { question: 'How do I enroll in a course?', answer: 'Open any course page, review the curriculum, and click Enroll or proceed through checkout to add it to My Learning.', category: 'Enrollment', order: 1 },
        { question: 'Can I switch between light and dark themes?', answer: 'Yes! Visit Settings → Preferences to switch between light, dark, and system themes anytime.', category: 'Account', order: 2 },
        { question: 'How do I become an instructor?', answer: 'Register with the Instructor role to access your Teacher Dashboard, publish courses, and manage student assignments.', category: 'Instructors', order: 3 },
        { question: 'Is Learnova available in Arabic?', answer: 'Yes, Learnova supports both English (LTR) and Arabic (RTL) layouts.', category: 'Platform', order: 4 },
        { question: 'How is my course progress tracked?', answer: 'Progress updates automatically as you complete lessons and persists directly to your account in MongoDB.', category: 'Learning', order: 5 },
    ];
    for (const faq of faqDefs) {
        await FAQ.findOneAndUpdate(
            { question: faq.question },
            { $setOnInsert: faq },
            { upsert: true }
        );
    }

    console.log('\nSeed completed successfully!');
    console.log(`Users:         ${await User.countDocuments()}`);
    console.log(`Courses:       ${await Course.countDocuments()}`);
    console.log(`Enrollments:   ${await Enrollment.countDocuments()}`);
    console.log(`SavedCourses:  ${await SavedCourse.countDocuments()}`);
    console.log(`Reviews:       ${await Review.countDocuments()}`);
    console.log(`Assignments:   ${await Assignment.countDocuments()}`);
    console.log(`Submissions:   ${await Submission.countDocuments()}`);
    console.log(`Notifications: ${await Notification.countDocuments()}`);
    console.log(`Conversations: ${await Conversation.countDocuments()}`);
    console.log(`Messages:      ${await Message.countDocuments()}`);
    console.log(`FAQs:          ${await FAQ.countDocuments()}`);
    console.log('\nDemo accounts (development only):');
    console.log('  Student:    student@learnova.dev');
    console.log('  Instructor: instructor@learnova.dev');

    await mongoose.disconnect();
}

runSeed().catch(async (err) => {
    console.error('Seed failed:', err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
