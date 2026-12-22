const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
    {
        participants: {
            type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
            validate: [(v) => v.length >= 2, 'Conversation must have at least two participants.'],
        },
        course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
        lastMessageText: { type: String, default: '' },
        lastMessageAt: { type: Date, default: Date.now },
    },
    { timestamps: true }
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);
