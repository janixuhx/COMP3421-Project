'use strict';

/**
 * The feature this project is built around: a two-way match between what
 * somebody is selling and what somebody is looking for.
 *
 * It is deliberately *two-way*: the same function is called when a seller
 * publishes a listing and when a buyer posts a wanted request, so neither side
 * has to poll or search again — the connection finds them.
 *
 * Matching is a hard filter plus a weighted score, not a fuzzy search, because a
 * wrong suggestion in a marketplace is worse than no suggestion:
 *
 *   hard filter   same course code (case-insensitive) AND same type
 *                 (textbook vs notes). Nothing else is even considered.
 *   score          0.50 course match (always true, it is the filter)
 *                 +0.20 same department
 *                 +0.20 budget works (listing price <= wanted.max_price,
 *                       or the buyer named no budget at all)
 *                 +0.10 same major
 *   threshold     >= 0.65 is announced. That means "same course" alone is
 *                 never enough — one more signal has to agree.
 *
 * Every accepted pair is written to `matches` first. The unique index on
 * (listing_id, wanted_id) makes the engine idempotent: re-running it, which the
 * dashboard button does, cannot double-notify anyone.
 */
const db = require('../db');
const notifications = require('./notifications');

const SCORE_THRESHOLD = 0.65;

const openWantedByCourse = db.prepare(
    `SELECT * FROM wanted_requests
      WHERE status = 'open' AND course_code = ? AND type = ? AND buyer_id <> ?`
);
const availableListingsByCourse = db.prepare(
    `SELECT * FROM listings
      WHERE status = 'available' AND course_code = ? AND type = ? AND seller_id <> ?`
);
const insertMatch = db.prepare(
    'INSERT OR IGNORE INTO matches (listing_id, wanted_id, score) VALUES (?, ?, ?)'
);
const matchExists = db.prepare('SELECT id FROM matches WHERE listing_id = ? AND wanted_id = ?');
const allOpenWanted = db.prepare("SELECT * FROM wanted_requests WHERE status = 'open'");

function scorePair(listing, wanted) {
    let score = 0.5;
    if (listing.department === wanted.department) score += 0.2;
    if (wanted.max_price === null || wanted.max_price === undefined) {
        score += 0.2; // no budget named: treat the price as compatible
    } else if (listing.price <= wanted.max_price) {
        score += 0.2;
    }
    if (
        wanted.major &&
        listing.major &&
        wanted.major.trim().toLowerCase() === listing.major.trim().toLowerCase()
    ) {
        score += 0.1;
    }
    return Math.round(score * 100) / 100;
}

/**
 * Records one pair and tells both sides. Returns true when this call was the
 * one that created the match (so the caller can count new connections).
 */
function connect(listing, wanted, score) {
    if (matchExists.get(listing.id, wanted.id)) return false;
    insertMatch.run(listing.id, wanted.id, score);

    notifications.create(wanted.buyer_id, 'match', 'A seller has what you asked for', {
        body: `${listing.title} (${listing.course_code}) was just listed for HK$${listing.price}.`,
        link: `/item_details.html?id=${listing.id}`,
    });
    notifications.create(listing.seller_id, 'match', 'Someone is looking for your item', {
        body: `A student posted a wanted request for ${wanted.course_code}: "${wanted.title}".`,
        link: `/wanted_board.html?id=${wanted.id}`,
    });
    return true;
}

/** Called after a listing is created or re-activated. */
function onListingCreated(listing) {
    const candidates = openWantedByCourse.all(
        listing.course_code,
        listing.type,
        listing.seller_id
    );
    let created = 0;
    for (const wanted of candidates) {
        const score = scorePair(listing, wanted);
        if (score >= SCORE_THRESHOLD && connect(listing, wanted, score)) created += 1;
    }
    return created;
}

/** Called after a wanted request is created. */
function onWantedCreated(wanted) {
    const candidates = availableListingsByCourse.all(
        wanted.course_code,
        wanted.type,
        wanted.buyer_id
    );
    let created = 0;
    for (const listing of candidates) {
        const score = scorePair(listing, wanted);
        if (score >= SCORE_THRESHOLD && connect(listing, wanted, score)) created += 1;
    }
    return created;
}

/** Re-scan every open request; used by the dashboard button and by tests. */
function runAll() {
    let created = 0;
    for (const wanted of allOpenWanted.all()) {
        created += onWantedCreated(wanted);
    }
    return created;
}

/** Listings that match one wanted request, best score first (for the detail view). */
const matchesForWanted = db.prepare(
    `SELECT m.score, l.*
       FROM matches m JOIN listings l ON l.id = m.listing_id
      WHERE m.wanted_id = ?
      ORDER BY m.score DESC, l.price ASC`
);

module.exports = {
    SCORE_THRESHOLD,
    scorePair,
    onListingCreated,
    onWantedCreated,
    runAll,
    matchesForWanted,
};
