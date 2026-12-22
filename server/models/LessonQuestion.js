const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        body: { type: String, required: true, trim: true },
        isInstructorReply: { type: Boolean, default: false },
    },
    { timestamps: true }
);

const lessonQuestionSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
        lessonId: { type: String, required: true, trim: true },
        title: { type: String, required: true, trim: true },
        body: { type: String, required: true, trim: true },
        answers: [answerSchema],
        isResolved: { type: Boolean, default: false },
    },
    { timestamps: true }
);

lessonQuestionSchema.index({ course: 1, lessonId: 1, createdAt: -1 });

module.exports = mongoose.model('LessonQuestion', lessonQuestionSchema);
