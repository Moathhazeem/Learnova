const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const upload = require('../middleware/upload');

const recoveryLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many password recovery attempts. Please try again in 15 minutes.',
});

// Public Auth Routes
router.post('/signup', authController.signup);
router.post('/login', authController.login);
router.post('/google', authController.googleAuth);
router.post('/facebook', authController.facebookAuth);
router.post('/forgot-password', recoveryLimiter, authController.forgotPassword);
router.post('/verify-code', recoveryLimiter, authController.verifyCode);
router.post('/reset-password', recoveryLimiter, authController.resetPassword);

// Protected User Profile Routes
router.get('/me', authenticate, authController.getMe);
router.put('/profile', authenticate, upload.single('avatar'), authController.updateProfile);
router.put('/change-password', authenticate, authController.changePassword);
router.get('/export-data', authenticate, authController.exportUserData);
router.delete('/account', authenticate, authController.deleteAccount);

module.exports = router;
