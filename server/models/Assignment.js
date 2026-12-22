const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema(
    {
        course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
        instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        title: { type: String, required: true, trim: true },
        description: { type: String, default: '', trim: true },
        dueDate: { type: Date },
        maxScore: { type: Number, default: 100, min: 1 },
        status: {
            type: String,
            enum: ['draft', 'published', 'closed'],
            default: 'published',
        },
    },
    { timestamps: true }
);

assignmentSchema.index({ course: 1, createdAt: -1 });
assignmentSchema.index({ instructor: 1 });

module.exports = mongoose.model('Assignment', assignmentSchema);
