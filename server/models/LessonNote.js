const mongoose = require('mongoose');

const lessonNoteSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
        lessonId: { type: String, required: true, trim: true },
        timestampSeconds: { type: Number, default: 0, min: 0 },
        content: { type: String, required: true, trim: true },
    },
    { timestamps: true }
);

lessonNoteSchema.index({ user: 1, course: 1, lessonId: 1 });

module.exports = mongoose.model('LessonNote', lessonNoteSchema);
