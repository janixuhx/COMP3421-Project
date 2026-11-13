'use strict';

/**
 * Token handling and route protection.
 *
 * The token carries only the user id and a couple of display fields. Every
 * protected request re-reads the user from the database, so revoking an account
 * takes effect immediately instead of at the end of the token's seven-day life.
 */
const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');
const ApiError = require('../utils/ApiError');

const findUserById = db.prepare(
    'SELECT id, student_id, name, email, role, created_at FROM users WHERE id = ?'
);

function signToken(user) {
    return jwt.sign(
        { sub: user.id, student_id: user.student_id, role: user.role },
        config.jwtSecret,
        { expiresIn: config.jwtExpiresIn }
    );
}

function readToken(req) {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');
    if (!token || scheme.toLowerCase() !== 'bearer') return null;
    return token;
}

/** Resolves the bearer token to a live user row, or throws 401. */
function authenticate(req) {
    const token = readToken(req);
    if (!token) throw ApiError.unauthenticated('Missing bearer token');

    let payload;
    try {
        payload = jwt.verify(token, config.jwtSecret);
    } catch (err) {
        // expired and tampered tokens are intentionally indistinguishable to the
        // client; both mean "get a new token".
        throw ApiError.unauthenticated('Token is invalid or has expired');
    }

    const user = findUserById.get(payload.sub);
    if (!user) throw ApiError.unauthenticated('Account no longer exists');

    req.user = user;
    return user;
}

/** Hard gate for routes that must have a user. */
function requireAuth(req, res, next) {
    try {
        authenticate(req);
        next();
    } catch (err) {
        next(err);
    }
}

/** Soft gate: attaches req.user when a valid token is present, never throws. */
function optionalAuth(req, res, next) {
    try {
        authenticate(req);
    } catch (err) {
        req.user = null;
    }
    next();
}

/** Throws 403 unless the authenticated user is the record's owner. */
function assertOwner(req, ownerId, what = 'record') {
    if (!req.user) throw ApiError.unauthenticated();
    if (Number(req.user.id) !== Number(ownerId)) {
        throw ApiError.forbidden(`You do not own this ${what}`);
    }
}

module.exports = { signToken, requireAuth, optionalAuth, assertOwner };
