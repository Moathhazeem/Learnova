/**
 * Notification service.
 * Checks the recipient's notificationSettings before creating in-app records,
 * and exposes email/push adapter hooks for future external providers.
 */

const Notification = require('../models/Notification');
const User = require('../models/User');

const TYPE_TO_SETTING = {
    course: 'courseAnnouncements',
    assignment: 'assignmentReminders',
    message: 'messages',
    review: 'courseAnnouncements',
    completion: 'emailUpdates',
    order: 'emailUpdates',
    system: null,
};

// Future external provider hooks (no credentials required in dev)
const emailAdapter = {
    async send({ to, subject, text }) {
        // Hook: integrate SendGrid / Resend / Nodemailer when configured
        return { sent: false, channel: 'email', reason: 'Email provider not configured', to, subject, text };
    },
};

const pushAdapter = {
    async send({ userId, title, body }) {
        // Hook: integrate Web Push / FCM when configured
        return { sent: false, channel: 'push', reason: 'Push provider not configured', userId, title, body };
    },
};

async function createNotification({ userId, type = 'system', title = '', message, link = '' }) {
    if (!userId || !message) return null;

    const user = await User.findById(userId).select('notificationSettings email');
    if (!user) return null;

    const settingKey = TYPE_TO_SETTING[type];
    if (settingKey && user.notificationSettings && user.notificationSettings[settingKey] === false) {
        return null; // Respect user preference
    }

    const doc = await Notification.create({
        user: userId,
        type,
        title,
        message,
        link,
        isRead: false,
    });

    return doc;
}

module.exports = {
    createNotification,
    emailAdapter,
    pushAdapter,
};
