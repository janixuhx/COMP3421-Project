'use strict';

/**
 * The notification inbox. Read-only from the client's point of view: the only
 * write it can do is mark a notification as read.
 */
const express = require('express');
const db = require('../db');
const ApiError = require('../utils/ApiError');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function toInt(value, field) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1) throw ApiError.badRequest(`${field} must be a positive integer`);
    return n;
}

router.get('/', requireAuth, (req, res) => {
    const onlyUnread = req.query.unread === '1' || req.query.unread === 'true';
    const items = db
        .prepare(
            `SELECT * FROM notifications
              WHERE user_id = ? ${onlyUnread ? 'AND is_read = 0' : ''}
              ORDER BY created_at DESC, id DESC
              LIMIT 100`
        )
        .all(req.user.id);
    const unread = db
        .prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0')
        .get(req.user.id);
    res.json({ ok: true, data: { items, unread_count: unread.n } });
});

router.patch('/:id/read', requireAuth, (req, res) => {
    const id = toInt(req.params.id, 'id');
    const row = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
    if (!row) throw ApiError.notFound('No such notification');
    // a notification belongs to exactly one user; nobody else can mark it read
    if (row.user_id !== req.user.id) throw ApiError.forbidden('This notification is not yours');

    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
    res.json({ ok: true, data: { id, is_read: 1 } });
});

router.post('/read-all', requireAuth, (req, res) => {
    const info = db
        .prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0')
        .run(req.user.id);
    res.json({ ok: true, data: { marked: info.changes } });
});

module.exports = router;
