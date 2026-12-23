/**
 * Lightweight in-memory rate limiter for sensitive auth/recovery endpoints.
 * Zero extra dependencies. Keyed by IP + route path.
 */

const buckets = new Map();

const createRateLimiter = ({ windowMs = 15 * 60 * 1000, max = 10, message = 'Too many requests. Please try again later.' } = {}) => {
    return (req, res, next) => {
        const key = `${req.ip || 'unknown'}:${req.baseUrl}${req.path}`;
        const now = Date.now();
        let entry = buckets.get(key);

        if (!entry || now > entry.resetAt) {
            entry = { count: 0, resetAt: now + windowMs };
            buckets.set(key, entry);
        }

        entry.count += 1;
        if (entry.count > max) {
            const retryAfterSec = Math.ceil((entry.resetAt - now) / 1000);
            res.set('Retry-After', String(retryAfterSec));
            return res.status(429).json({
                success: false,
                message,
            });
        }

        return next();
    };
};

module.exports = { createRateLimiter };
