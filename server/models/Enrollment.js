const mongoose = require('mongoose');

const enrollmentSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
        progressPercentage: { type: Number, default: 0, min: 0, max: 100 },
        completedLessons: [{ type: mongoose.Schema.Types.ObjectId }],
        timeLeft: { type: String, default: '0h 0m left' },
        isCompleted: { type: Boolean, default: false },
        enrolledAt: { type: Date, default: Date.now },
        lastAccessed: { type: Date, default: Date.now },
    },
    { timestamps: true }
);

enrollmentSchema.index({ user: 1, course: 1 }, { unique: true });
enrollmentSchema.index({ user: 1, lastAccessed: -1 });
enrollmentSchema.index({ course: 1 });

module.exports = mongoose.model('Enrollment', enrollmentSchema);
