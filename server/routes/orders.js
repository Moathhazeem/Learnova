const express = require('express');
const router = express.Router();
const Cart = require('../models/Cart');
const Course = require('../models/Course');
const Order = require('../models/Order');
const Enrollment = require('../models/Enrollment');
const Notification = require('../models/Notification');
const { authenticate } = require('../middleware/auth');
const { processPayment } = require('../services/paymentAdapter');

const TAX_RATE = 0.08;

const COUPONS = {
    LEARN10: { type: 'percent', value: 10, label: '10% off' },
    LEARNOVA20: { type: 'percent', value: 20, label: '20% off' },
    WELCOME5: { type: 'fixed', value: 5, label: '$5 off' },
};

const computeDiscount = (subtotal, couponCode) => {
    const normalized = (couponCode || '').trim().toUpperCase();
    const rule = COUPONS[normalized];
    if (!rule || subtotal <= 0) return { code: '', discount: 0, label: '' };
    const raw = rule.type === 'percent' ? (subtotal * rule.value) / 100 : rule.value;
    const discount = Math.round(Math.min(subtotal, raw) * 100) / 100;
    return { code: normalized, discount, label: rule.label };
};

// POST /api/orders/coupon/validate — Validate coupon against a subtotal
router.post('/coupon/validate', authenticate, async (req, res) => {
    const code = (req.body?.code || '').trim().toUpperCase();
    const subtotal = Math.max(0, Number(req.body?.subtotal) || 0);
    if (!code || !COUPONS[code]) {
        return res.status(400).json({
            success: false,
            message: 'Invalid coupon code. Try LEARN10, LEARNOVA20, or WELCOME5.',
        });
    }
    const result = computeDiscount(subtotal, code);
    return res.status(200).json({
        success: true,
        message: `Coupon ${result.code} applied (${result.label}).`,
        data: result,
    });
});

// GET /api/orders/my — Authenticated user's purchase history
router.get('/my', authenticate, async (req, res, next) => {
    try {
        const orders = await Order.find({ user: req.userId })
            .populate('items.course', 'title image')
            .sort({ createdAt: -1 });
        return res.status(200).json({ success: true, data: orders });
    } catch (error) {
        return next(error);
    }
});

// POST /api/orders/checkout — Demo checkout creating Order + preventing duplicate Enrollments
router.post('/checkout', authenticate, async (req, res, next) => {
    try {
        const { paymentMethod = 'demo', couponCode = '' } = req.body;
        const allowedMethods = ['card', 'paypal', 'apple_pay', 'demo'];
        const method = allowedMethods.includes(paymentMethod) ? paymentMethod : 'demo';

        const cart = await Cart.findOne({ user: req.userId }).populate('items.course');
        const courses = (cart?.items || []).map((i) => i.course).filter(Boolean);

        if (!courses.length) {
            return res.status(400).json({
                success: false,
                message: 'Your cart is empty. Add at least one course before checking out.',
            });
        }

        const subtotal = Math.round(courses.reduce((s, c) => s + (Number(c.price) || 0), 0) * 100) / 100;
        const { code: appliedCode, discount } = computeDiscount(subtotal, couponCode);
        const taxable = Math.max(0, subtotal - discount);
        const tax = Math.round(taxable * TAX_RATE * 100) / 100;
        const total = Math.round((taxable + tax) * 100) / 100;

        // Run through payment adapter (never passes or stores card numbers / CVV)
        const paymentResult = await processPayment({
            amount: total,
            currency: 'USD',
            method,
            userId: req.userId,
        });

        if (!paymentResult.success) {
            return res.status(402).json({
                success: false,
                message: 'Payment could not be completed.',
            });
        }

        const order = await Order.create({
            user: req.userId,
            items: courses.map((c) => ({
                course: c._id,
                title: c.title,
                price: Number(c.price) || 0,
            })),
            subtotal,
            discount,
            total,
            currency: 'USD',
            paymentMethod: method,
            status: 'paid',
            transactionRef: paymentResult.transactionRef,
        });

        // Enroll user in purchased courses (preventing duplicate enrollments)
        let newlyEnrolled = 0;
        for (const course of courses) {
            const existing = await Enrollment.findOne({ user: req.userId, course: course._id });
            if (!existing) {
                await Enrollment.create({
                    user: req.userId,
                    course: course._id,
                    progressPercentage: 0,
                    timeLeft: 'In progress',
                    isCompleted: false,
                });
                await Course.findByIdAndUpdate(course._id, { $inc: { studentsCount: 1 } }).catch(() => {});
                newlyEnrolled += 1;
            }
        }

        // Clear cart
        cart.items = [];
        await cart.save();

        // Notify user
        await Notification.create({
            user: req.userId,
            type: 'order',
            title: 'Demo Order Completed',
            message: `Order ${order.transactionRef} completed (${courses.length} course${courses.length > 1 ? 's' : ''}).`,
            link: '/my-learning',
            isRead: false,
        }).catch(() => {});

        return res.status(201).json({
            success: true,
            mode: paymentResult.mode,
            message: paymentResult.message,
            data: {
                order,
                tax,
                appliedCoupon: appliedCode,
                newlyEnrolled,
            },
        });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
