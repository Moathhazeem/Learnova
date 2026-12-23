const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { authenticate } = require('../middleware/auth');

// GET /api/notifications — Authenticated user's notifications with unreadCount
router.get('/', authenticate, async (req, res, next) => {
    try {
        const notifications = await Notification.find({ user: req.userId }).sort({ createdAt: -1 });
        const unreadCount = notifications.filter((n) => !n.isRead).length;
        return res.status(200).json({
            success: true,
            unreadCount,
            count: notifications.length,
            data: notifications,
        });
    } catch (error) {
        return next(error);
    }
});

// PATCH /api/notifications/read-all — Mark all user's notifications as read
router.patch('/read-all', authenticate, async (req, res, next) => {
    try {
        await Notification.updateMany({ user: req.userId, isRead: false }, { $set: { isRead: true } });
        return res.status(200).json({ success: true, message: 'All notifications marked as read.' });
    } catch (error) {
        return next(error);
    }
});

// PATCH /api/notifications/:id/read — Toggle/mark single notification read
router.patch('/:id/read', authenticate, async (req, res, next) => {
    try {
        const isRead = typeof req.body?.isRead === 'boolean' ? req.body.isRead : true;
        const updated = await Notification.findOneAndUpdate(
            { _id: req.params.id, user: req.userId },
            { $set: { isRead } },
            { returnDocument: 'after' }
        );
        if (!updated) {
            return res.status(404).json({ success: false, message: 'Notification not found.' });
        }
        return res.status(200).json({ success: true, data: updated });
    } catch (error) {
        return next(error);
    }
});

// DELETE /api/notifications/:id — Delete own notification
router.delete('/:id', authenticate, async (req, res, next) => {
    try {
        const deleted = await Notification.findOneAndDelete({ _id: req.params.id, user: req.userId });
        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Notification not found.' });
        }
        return res.status(200).json({ success: true, message: 'Notification deleted.' });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
