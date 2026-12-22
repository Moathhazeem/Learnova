const bcrypt = require('bcryptjs');
const axios = require('axios');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { generateToken } = require('../middleware/auth');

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
        const { firstName, lastName, phoneNumber, bio, title } = req.body;
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        if (firstName !== undefined) user.firstName = firstName.trim();
        if (lastName !== undefined) user.lastName = lastName.trim();
        if (phoneNumber !== undefined) user.phoneNumber = phoneNumber.trim();
        if (bio !== undefined) user.bio = bio.trim();
        if (title !== undefined) user.title = title.trim();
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

        const user = await User.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            return res.status(404).json({ success: false, message: 'Email is not registered.' });
        }

        const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
        user.resetPasswordToken = resetCode;
        user.resetPasswordExpires = Date.now() + 2 * 60 * 1000;
        await user.save();

        try {
            await axios.post('http://localhost:5678/webhook/forgot-password', {
                email: user.email,
                resetCode,
            });
        } catch (webhookError) {
            console.error('Failed to send reset email webhook:', webhookError.message);
        }

        return res.status(200).json({
            success: true,
            message: 'A 6-digit verification code has been sent to your email.',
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

        const user = await User.findOne({
            email: email.toLowerCase().trim(),
            resetPasswordToken: code,
            resetPasswordExpires: { $gt: Date.now() },
        });

        if (!user) {
            return res.status(400).json({
                success: false,
                message: 'The verification code is incorrect or has expired.',
            });
        }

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

        const user = await User.findOne({
            email: email.toLowerCase().trim(),
            resetPasswordToken: code.toString().trim(),
            resetPasswordExpires: { $gt: Date.now() },
        });
        if (!user) {
            return res.status(400).json({
                success: false,
                message: 'The verification code is incorrect or has expired.',
            });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();

        return res.status(200).json({
            success: true,
            message: 'Password updated successfully.',
        });
    } catch (error) {
        return next(error);
    }
};
