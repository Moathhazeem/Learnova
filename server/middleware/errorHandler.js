/**
 * Handles unmatched API routes with a uniform 404 JSON response.
 */
const notFoundHandler = (req, res, next) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`,
    });
};

/**
 * Centralized Express error handler.
 */
const errorHandler = (err, req, res, next) => {
    console.error('[API Error]', err.message);

    // Mongoose validation errors
    if (err.name === 'ValidationError') {
        const messages = Object.values(err.errors).map((e) => e.message);
        return res.status(400).json({
            success: false,
            message: messages.join(', '),
        });
    }

    // Invalid MongoDB ObjectId
    if (err.name === 'CastError') {
        return res.status(400).json({
            success: false,
            message: 'Invalid identifier format.',
        });
    }

    // Duplicate key error
    if (err.code === 11000) {
        return res.status(409).json({
            success: false,
            message: 'A record with this unique value already exists.',
        });
    }

    // Multer upload errors
    if (err.name === 'MulterError') {
        return res.status(400).json({
            success: false,
            message: err.message,
        });
    }

    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
        success: false,
        message: err.message || 'Internal server error.',
    });
};

module.exports = { notFoundHandler, errorHandler };
