'use strict';

/**
 * Metadata for the browse page's dropdowns. Reading the codes out of the data
 * means a new department appears in the filter as soon as somebody lists an item
 * from it, instead of the front-end hard-coding a list that goes stale.
 */
const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/courses', (req, res) => {
    const courses = db
        .prepare("SELECT DISTINCT course_code FROM listings WHERE status <> 'removed' ORDER BY course_code")
        .all()
        .map((r) => r.course_code);
    const departments = db
        .prepare("SELECT DISTINCT department FROM listings WHERE status <> 'removed' ORDER BY department")
        .all()
        .map((r) => r.department);

    res.json({ ok: true, data: { courses, departments } });
});

module.exports = router;
