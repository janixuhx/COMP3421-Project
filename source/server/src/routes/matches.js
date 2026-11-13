'use strict';

/**
 * Matching engine endpoints. The engine itself lives in
 * services/matching.js; these routes only expose its results, because the
 * dashboard wants to show "3 people are looking for this course" and the
 * details page wants the matched items for one request.
 */
const express = require('express');
const db = require('../db');
const ApiError = require('../utils/ApiError');
const matching = require('../services/matching');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/:wantedId', requireAuth, (req, res) => {
    const id = Number(req.params.wantedId);
    if (!Number.isInteger(id) || id < 1) throw ApiError.badRequest('wantedId must be a positive integer');

    const wanted = db.prepare('SELECT * FROM wanted_requests WHERE id = ?').get(id);
    if (!wanted) throw ApiError.notFound('No such wanted request');
    if (wanted.buyer_id !== req.user.id) throw ApiError.forbidden('This request is not yours');

    const items = matching.matchesForWanted.all(id);
    res.json({ ok: true, data: { wanted, items } });
});

router.post('/run', requireAuth, (req, res) => {
    const created = matching.runAll();
    res.json({ ok: true, data: { created } });
});

module.exports = router;
