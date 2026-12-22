const jwt = require('jsonwebtoken');
const User = require('../models/User');

const getJwtSecret = () => process.env.JWT_SECRET || 'learnova_dev_secret_change_me';

/**
 * Generates a signed JWT containing userId, email, and role.
 */
const generateToken = (user, expiresIn = '1d') => {
    return jwt.sign(
        {
            userId: user._id,
            email: user.email,
            role: user.role || 'student',
        },
        getJwtSecret(),
        { expiresIn }
    );
};

/**
 * Extracts bearer token from Authorization header.
 */
const extractToken = (req) => {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
        return authHeader.slice(7).trim();
    }
    return null;
};

/**
 * Requires a valid JWT. Attaches sanitized user object to req.user.
 */
const authenticate = async (req, res, next) => {
    try {
        const token = extractToken(req);
        if (!token) {
            return res.status(401).json({ success: false, message: 'Authentication required.' });
        }

        const decoded = jwt.verify(token, getJwtSecret());
        const user = await User.findById(decoded.userId).select('-password -resetPasswordToken -resetPasswordExpires');
        if (!user) {
            return res.status(401).json({ success: false, message: 'User account not found.' });
        }

        req.user = user;
        req.userId = user._id;
        return next();
    } catch (error) {
        return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
    }
};

/**
 * Attaches req.user when a valid JWT is provided, otherwise continues as guest.
 */
const optionalAuth = async (req, res, next) => {
    try {
        const token = extractToken(req);
        if (!token) return next();

        const decoded = jwt.verify(token, getJwtSecret());
        const user = await User.findById(decoded.userId).select('-password -resetPasswordToken -resetPasswordExpires');
        if (user) {
            req.user = user;
            req.userId = user._id;
        }
    } catch {
        // Ignore invalid token for optional auth routes
    }
    return next();
};

/**
 * Restricts route access to users with one of the specified roles.
 */
const requireRole = (...roles) => (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
        return res.status(403).json({
            success: false,
            message: 'You do not have permission to perform this action.',
        });
    }
    return next();
};

module.exports = {
    getJwtSecret,
    generateToken,
    authenticate,
    optionalAuth,
    requireRole,
};
