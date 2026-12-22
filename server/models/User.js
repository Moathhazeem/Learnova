const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
    {
        firstName: { type: String, trim: true, default: '' },
        lastName: { type: String, trim: true, default: '' },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: { type: String, required: false }, // Optional for Social Login users
        phoneNumber: { type: String, trim: true, default: '' },
        role: {
            type: String,
            enum: ['student', 'instructor'],
            default: 'student',
        },
        avatar: { type: String, default: '' },
        bio: { type: String, trim: true, default: '' },
        title: { type: String, trim: true, default: '' },
        watchedCourses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Course' }],
        savedCourses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Course' }],
        interests: [{ type: String, trim: true }],

        // Preferences & Settings
        preferences: {
            language: { type: String, enum: ['en', 'ar'], default: 'en' },
            theme: { type: String, enum: ['light', 'dark', 'system'], default: 'light' },
            autoplayVideos: { type: Boolean, default: true },
            timezone: { type: String, default: 'UTC' },
        },
        privacySettings: {
            profileVisible: { type: Boolean, default: true },
            showEnrolledCourses: { type: Boolean, default: false },
            allowMessages: { type: Boolean, default: true },
        },
        notificationSettings: {
            emailUpdates: { type: Boolean, default: true },
            courseAnnouncements: { type: Boolean, default: true },
            assignmentReminders: { type: Boolean, default: true },
            messages: { type: Boolean, default: true },
            promotions: { type: Boolean, default: false },
        },

        // OAuth Fields
        googleId: { type: String, unique: true, sparse: true },
        facebookId: { type: String, unique: true, sparse: true },
        provider: {
            type: String,
            enum: ['local', 'google', 'facebook'],
            default: 'local',
        },

        // Password Reset
        resetPasswordToken: String,
        resetPasswordExpires: Date,
    },
    { timestamps: true }
);

// Virtual aliases for consistent field naming across specs and legacy code
userSchema.virtual('phone')
    .get(function () { return this.phoneNumber; })
    .set(function (v) { this.phoneNumber = v; });

userSchema.virtual('passwordHash')
    .get(function () { return this.password; })
    .set(function (v) { this.password = v; });

userSchema.virtual('fullName').get(function () {
    return `${this.firstName || ''} ${this.lastName || ''}`.trim();
});

userSchema.index({ role: 1 });

userSchema.set('toJSON', { virtuals: true });
userSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('User', userSchema);
