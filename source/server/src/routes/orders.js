'use strict';

/**
 * Orders: a small, explicit state machine.
 *
 *   pending_payment --pay--> pending_meetup --confirm--> completed
 *          |                       |
 *          +--------cancel---------+--> cancelled
 *
 * The point of validating transitions on the server is that the client is not
 * trusted: a stale page can still show a "Confirm" button after the other side
 * cancelled, and the server must reject that with a 409 instead of completing a
 * deal nobody agreed to. Allowed moves live in one table below, so adding a step
 * later means editing one object, not hunting through if-statements.
 */
const express = require('express');

const db = require('../db');
const ApiError = require('../utils/ApiError');
const { requireAuth } = require('../middleware/auth');
const notifications = require('../services/notifications');

const router = express.Router();

const TRANSITIONS = {
    pending_payment: {
        pay: { to: 'pending_meetup', actor: 'buyer' },
        cancel: { to: 'cancelled', actor: 'either' },
    },
    pending_meetup: {
        confirm: { to: 'completed', actor: 'either' },
        cancel: { to: 'cancelled', actor: 'either' },
    },
};

// which listing status follows each order status, so the two never disagree
const LISTING_STATUS_AFTER = {
    pending_payment: 'reserved',
    pending_meetup: 'reserved',
    completed: 'sold',
    cancelled: 'available',
};

const ORDER_SELECT = `
    SELECT o.*, l.title AS listing_title, l.course_code, l.image_path, l.type,
           b.name AS buyer_name, s.name AS seller_name
      FROM orders o
      JOIN listings l ON l.id = o.listing_id
      JOIN users b ON b.id = o.buyer_id
      JOIN users s ON s.id = o.seller_id
`;

const getById = db.prepare(`${ORDER_SELECT} WHERE o.id = ?`);

function toInt(value, field) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1) throw ApiError.badRequest(`${field} must be a positive integer`);
    return n;
}

function party(req, order) {
    if (req.user.id === order.buyer_id) return 'buyer';
    if (req.user.id === order.seller_id) return 'seller';
    throw ApiError.forbidden('You are not a party to this order');
}

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

router.post('/', requireAuth, (req, res) => {
    const listingId = toInt(req.body.listing_id, 'listing_id');
    const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId);
    if (!listing) throw ApiError.notFound('No such listing');

    if (listing.seller_id === req.user.id) {
        throw ApiError.forbidden('You cannot order your own listing');
    }
    if (listing.status !== 'available') {
        throw ApiError.conflict('ALREADY_SOLD', 'That item is no longer available');
    }

    const meetupLocation = typeof req.body.meetup_location === 'string'
        ? req.body.meetup_location.trim().slice(0, 120) : null;
    const meetupTime = typeof req.body.meetup_time === 'string'
        ? req.body.meetup_time.trim().slice(0, 40) : null;

    // The price is copied from the listing, not taken from the request: a buyer
    // must not be able to offer HK$1 for a HK$200 book, and a seller raising the
    // price later must not change an order already placed.
    const create = db.transaction(() => {
        const info = db.prepare(
            `INSERT INTO orders (listing_id, buyer_id, seller_id, price, meetup_location, meetup_time)
             VALUES (?, ?, ?, ?, ?, ?)`
        ).run(listingId, req.user.id, listing.seller_id, listing.price, meetupLocation, meetupTime);

        db.prepare("UPDATE listings SET status = 'reserved', updated_at = datetime('now') WHERE id = ?")
            .run(listingId);

        notifications.create(listing.seller_id, 'order', 'New order on your listing', {
            body: `${req.user.name} ordered "${listing.title}" for HK$${listing.price}.`,
            link: `/orders.html?id=${info.lastInsertRowid}`,
        });

        return info.lastInsertRowid;
    });

    // A second concurrent order hits the partial unique index and is mapped to
    // 409 ALREADY_SOLD by the error middleware; the transaction above is rolled
    // back, so the listing is not left reserved for a deal that never existed.
    const orderId = create();
    res.status(201).json({ ok: true, data: { order: getById.get(orderId) } });
});

// ---------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------

router.get('/', requireAuth, (req, res) => {
    const role = req.query.role === 'seller' ? 'seller' : 'buyer';
    const column = role === 'seller' ? 'o.seller_id' : 'o.buyer_id';
    const items = db
        .prepare(`${ORDER_SELECT} WHERE ${column} = ? ORDER BY o.created_at DESC`)
        .all(req.user.id);
    res.json({ ok: true, data: { items, role } });
});

router.get('/:id', requireAuth, (req, res) => {
    const order = getById.get(toInt(req.params.id, 'id'));
    if (!order) throw ApiError.notFound('No such order');
    party(req, order);
    res.json({ ok: true, data: { order } });
});

// ---------------------------------------------------------------------------
// Transition
// ---------------------------------------------------------------------------

router.patch('/:id', requireAuth, (req, res) => {
    const id = toInt(req.params.id, 'id');
    const order = getById.get(id);
    if (!order) throw ApiError.notFound('No such order');

    const who = party(req, order);
    const action = String(req.body.action || '');
    const rule = TRANSITIONS[order.status] && TRANSITIONS[order.status][action];

    if (!rule) {
        throw ApiError.conflict(
            'INVALID_TRANSITION',
            `Cannot "${action}" an order that is ${order.status}`
        );
    }
    if (rule.actor !== 'either' && rule.actor !== who) {
        throw ApiError.forbidden(`Only the ${rule.actor} can do that at this stage`);
    }

    const meetupLocation = req.body.meetup_location !== undefined
        ? String(req.body.meetup_location).trim().slice(0, 120) : order.meetup_location;
    const meetupTime = req.body.meetup_time !== undefined
        ? String(req.body.meetup_time).trim().slice(0, 40) : order.meetup_time;
    const cancelReason = action === 'cancel' && req.body.cancel_reason
        ? String(req.body.cancel_reason).trim().slice(0, 200) : null;

    const apply = db.transaction(() => {
        db.prepare(
            `UPDATE orders
                SET status = ?, meetup_location = ?, meetup_time = ?,
                    cancel_reason = ?, cancelled_by = ?, updated_at = datetime('now')
              WHERE id = ?`
        ).run(
            rule.to,
            meetupLocation,
            meetupTime,
            cancelReason,
            action === 'cancel' ? req.user.id : order.cancelled_by,
            id
        );

        db.prepare("UPDATE listings SET status = ?, updated_at = datetime('now') WHERE id = ?")
            .run(LISTING_STATUS_AFTER[rule.to], order.listing_id);

        const counterparty = who === 'buyer' ? order.seller_id : order.buyer_id;
        const messages = {
            pay: ['Payment recorded', `The buyer paid HK$${order.price}. Agree on a meet-up point.`],
            confirm: ['Order completed', `"${order.listing_title}" is marked as handed over.`],
            cancel: ['Order cancelled', req.body.cancel_reason || 'The other side cancelled the order.'],
        }[action];
        notifications.create(counterparty, 'order', messages[0], {
            body: messages[1],
            link: `/orders.html?id=${id}`,
        });
    });

    apply();
    res.json({ ok: true, data: { order: getById.get(id) } });
});

module.exports = router;
