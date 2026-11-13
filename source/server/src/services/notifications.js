'use strict';

/**
 * In-app notifications. A tiny module on purpose: every other feature writes
 * through `create`, and only the notifications route reads them. Keeping the
 * insert in one place means the title/body/link shape stays consistent.
 */
const db = require('../db');

const insert = db.prepare(
    'INSERT INTO notifications (user_id, kind, title, body, link) VALUES (?, ?, ?, ?, ?)'
);

function create(userId, kind, title, { body = null, link = null } = {}) {
    insert.run(userId, kind, title, body, link);
}

module.exports = { create };
