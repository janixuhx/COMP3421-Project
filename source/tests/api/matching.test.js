'use strict';

/**
 * Matching engine tests. The engine is the project's headline feature, so it gets
 * its own suite: both directions, the threshold that blocks weak matches, idempotency,
 * and the notifications it is supposed to create.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { boot, teardown, login } = require('./helpers');

const ctx = boot();
const app = ctx.app;

test.after(() => teardown(ctx.db, ctx.dbPath));

test('a new textbook on COMP3421 matches the open COMP3421 wanted request', async () => {
    const seller = await login(app, '24099052'); // user 2
    const res = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${seller}`)
        .send({
            type: 'textbook',
            title: 'Web Application Design: the recommended text',
            course_code: 'COMP3421',
            department: 'COMP',
            major: 'Computer Science',
            price: 150, // wanted #1 accepts up to 200
            condition: 'like_new',
        });

    assert.equal(res.status, 201);
    assert.ok(res.body.data.matched >= 1, 'expected at least one auto-match');
});

test('the matched buyer receives a notification with a link to the listing', async () => {
    const buyer = await login(app, '23045678'); // user 3 posted wanted #1
    const res = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${buyer}`);

    assert.equal(res.status, 200);
    const match = res.body.data.items.find((n) => n.kind === 'match');
    assert.ok(match, 'no match notification found');
    assert.match(match.link, /item_details\.html\?id=\d+/);
});

test('a new wanted request matches existing listings (the other direction)', async () => {
    const buyer = await login(app, '22104455'); // user 5
    const res = await request(app)
        .post('/api/wanted')
        .set('Authorization', `Bearer ${buyer}`)
        .send({
            type: 'notes',
            title: 'Need COMP2011 revision notes before the quiz',
            course_code: 'COMP2011',
            department: 'COMP',
            major: 'Computer Science',
            max_price: 90, // listing 4 costs 75
        });

    assert.equal(res.status, 201);
    assert.ok(res.body.data.matched >= 1);
});

test('a different course code is never matched, however close the price', async () => {
    const seller = await login(app, '24099052');
    const before = ctx.db.prepare('SELECT COUNT(*) AS n FROM matches').get().n;

    const res = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${seller}`)
        .send({
            type: 'textbook',
            title: 'Algebra textbook',
            course_code: 'AMA2260',
            department: 'AMA',
            price: 100,
            condition: 'used',
        });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.matched, 0);
    assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM matches').get().n, before);
});

test('a textbook never matches a wanted request for notes', async () => {
    const seller = await login(app, '24099052');
    const res = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${seller}`)
        .send({
            type: 'textbook',
            title: 'COMP2011 textbook',
            course_code: 'COMP2011',
            department: 'COMP',
            price: 50,
            condition: 'used',
        });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.matched, 0, 'a book must not match a request for notes');
});

test('re-running the engine never duplicates a pair', async () => {
    const token = await login(app, '24099052');
    const first = await request(app).post('/api/matches/run').set('Authorization', `Bearer ${token}`);
    assert.equal(first.status, 200);

    const before = ctx.db.prepare('SELECT COUNT(*) AS n FROM matches').get().n;
    const second = await request(app).post('/api/matches/run').set('Authorization', `Bearer ${token}`);
    assert.equal(second.status, 200);
    assert.equal(second.body.data.created, 0);
    assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM matches').get().n, before);
});

test('the score function itself: weak pairs stay below the threshold', () => {
    const { scorePair, SCORE_THRESHOLD } = require('../../server/src/services/matching');

    // same course only: 0.5 -> not announced
    assert.ok(scorePair({ department: 'COMP', price: 100, major: null },
        { department: 'EEE', max_price: 50, major: null }) < SCORE_THRESHOLD);

    // same department (no budget named): 0.5 + 0.2 + 0.2 = 0.9
    assert.ok(scorePair({ department: 'COMP', price: 100, major: null },
        { department: 'COMP', max_price: null, major: null }) >= SCORE_THRESHOLD);

    // budget too low and different department: 0.5 -> rejected
    assert.ok(scorePair({ department: 'COMP', price: 300, major: null },
        { department: 'EEE', max_price: 100, major: null }) < SCORE_THRESHOLD);
});
