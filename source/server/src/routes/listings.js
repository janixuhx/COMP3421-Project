'use strict';

/**
 * Listings: the sell side of the marketplace, and the biggest module in the API.
 *
 * Read routes are public (anyone can browse before signing in). Write routes
 * need a token, and edit/delete additionally check ownership — the seller id
 * always comes from the verified token, never from the request body, so a user
 * cannot post "as" somebody else by editing the payload.
 */
const express = require('express');

const db = require('../db');
const ApiError = require('../utils/ApiError');
const { Validator } = require('../utils/validate');
const { requireAuth, assertOwner } = require('../middleware/auth');
const { upload, saveImage, removeImage } = require('../middleware/upload');
const matching = require('../services/matching');

const router = express.Router();

const LISTING_SELECT = `
    SELECT l.*, u.name AS seller_name, u.email AS seller_email, u.department AS seller_department
    FROM listings l
             JOIN users u ON u.id = l.seller_id
`;

const getById = db.prepare(`${LISTING_SELECT} WHERE l.id = ?`);

const insert = db.prepare(
    `INSERT INTO listings
        (seller_id, type, title, course_code, department, major, condition, format, language,
         price, description, image_path)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
);

const update = db.prepare(
    `UPDATE listings
        SET title = ?, course_code = ?, department = ?, major = ?, condition = ?, format = ?, language = ?,
            price = ?, description = ?, image_path = ?, status = ?, updated_at = datetime('now')
      WHERE id = ?`
);

const touch = db.prepare("UPDATE listings SET status = ?, updated_at = datetime('now') WHERE id = ?");
const mine = db.prepare(`${LISTING_SELECT} WHERE l.seller_id = ? ORDER BY l.created_at DESC`);

/**
 * Validates a create (existing = null) or a patch (existing = the current row).
 * Merging first means a PATCH only has to send the fields it changes, while the
 * cross-field rules (a textbook has a condition and no format) still apply to
 * the row as a whole rather than to the fragment that arrived.
 */
function parseListingInput(body, existing) {
    const merged = { ...(existing || {}), ...body };
    const v = new Validator(merged);

    const type = v.oneOf('type', ['textbook', 'notes']);
    const title = v.string('title', { min: 2, max: 120 });
    const courseCode = v.courseCode();
    const department = v.department();
    const major = v.string('major', { required: false, max: 60 });
    const price = v.number('price', { min: 0, max: 10000 });
    const description = v.string('description', { required: false, max: 1000 });

    let condition = null;
    let format = null;
    let language = null; // 👇 新增

    if (type === 'textbook') {
        condition = v.oneOf('condition', ['brand_new', 'like_new', 'used']);
        if (merged.format !== undefined && merged.format !== null && merged.format !== '') {
            v.fail('format', 'must be empty when type is textbook');
        }
        // 教材不允许传 language
        if (merged.language !== undefined && merged.language !== null && merged.language !== '') {
            v.fail('language', 'must be empty when type is textbook');
        }
    } else if (type === 'notes') {
        format = v.oneOf('format', ['handwritten', 'printed', 'digital']);
        if (merged.condition !== undefined && merged.condition !== null && merged.condition !== '') {
            v.fail('condition', 'must be empty when type is notes');
        }
        // 👇 笔记允许传 language，如果传了则进行校验
        if (merged.language !== undefined && merged.language !== null && merged.language !== '') {
            language = v.oneOf('language', ['en', 'zh', 'bilingual']);
        }
    }

    v.check();
    return {
        type, title, courseCode, department, major: major || null,
        condition, format, language, // 👇 返回 language
        price, description: description || null
    };
}

function toInt(value, field) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1) {
        throw ApiError.badRequest(`${field} must be a positive integer`);
    }
    return n;
}

// ---------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------

router.get('/', (req, res) => {
    const where = [];
    const params = [];

    const status = String(req.query.status || 'available');
    if (status === 'available' || status === 'sold' || status === 'reserved') {
        where.push('l.status = ?');
        params.push(status);
    } else if (status !== 'all') {
        throw ApiError.badRequest('status must be available, reserved, sold or all');
    } else {
        where.push("l.status <> 'removed'");
    }

    if (req.query.type) {
        if (!['textbook', 'notes'].includes(req.query.type)) {
            throw ApiError.badRequest('type must be textbook or notes');
        }
        where.push('l.type = ?');
        params.push(req.query.type);
    }

    // course codes are stored upper-case, so the query is folded the same way:
    // typing "comp3421" in the search box behaves like "COMP3421".
    if (req.query.course_code) {
        where.push('l.course_code = ?');
        params.push(String(req.query.course_code).trim().toUpperCase());
    }
    if (req.query.department) {
        where.push('l.department = ?');
        params.push(String(req.query.department).trim().toUpperCase());
    }
    if (req.query.major) {
        where.push('l.major LIKE ?');
        params.push(`%${String(req.query.major).trim()}%`);
    }
    // The browse sidebar uses multi-select checkboxes, so a filter may arrive as
    // "used,like_new". Several values mean OR: show items in any of those tags.
    if (req.query.condition) {
        const values = String(req.query.condition).split(',').map((s) => s.trim()).filter(Boolean);
        if (values.length) {
            where.push(`l.condition IN (${values.map(() => '?').join(', ')})`);
            params.push(...values);
        }
    }
    if (req.query.format) {
        const values = String(req.query.format).split(',').map((s) => s.trim()).filter(Boolean);
        if (values.length) {
            where.push(`l.format IN (${values.map(() => '?').join(', ')})`);
            params.push(...values);
        }
    }
    // 👇 新增：处理 language 多选过滤
    if (req.query.language) {
        const values = String(req.query.language).split(',').map((s) => s.trim()).filter(Boolean);
        if (values.length) {
            where.push(`l.language IN (${values.map(() => '?').join(', ')})`);
            params.push(...values);
        }
    }

    const minPrice = req.query.min_price !== undefined ? Number(req.query.min_price) : NaN;
    if (Number.isFinite(minPrice)) {
        where.push('l.price >= ?');
        params.push(minPrice);
    }
    const maxPrice = req.query.max_price !== undefined ? Number(req.query.max_price) : NaN;
    if (Number.isFinite(maxPrice)) {
        where.push('l.price <= ?');
        params.push(maxPrice);
    }

    if (req.query.q) {
        // 👇 新增：把 language 也放进模糊搜索里
        where.push(`(
            l.title LIKE ? OR 
            l.description LIKE ? OR 
            l.course_code LIKE ? OR 
            l.department LIKE ? OR
            l.condition LIKE ? OR 
            l.format LIKE ? OR
            l.language LIKE ? OR
            l.type LIKE ? OR 
            l.major LIKE ?
        )`);
        const like = `%${String(req.query.q).trim()}%`;
        params.push(...Array(9).fill(like)); // 原先是 8 个，现在变成了 9 个
    }

    const sort = {
        newest: 'l.created_at DESC',
        price_asc: 'l.price ASC',
        price_desc: 'l.price DESC',
    }[req.query.sort || 'newest'];
    if (!sort) throw ApiError.badRequest('sort must be newest, price_asc or price_desc');

    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.page_size) || 12));

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const totalRow = db
        .prepare(`SELECT COUNT(*) AS n FROM listings l ${whereSql}`)
        .get(...params);
    const items = db
        .prepare(`${LISTING_SELECT} ${whereSql} ORDER BY ${sort} LIMIT ? OFFSET ?`)
        .all(...params, pageSize, (page - 1) * pageSize);

    res.json({
        ok: true,
        data: { items, page, page_size: pageSize, total: totalRow.n },
    });
});

router.get('/mine', requireAuth, (req, res) => {
    res.json({ ok: true, data: { items: mine.all(req.user.id) } });
});

router.get('/:id', (req, res) => {
    const listing = getById.get(toInt(req.params.id, 'id'));
    if (!listing) throw ApiError.notFound('No such listing');
    res.json({ ok: true, data: { listing } });
});

// ---------------------------------------------------------------------------
// Write
// ---------------------------------------------------------------------------

router.post('/', requireAuth, upload.single('image'), (req, res) => {
    const input = parseListingInput(req.body, null);
    const imagePath = req.file ? saveImage(req.file) : null;

    // 👇 修改：传入 input.language
    const info = insert.run(
        req.user.id,
        input.type,
        input.title,
        input.courseCode,
        input.department,
        input.major,
        input.condition,
        input.format,
        input.language,
        input.price,
        input.description,
        imagePath
    );
    const listing = getById.get(info.lastInsertRowid);

    // the engine runs before responding: the seller's own response can then say
    // "we already found 2 buyers for this", which is the nicer demo moment.
    const matched = matching.onListingCreated(listing);

    res.status(201).json({ ok: true, data: { listing, matched } });
});

router.patch('/:id', requireAuth, upload.single('image'), (req, res) => {
    const id = toInt(req.params.id, 'id');
    const existing = getById.get(id);
    if (!existing) throw ApiError.notFound('No such listing');
    assertOwner(req, existing.seller_id, 'listing');

    const input = parseListingInput(req.body, existing);

    // status may only be flipped manually between available and reserved; 'sold'
    // belongs to the order flow and 'removed' belongs to delete.
    let status = existing.status;
    if (req.body.status !== undefined) {
        if (!['available', 'reserved'].includes(req.body.status)) {
            throw ApiError.badRequest('status can only be set to available or reserved here');
        }
        if (existing.status === 'sold') {
            throw ApiError.conflict('INVALID_TRANSITION', 'A sold listing cannot be re-activated');
        }
        status = req.body.status;
    }

    let imagePath = existing.image_path;
    if (req.file) {
        imagePath = saveImage(req.file);
        removeImage(existing.image_path);
    } else if (req.body.remove_image === 'true') {
        removeImage(existing.image_path);
        imagePath = null;
    }

    // 👇 修改：传入 input.language
    update.run(
        input.title, input.courseCode, input.department, input.major,
        input.condition, input.format, input.language,
        input.price, input.description, imagePath, status, id
    );

    const listing = getById.get(id);
    // re-activating a listing can make it match requests posted while it was hidden
    const matched = status === 'available' ? matching.onListingCreated(listing) : 0;

    res.json({ ok: true, data: { listing, matched } });
});

router.delete('/:id', requireAuth, (req, res) => {
    const id = toInt(req.params.id, 'id');
    const existing = getById.get(id);
    if (!existing) throw ApiError.notFound('No such listing');
    assertOwner(req, existing.seller_id, 'listing');

    const activeOrder = db
        .prepare("SELECT id FROM orders WHERE listing_id = ? AND status <> 'cancelled'")
        .get(id);
    if (activeOrder) {
        throw ApiError.conflict('INVALID_TRANSITION', 'Cancel the active order before removing this listing');
    }

    // soft delete: the row stays so order history and the report screenshots
    // still resolve, but it disappears from every browse query.
    touch.run('removed', id);
    res.json({ ok: true, data: { deleted: true } });
});

module.exports = router;