/**
 * Payment provider adapter.
 * Defaults to a safe demonstration mode so no real financial charges occur.
 * Swap/extend processPayment() when integrating Stripe or another live provider.
 */

const crypto = require('crypto');

exports.processPayment = async ({ amount, currency = 'USD', method = 'demo', userId }) => {
    // Future Stripe / PayPal provider integration hook:
    // if (process.env.STRIPE_SECRET_KEY && method === 'card') { ... }

    const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
    return {
        success: true,
        mode: 'demo',
        provider: 'learnova_demo',
        method,
        amount,
        currency,
        userId: String(userId),
        transactionRef: `DEMO-${Date.now()}-${suffix}`,
        message: 'Demonstration payment approved (no real charge made).',
    };
};
