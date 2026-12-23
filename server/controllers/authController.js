const bcrypt = require('bcryptjs');
const axios = require('axios');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { generateToken } = require('../middleware/auth');

const hashOtp = (code) => crypto.createHash('sha256').update(String(code).trim()).digest('hex');
const otpAttempts = new Map(); // email -> { count, lockedUntil }
const MAX_OTP_ATTEMPTS = 5;
const OTP_LOCK_MS = 15 * 60 * 1000;
const OTP_EXPIRY_MS = 10 * 60 * 1000;

if (!process.env.GOOGLE_CLIENT_ID) {
    console.warn('GOOGLE_CLIENT_ID is not defined! Google OAuth will not work properly.');
}
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Uniform user response containing both `id` and `_id` for backwards compatibility
const formatUserResponse = (user) => ({
    id: user._id,
    _id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phoneNumber: user.phoneNumber || '',
    role: user.role || 'student',
    avatar: user.avatar || '',
    bio: user.bio || '',
    title: user.title || '',
    provider: user.provider || 'local',
    savedCourses: user.savedCourses || [],
    interests: user.interests || [],
    preferences: user.preferences || {},
    privacySettings: user.privacySettings || {},
    notificationSettings: user.notificationSettings || {},
});

exports.signup = async (req, res, next) => {
    try {
        const { firstName, lastName, email, password, confirmPassword, phoneNumber, role } = req.body;

        if (!firstName || !lastName || !email || !password || !confirmPassword || !phoneNumber) {
            return res.status(400).json({ success: false, message: 'All fields are required.' });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({ success: false, message: 'Passwords do not match.' });
        }

        if (password.length < 8) {
            return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(400).json({ success: false, message: 'Email already registered.' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const assignedRole = role === 'instructor' ? 'instructor' : 'student';

        const newUser = new User({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            phoneNumber: phoneNumber.trim(),
            role: assignedRole,
            provider: 'local',
        });

        await newUser.save();
        const token = generateToken(newUser, '1d');

        return res.status(201).json({
            success: true,
            message: 'User registered successfully.',
            token,
            user: formatUserResponse(newUser),
        });
    } catch (error) {
        return next(error);
    }
};

exports.login = async (req, res, next) => {
    try {
        const { email, password, rememberMe } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required.' });
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            return res.status(400).json({ success: false, message: 'Email or password is incorrect.' });
        }

        if (!user.password) {
            return res.status(400).json({
                success: false,
                message: 'This account was created via Google or Facebook. Please use that login option.',
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: 'Email or password is incorrect.' });
        }

        const expiresIn = rememberMe ? '30d' : '1d';
        const token = generateToken(user, expiresIn);

        return res.status(200).json({
            success: true,
            message: 'Logged in successfully.',
            token,
            user: formatUserResponse(user),
        });
    } catch (error) {
        return next(error);
    }
};

exports.getMe = async (req, res) => {
    return res.status(200).json({
        success: true,
        user: formatUserResponse(req.user),
    });
};

exports.updateProfile = async (req, res, next) => {
    try {
        const {
            firstName,
            lastName,
            phoneNumber,
            bio,
            title,
            interests,
            preferences,
            privacySettings,
            notificationSettings,
        } = req.body;
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        if (firstName !== undefined) user.firstName = firstName.trim();
        if (lastName !== undefined) user.lastName = lastName.trim();
        if (phoneNumber !== undefined) user.phoneNumber = phoneNumber.trim();
        if (bio !== undefined) user.bio = bio.trim();
        if (title !== undefined) user.title = title.trim();

        const parseMaybeJson = (val) => {
            if (typeof val === 'string') {
                try { return JSON.parse(val); } catch { return val; }
            }
            return val;
        };

        if (interests !== undefined) {
            const parsed = parseMaybeJson(interests);
            if (Array.isArray(parsed)) user.interests = parsed;
        }
        if (preferences !== undefined) {
            const parsed = parseMaybeJson(preferences);
            if (parsed && typeof parsed === 'object') {
                user.preferences = { ...(user.preferences?.toObject?.() || user.preferences || {}), ...parsed };
            }
        }
        if (privacySettings !== undefined) {
            const parsed = parseMaybeJson(privacySettings);
            if (parsed && typeof parsed === 'object') {
                user.privacySettings = { ...(user.privacySettings?.toObject?.() || user.privacySettings || {}), ...parsed };
            }
        }
        if (notificationSettings !== undefined) {
            const parsed = parseMaybeJson(notificationSettings);
            if (parsed && typeof parsed === 'object') {
                user.notificationSettings = { ...(user.notificationSettings?.toObject?.() || user.notificationSettings || {}), ...parsed };
            }
        }
        if (req.file) {
            user.avatar = `/uploads/${req.file.filename}`;
        }

        await user.save();
        return res.status(200).json({
            success: true,
            message: 'Profile updated successfully.',
            user: formatUserResponse(user),
        });
    } catch (error) {
        return next(error);
    }
};

exports.changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword, confirmPassword } = req.body;
        if (!currentPassword || !newPassword || !confirmPassword) {
            return res.status(400).json({ success: false, message: 'All password fields are required.' });
        }
        if (newPassword !== confirmPassword) {
            return res.status(400).json({ success: false, message: 'New passwords do not match.' });
        }
        if (newPassword.length < 8) {
            return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
        }

        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }
        if (!user.password) {
            return res.status(400).json({
                success: false,
                message: 'This account uses social sign-in. Password cannot be changed here.',
            });
        }
        const matches = await bcrypt.compare(currentPassword, user.password);
        if (!matches) {
            return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);
        await user.save();

        return res.status(200).json({ success: true, message: 'Password updated successfully.' });
    } catch (error) {
        return next(error);
    }
};

exports.exportUserData = async (req, res, next) => {
    try {
        const Enrollment = require('../models/Enrollment');
        const Order = require('../models/Order');

        const user = await User.findById(req.userId).select('-password -resetPasswordToken -resetPasswordExpires');
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }
        const [enrollments, orders] = await Promise.all([
            Enrollment.find({ user: req.userId }).populate('course', 'title category'),
            Order.find({ user: req.userId }),
        ]);

        return res.status(200).json({
            success: true,
            exportedAt: new Date().toISOString(),
            data: {
                profile: formatUserResponse(user),
                enrollments,
                orders,
            },
        });
    } catch (error) {
        return next(error);
    }
};

exports.deleteAccount = async (req, res, next) => {
    try {
        if (req.body?.confirmation !== 'DELETE') {
            return res.status(400).json({
                success: false,
                message: 'Please type DELETE to confirm account deletion.',
            });
        }
        const deleted = await User.findByIdAndDelete(req.userId);
        if (!deleted) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }
        return res.status(200).json({ success: true, message: 'Account deleted permanently.' });
    } catch (error) {
        return next(error);
    }
};

exports.googleAuth = async (req, res) => {
    const { credential, googleId, email, firstName, lastName } = req.body;

    if (!credential && !email) {
        return res.status(400).json({ success: false, message: 'No credential or email provided.' });
    }

    try {
        let userEmail = email;
        let gId = googleId;
        let fName = firstName;
        let lName = lastName;

        if (credential) {
            try {
                const googleUserRes = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
                    headers: { Authorization: `Bearer ${credential}` },
                });
                const payload = googleUserRes.data;
                if (payload) {
                    gId = payload.sub || gId;
                    userEmail = payload.email || userEmail;
                    fName = payload.given_name || fName;
                    lName = payload.family_name || lName;
                }
            } catch (accessTokenErr) {
                if (process.env.GOOGLE_CLIENT_ID) {
                    try {
                        const ticket = await googleClient.verifyIdToken({
                            idToken: credential,
                            audience: process.env.GOOGLE_CLIENT_ID,
                        });
                        const payload = ticket.getPayload();
                        if (payload) {
                            gId = payload.sub || gId;
                            userEmail = payload.email || userEmail;
                            fName = payload.given_name || fName;
                            lName = payload.family_name || lName;
                        }
                    } catch {
                        console.warn('Google Token verification failed:', accessTokenErr.message);
                    }
                }
            }
        }

        if (!userEmail) {
            return res.status(400).json({ success: false, message: 'User email is required.' });
        }

        userEmail = userEmail.toLowerCase().trim();
        let user = await User.findOne({ email: userEmail });

        if (!user) {
            user = new User({
                firstName: fName || 'Google',
                lastName: lName || 'User',
                email: userEmail,
                googleId: gId,
                provider: 'google',
                role: 'student',
            });
            await user.save();
        } else if (!user.googleId && gId) {
            user.googleId = gId;
            user.provider = user.provider || 'google';
            await user.save();
        }

        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: 'Google authentication successful',
            token,
            user: formatUserResponse(user),
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Google Authentication Failed',
            error: error.message,
        });
    }
};

exports.facebookAuth = async (req, res) => {
    const { accessToken } = req.body;

    if (!accessToken) {
        return res.status(400).json({ success: false, message: 'Access Token is required.' });
    }

    try {
        const fbUrl = `https://graph.facebook.com/v18.0/me?fields=id,first_name,last_name,email,picture&access_token=${encodeURIComponent(accessToken)}`;
        const fbResponse = await fetch(fbUrl);

        if (!fbResponse.ok) {
            const errorData = await fbResponse.json().catch(() => ({}));
            throw new Error(errorData.error?.message || 'Failed to fetch Facebook user info');
        }

        const fbData = await fbResponse.json();
        const { id: facebookId, email, first_name: firstName, last_name: lastName } = fbData;

        const userEmail = email ? email.toLowerCase().trim() : `${facebookId}@facebook.com`;
        let user = await User.findOne({ email: userEmail });

        if (!user) {
            user = new User({
                firstName: firstName || 'Facebook',
                lastName: lastName || 'User',
                email: userEmail,
                facebookId,
                provider: 'facebook',
                role: 'student',
            });
            await user.save();
        }

        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: 'Facebook authentication successful',
            token,
            user: formatUserResponse(user),
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: 'Facebook Authentication Failed',
            error: error.message,
        });
    }
};

exports.forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ success: false, message: 'Email is required.' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const user = await User.findOne({ email: normalizedEmail });

        // Always return a generic success response to avoid email enumeration
        const genericMessage = 'If that email is registered, a 6-digit verification code has been sent.';
        if (!user) {
            return res.status(200).json({ success: true, message: genericMessage });
        }

        const isDev = process.env.NODE_ENV !== 'production';
        const resetCode =
            isDev && process.env.RESET_TEST_CODE && /^\d{6}$/.test(process.env.RESET_TEST_CODE)
                ? process.env.RESET_TEST_CODE
                : String(crypto.randomInt(100000, 1000000));

        user.resetPasswordToken = hashOtp(resetCode);
        user.resetPasswordExpires = Date.now() + OTP_EXPIRY_MS;
        await user.save();
        otpAttempts.delete(normalizedEmail);

        if (process.env.N8N_RESET_WEBHOOK_URL) {
            try {
                await axios.post(process.env.N8N_RESET_WEBHOOK_URL, {
                    email: user.email,
                    resetCode,
                });
            } catch (webhookError) {
                console.error('Failed to send reset email webhook:', webhookError.message);
            }
        } else if (isDev) {
            console.log(`[DEV Password Reset] Code for ${user.email}: ${resetCode} (expires in 10 min)`);
        }

        return res.status(200).json({
            success: true,
            message: genericMessage,
        });
    } catch (error) {
        return next(error);
    }
};

exports.verifyCode = async (req, res, next) => {
    try {
        const { email, code } = req.body;
        if (!email || !code) {
            return res.status(400).json({
                success: false,
                message: 'Please enter your email and verification code.',
            });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const attempt = otpAttempts.get(normalizedEmail);
        if (attempt && attempt.lockedUntil > Date.now()) {
            return res.status(429).json({
                success: false,
                message: 'Too many invalid attempts. Please request a new code later.',
            });
        }

        const hashed = hashOtp(code);
        const user = await User.findOne({
            email: normalizedEmail,
            resetPasswordToken: hashed,
            resetPasswordExpires: { $gt: Date.now() },
        });

        if (!user) {
            const nextCount = (attempt?.count || 0) + 1;
            otpAttempts.set(normalizedEmail, {
                count: nextCount,
                lockedUntil: nextCount >= MAX_OTP_ATTEMPTS ? Date.now() + OTP_LOCK_MS : 0,
            });
            return res.status(400).json({
                success: false,
                message: 'The verification code is incorrect or has expired.',
            });
        }

        otpAttempts.delete(normalizedEmail);
        return res.status(200).json({
            success: true,
            message: 'Code successfully verified.',
        });
    } catch (error) {
        return next(error);
    }
};

exports.resetPassword = async (req, res, next) => {
    try {
        const { email, code, newPassword, confirmPassword } = req.body;

        if (!email || !newPassword || !confirmPassword) {
            return res.status(400).json({ success: false, message: 'All fields are required.' });
        }

        if (!code) {
            return res.status(400).json({
                success: false,
                message: 'A valid verification code is required to reset your password.',
            });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({ success: false, message: 'The passwords do not match.' });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const hashed = hashOtp(code);
        const user = await User.findOne({
            email: normalizedEmail,
            resetPasswordToken: hashed,
            resetPasswordExpires: { $gt: Date.now() },
        });
        if (!user) {
            return res.status(400).json({
                success: false,
                message: 'The verification code is incorrect, expired, or has already been used.',
            });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);
        // Single-use invalidation
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();
        otpAttempts.delete(normalizedEmail);

        return res.status(200).json({
            success: true,
            message: 'Password updated successfully.',
        });
    } catch (error) {
        return next(error);
    }
};
