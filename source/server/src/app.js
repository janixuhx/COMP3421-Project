'use strict';

/**
 * The Express application, assembled in one place so tests can import it without
 * starting a listener (supertest drives it directly) and so the only difference
 * between `npm start` and the tests is the database file.
 */
const express = require('express');
const path = require('path');

const config = require('./config');
const { notFoundHandler, errorHandler } = require('./middleware/error');

const authRoutes = require('./routes/auth');
const listingRoutes = require('./routes/listings');
const wantedRoutes = require('./routes/wanted');
const orderRoutes = require('./routes/orders');
const notificationRoutes = require('./routes/notifications');
const matchRoutes = require('./routes/matches');
const metaRoutes = require('./routes/meta');

const app = express();
app.disable('x-powered-by');

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Baseline hardening. A course project does not need a full CSP, but three
// headers cost nothing and close the obvious holes.
app.use((req, res, next) => {
    res.set({
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'same-origin',
    });
    next();
});

// In development the pages may be opened from file:// or from a second static
// server on another port, which is a real browser origin the API must allow. In
// production everything is same-origin, so no CORS header is sent at all.
if (config.env !== 'production') {
    app.use((req, res, next) => {
        res.set('Access-Control-Allow-Origin', req.get('origin') || '*');
        res.set('Vary', 'Origin');
        res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
        if (req.method === 'OPTIONS') return res.sendStatus(204);
        next();
    });
}

app.get('/api/health', (req, res) => {
    res.json({
        ok: true,
        data: { db: 'ok', uptime: Math.round(process.uptime()), env: config.env },
    });
});

app.use('/api/auth', authRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/wanted', wantedRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/notifications', notificationRoutes);

// `/api/matches/run` and `/api/matches/:wantedId` share a prefix; the router
// keeps the order explicit rather than relying on wildcard matching.
app.use('/api/matches', matchRoutes);
app.use('/api/meta', metaRoutes);

// Uploaded images and the front-end pages, served from the same origin.
app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d', fallthrough: true }));
app.use(express.static(config.clientDir, { index: 'index.html', extensions: ['html'] }));

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
