'use strict';

/**
 * Wanted requests — the buy side of the marketplace.
 *
 * Structurally simpler than listings (no image, no condition tag), but it is
 * what makes the matching engine two-way: a buyer describes what they need once
 * and the server keeps looking for it every time somebody lists.
 */
const express = require('express');

const db = require('../db');
const ApiError = require('../utils/ApiError');
const { Validator } = require('../utils/validate');
const { requireAuth, assertOwner } = require('../middleware/auth');
const matching = require('../services/matching');

const router = express.Router();

const WANTED_SELECT = `
    SELECT w.*, u.name AS buyer_name, u.email AS buyer_email
    FROM wanted_requests w
             JOIN users u ON u.id = w.buyer_id
`;

const getById = db.prepare(`${WANTED_SELECT} WHERE w.id = ?`);
const insert = db.prepare(
    `INSERT INTO wanted_requests
        (buyer_id, type, title, course_code, department, major, max_price, description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
);

function shape(input) {
    return [input.type, input.title, input.courseCode, input.department, input.major || null,
        input.maxPrice === undefined ? null : input.maxPrice, input.description || null];
}

function parseInput(body, existing) {
    const merged = { ...(existing || {}), ...body };
    const v = new Validator(merged);

    const type = v.oneOf('type', ['textbook', 'notes']);
    const title = v.string('title', { min: 2, max: 120 });
    const courseCode = v.courseCode();
    const department = v.department();
    const major = v.string('major', { required: false, max: 60 });
    const description = v.string('description', { required: false, max: 1000 });
    const maxPrice = v.number('max_price', { required: false, min: 0, max: 10000 });

    v.check();
    return { type, title, courseCode, department, major, maxPrice, description };
}

function toInt(value, field) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1) throw ApiError.badRequest(`${field} must be a positive integer`);
    return n;
}

router.get('/', (req, res) => {
    const where = [];
    const params = [];

    const status = String(req.query.status || 'open');
    if (['open', 'matched', 'closed', 'all'].includes(status)) {
        if (status !== 'all') {
            where.push('w.status = ?');
            params.push(status);
        }
    } else {
        throw ApiError.badRequest('status must be open, matched, closed or all');
    }

    if (req.query.type) {
        if (!['textbook', 'notes'].includes(req.query.type)) {
            throw ApiError.badRequest('type must be textbook or notes');
        }
        where.push('w.type = ?');
        params.push(req.query.type);
    }
    if (req.query.course_code) {
        where.push('w.course_code = ?');
        params.push(String(req.query.course_code).trim().toUpperCase());
    }
    if (req.query.department) {
        where.push('w.department = ?');
        params.push(String(req.query.department).trim().toUpperCase());
    }
    if (req.query.q) {
        where.push('(w.title LIKE ? OR w.description LIKE ?)');
        const like = `%${String(req.query.q).trim()}%`;
        params.push(like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const items = db
        .prepare(`${WANTED_SELECT} ${whereSql} ORDER BY w.created_at DESC LIMIT 60`)
        .all(...params);

    res.json({ ok: true, data: { items } });
});

router.get('/:id', (req, res) => {
    const wanted = getById.get(toInt(req.params.id, 'id'));
    if (!wanted) throw ApiError.notFound('No such wanted request');
    res.json({ ok: true, data: { wanted } });
});

router.post('/', requireAuth, (req, res) => {
    const input = parseInput(req.body, null);
    const info = insert.run(req.user.id, ...shape(input));
    const wanted = getById.get(info.lastInsertRowid);
    const matched = matching.onWantedCreated(wanted);
    res.status(201).json({ ok: true, data: { wanted, matched } });
});

router.patch('/:id', requireAuth, (req, res) => {
    const id = toInt(req.params.id, 'id');
    const existing = getById.get(id);
    if (!existing) throw ApiError.notFound('No such wanted request');
    assertOwner(req, existing.buyer_id, 'wanted request');

    const input = parseInput(req.body, existing);
    let status = existing.status;
    if (req.body.status !== undefined) {
        if (!['open', 'closed'].includes(req.body.status)) {
            throw ApiError.badRequest('status can only be set to open or closed');
        }
        status = req.body.status;
    }

    db.prepare(
        `UPDATE wanted_requests
            SET type = ?, title = ?, course_code = ?, department = ?, major = ?,
                max_price = ?, description = ?, status = ?
          WHERE id = ?`
    ).run(...shape(input), status, id);

    const wanted = getById.get(id);
    const matched = status === 'open' ? matching.onWantedCreated(wanted) : 0;
    res.json({ ok: true, data: { wanted, matched } });
});

router.delete('/:id', requireAuth, (req, res) => {
    const id = toInt(req.params.id, 'id');
    const existing = getById.get(id);
    if (!existing) throw ApiError.notFound('No such wanted request');
    assertOwner(req, existing.buyer_id, 'wanted request');
    db.prepare('DELETE FROM wanted_requests WHERE id = ?').run(id);
    res.json({ ok: true, data: { deleted: true } });
});

module.exports = router;
