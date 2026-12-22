const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema(
    {
        assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true },
        student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        content: { type: String, trim: true, default: '' },
        attachmentUrl: { type: String, trim: true, default: '' },
        originalFileName: { type: String, trim: true, default: '' },
        storedFileName: { type: String, trim: true, default: '' },
        mimeType: { type: String, trim: true, default: '' },
        fileSize: { type: Number, default: 0, min: 0 },
        status: {
            type: String,
            enum: ['submitted', 'graded', 'resubmit'],
            default: 'submitted',
        },
        score: { type: Number, min: 0 },
        feedback: { type: String, trim: true, default: '' },
        submittedAt: { type: Date, default: Date.now },
        gradedAt: { type: Date },
    },
    { timestamps: true }
);

submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });
submissionSchema.index({ student: 1, submittedAt: -1 });

module.exports = mongoose.model('Submission', submissionSchema);
