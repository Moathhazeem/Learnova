const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const courseRoutes = require('./routes/courses');
const publicRoutes = require('./routes/public');
const assignmentRoutes = require('./routes/assignments');
const instructorRoutes = require('./routes/instructor');
const messageRoutes = require('./routes/messages');
const orderRoutes = require('./routes/orders');
const notificationRoutes = require('./routes/notifications');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static file serving for uploaded media
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Static file serving for built React/Vite frontend (root dist/)
const distPath = path.join(__dirname, '..', 'dist');
const indexHtmlPath = path.join(distPath, 'index.html');
const hasFrontendBuild = fs.existsSync(indexHtmlPath);

if (hasFrontendBuild) {
    app.use(express.static(distPath));
} else {
    // Fallback root route when running backend standalone without a built dist/
    app.get('/', (req, res) => {
        res.json({
            success: true,
            status: 'Learnova API is running',
            health: '/api/health',
            timestamp: new Date().toISOString(),
        });
    });
}

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'Server is running', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/instructor', instructorRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/notifications', notificationRoutes);

// SPA fallback: serve dist/index.html for non-API GET requests (Express 5 safe)
if (hasFrontendBuild) {
    app.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        if (req.path === '/api' || req.path.startsWith('/api/')) return next();
        if (req.path.startsWith('/uploads/')) return next();
        return res.sendFile(indexHtmlPath);
    });
}

// 404 & centralized error handler
app.use(notFoundHandler);
app.use(errorHandler);

// MongoDB Connection
if (process.env.MONGO_URI) {
    mongoose
        .connect(process.env.MONGO_URI)
        .then(() => console.log('MongoDB Connected Successfully'))
        .catch((err) => console.error('MongoDB Connection Error:', err));
} else {
    console.warn('MONGO_URI is not set. Database operations will fail until configured.');
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend server running on port ${PORT}`));
