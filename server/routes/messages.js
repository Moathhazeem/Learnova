const express = require('express');
const router = express.Router();
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { authenticate } = require('../middleware/auth');

const isParticipant = (conv, userId) =>
    (conv?.participants || []).some((p) => (p._id || p).toString() === userId.toString());

// GET /api/messages/conversations — List authorized conversations with unread counts
router.get('/conversations', authenticate, async (req, res, next) => {
    try {
        const conversations = await Conversation.find({ participants: req.userId })
            .populate('participants', 'firstName lastName email avatar role')
            .populate('course', 'title')
            .sort({ lastMessageAt: -1 });

        const withUnread = await Promise.all(
            conversations.map(async (conv) => {
                const unreadCount = await Message.countDocuments({
                    conversation: conv._id,
                    sender: { $ne: req.userId },
                    readBy: { $ne: req.userId },
                });
                return { ...conv.toJSON(), unreadCount };
            })
        );

        return res.status(200).json({ success: true, data: withUnread });
    } catch (error) {
        return next(error);
    }
});

// POST /api/messages/conversations — Find or create a conversation with another user
router.post('/conversations', authenticate, async (req, res, next) => {
    try {
        const { recipientId, courseId } = req.body;
        if (!recipientId) {
            return res.status(400).json({ success: false, message: 'recipientId is required.' });
        }
        if (recipientId.toString() === req.userId.toString()) {
            return res.status(400).json({ success: false, message: 'Cannot start a conversation with yourself.' });
        }

        const query = {
            participants: { $all: [req.userId, recipientId] },
        };
        if (courseId) query.course = courseId;

        let conv = await Conversation.findOne(query);
        if (!conv) {
            conv = await Conversation.create({
                participants: [req.userId, recipientId],
                course: courseId || undefined,
                lastMessageText: '',
                lastMessageAt: new Date(),
            });
        }
        await conv.populate('participants', 'firstName lastName email avatar role');
        await conv.populate('course', 'title');

        return res.status(200).json({ success: true, data: { ...conv.toJSON(), unreadCount: 0 } });
    } catch (error) {
        return next(error);
    }
});

// GET /api/messages/conversations/:conversationId — Get messages & mark incoming read
router.get('/conversations/:conversationId', authenticate, async (req, res, next) => {
    try {
        const conv = await Conversation.findById(req.params.conversationId)
            .populate('participants', 'firstName lastName email avatar role')
            .populate('course', 'title');

        if (!conv) {
            return res.status(404).json({ success: false, message: 'Conversation not found.' });
        }
        if (!isParticipant(conv, req.userId)) {
            return res.status(403).json({ success: false, message: 'Not authorized to view this conversation.' });
        }

        await Message.updateMany(
            {
                conversation: conv._id,
                sender: { $ne: req.userId },
                readBy: { $ne: req.userId },
            },
            { $addToSet: { readBy: req.userId } }
        );

        const messages = await Message.find({ conversation: conv._id })
            .populate('sender', 'firstName lastName avatar role')
            .sort({ createdAt: 1 });

        return res.status(200).json({
            success: true,
            data: { conversation: conv, messages },
        });
    } catch (error) {
        return next(error);
    }
});

// POST /api/messages/conversations/:conversationId — Send a message
router.post('/conversations/:conversationId', authenticate, async (req, res, next) => {
    try {
        const { text } = req.body;
        if (!text || !text.trim()) {
            return res.status(400).json({ success: false, message: 'Message text is required.' });
        }

        const conv = await Conversation.findById(req.params.conversationId);
        if (!conv) {
            return res.status(404).json({ success: false, message: 'Conversation not found.' });
        }
        if (!isParticipant(conv, req.userId)) {
            return res.status(403).json({ success: false, message: 'Not authorized to send messages here.' });
        }

        const msg = await Message.create({
            conversation: conv._id,
            sender: req.userId,
            text: text.trim(),
            readBy: [req.userId],
        });

        conv.lastMessageText = text.trim().slice(0, 200);
        conv.lastMessageAt = new Date();
        await conv.save();

        await msg.populate('sender', 'firstName lastName avatar role');
        return res.status(201).json({ success: true, data: msg });
    } catch (error) {
        return next(error);
    }
});

// PATCH /api/messages/conversations/:conversationId/read — Mark conversation read
router.patch('/conversations/:conversationId/read', authenticate, async (req, res, next) => {
    try {
        const conv = await Conversation.findById(req.params.conversationId);
        if (!conv || !isParticipant(conv, req.userId)) {
            return res.status(403).json({ success: false, message: 'Not authorized.' });
        }
        await Message.updateMany(
            { conversation: conv._id, readBy: { $ne: req.userId } },
            { $addToSet: { readBy: req.userId } }
        );
        return res.status(200).json({ success: true });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
