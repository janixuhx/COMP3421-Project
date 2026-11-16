'use strict';

/**
 * Authentication routes.
 *
 * Two rules drive most of this file:
 *  1. Never trust the client. The student id, the email and the password are all
 *     re-checked here even though the front-end already validates the form.
 *  2. Never leak who has an account. Register returns a conflict only for
 *     duplicates (unavoidable, the user has to know), but login always answers
 *     with the same "invalid credentials" message whether the id is unknown or
 *     the password is wrong.
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');

const db = require('../db');
const config = require('../config');
const ApiError = require('../utils/ApiError');
const { Validator } = require('../utils/validate');
const { signToken, requireAuth } = require('../middleware/auth');

const router = express.Router();

// A person cannot type 20 logins in a minute; a script can. 10 attempts per
// window per IP keeps brute-forcing student ids impractical.
const authLimiter = config.env === 'test'
    // the test suite logs in once per case; limiting it there would only produce
    // 429s and hide the behaviour actually under test
    ? (req, res, next) => next()
    : rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 10,
        standardHeaders: true,
        legacyHeaders: false,
        message: { ok: false, error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } },
    });

const BCRYPT_COST = 10;

const findByStudentId = db.prepare('SELECT * FROM users WHERE student_id = ? COLLATE NOCASE');
const findByEmail = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)');
const insertUser = db.prepare(
    'INSERT INTO users (student_id, name, email, password_hash) VALUES (?, ?, ?, ?)'
);

function publicUser(row) {
    return {
        id: row.id,
        student_id: row.student_id,
        name: row.name,
        email: row.email,
        role: row.role,
        created_at: row.created_at,
    };
}

router.post('/register', authLimiter, (req, res) => {
    const v = new Validator(req.body);
    const studentId = v.studentId();
    const name = v.string('name', { min: 2, max: 40 });
    const email = v.email();
    const password = req.body.password;
    if (typeof password !== 'string' || password.length < 8 || password.length > 64) {
        v.fail('password', 'must be 8-64 characters');
    }
    v.check();

    if (findByStudentId.get(studentId)) {
        throw ApiError.conflict('DUPLICATE_ACCOUNT', 'That student ID is already registered');
    }
    if (findByEmail.get(email)) {
        throw ApiError.conflict('DUPLICATE_ACCOUNT', 'That email is already registered');
    }

    const hash = bcrypt.hashSync(password, BCRYPT_COST);
    const info = insertUser.run(studentId, name, email, hash);
    const row = findByStudentId.get(studentId);

    res.status(201).json({ ok: true, data: { token: signToken(row), user: publicUser(row) }, id: info.lastInsertRowid });
});

router.post('/login', authLimiter, (req, res) => {
    const v = new Validator(req.body);
    // The login page ships with an email field, the register page uses the
    // student id. Both are accepted here so the two forms never disagree:
    // 8 digits is treated as a student id, anything else as an email.
    let account = v.string('student_id', { required: false }) || v.string('email', { required: false });
    if (account) account = account.trim();
    const password = req.body.password;
    if (typeof password !== 'string' || password.length === 0) {
        v.fail('password', 'is required');
    }
    if (!account) {
        v.fail('student_id', 'student ID or email is required');
    }
    v.check();

    const isStudentId = /^\d{8}[A-Za-z]?$/.test(account);

    const row = isStudentId
        ? findByStudentId.get(account)
        : findByEmail.get(account.toLowerCase());
    // Compare against a dummy hash when the account is unknown, so an attacker
    // cannot tell "no such account" from "wrong password" by response time either.
    const hash = row ? row.password_hash : '$2b$10$fs4FYj0VyVsWlnxavqjm9uA86UGzSC8byuBntXDCDZ02C/61rMkOe';
    const matches = bcrypt.compareSync(password, hash);

    if (!row || !matches) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'NetID or password is incorrect');
    }

    res.json({ ok: true, data: { token: signToken(row), user: publicUser(row) } });
});

router.get('/me', requireAuth, (req, res) => {
    res.json({ ok: true, data: { user: publicUser(req.user) } });
});

module.exports = router;
