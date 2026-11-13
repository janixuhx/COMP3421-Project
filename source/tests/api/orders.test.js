'use strict';

/**
 * Order tests. The state machine is the part of the app most likely to be
 * attacked by a stale browser tab, so the tests deliberately try every move that
 * must fail as well as the happy path.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { boot, teardown, login } = require('./helpers');

const ctx = boot();
const app = ctx.app;

test.after(() => teardown(ctx.db, ctx.dbPath));

async function createOrder(token, listingId) {
    return request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${token}`)
        .send({ listing_id: listingId, meetup_location: 'Library', meetup_time: '2026-11-10 15:00' });
}

test('buyer can order an available listing, at the seller\'s price', async () => {
    const buyer = await login(app, '23045678'); // listing 1 belongs to user 1
    const res = await createOrder(buyer, 1);

    assert.equal(res.status, 201);
    assert.equal(res.body.data.order.status, 'pending_payment');
    assert.equal(res.body.data.order.price, 180); // price of listing 1 in the seed
    assert.equal(res.body.data.order.buyer_id, 3);
});

test('a seller cannot order their own listing', async () => {
    const owner = await login(app, '24130117');
    const res = await createOrder(owner, 1);

    assert.equal(res.status, 403);
    assert.match(res.body.error.message, /your own/i);
});

test('ordering a reserved or sold item is refused', async () => {
    const buyer = await login(app, '24130117');
    const reserved = await createOrder(buyer, 8); // reserved in the seed
    assert.equal(reserved.status, 409);
    assert.equal(reserved.body.error.code, 'ALREADY_SOLD');

    const sold = await createOrder(buyer, 9); // sold in the seed
    assert.equal(sold.status, 409);
});

test('full happy path: pay, then confirm, and the listing ends up sold', async () => {
    const buyer = await login(app, '24130117'); // listing 3 belongs to user 3, so buyer must be someone else
    const created = await createOrder(buyer, 3);
    const id = created.body.data.order.id;

    const paid = await request(app)
        .patch(`/api/orders/${id}`)
        .set('Authorization', `Bearer ${buyer}`)
        .send({ action: 'pay' });
    assert.equal(paid.status, 200);
    assert.equal(paid.body.data.order.status, 'pending_meetup');

    const confirmed = await request(app)
        .patch(`/api/orders/${id}`)
        .set('Authorization', `Bearer ${buyer}`)
        .send({ action: 'confirm' });
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.body.data.order.status, 'completed');

    const listing = await request(app).get('/api/listings/3');
    assert.equal(listing.body.data.listing.status, 'sold');
});

test('the seller cannot pay on behalf of the buyer', async () => {
    const buyer = await login(app, '23045678');
    const seller = await login(app, '23112233'); // owns listing 4
    const created = await createOrder(buyer, 4);
    const id = created.body.data.order.id;

    const res = await request(app)
        .patch(`/api/orders/${id}`)
        .set('Authorization', `Bearer ${seller}`)
        .send({ action: 'pay' });

    assert.equal(res.status, 403);
    assert.match(res.body.error.message, /buyer/i);
});

test('a completed order cannot be confirmed again', async () => {
    const buyer = await login(app, '23045678');
    const created = await createOrder(buyer, 10);
    const id = created.body.data.order.id;

    await request(app).patch(`/api/orders/${id}`).set('Authorization', `Bearer ${buyer}`).send({ action: 'pay' });
    await request(app).patch(`/api/orders/${id}`).set('Authorization', `Bearer ${buyer}`).send({ action: 'confirm' });
    const again = await request(app)
        .patch(`/api/orders/${id}`)
        .set('Authorization', `Bearer ${buyer}`)
        .send({ action: 'confirm' });

    assert.equal(again.status, 409);
    assert.equal(again.body.error.code, 'INVALID_TRANSITION');
});

test('cancelling frees the listing again', async () => {
    const buyer = await login(app, '23045678');
    const created = await createOrder(buyer, 6);
    const id = created.body.data.order.id;

    const cancelled = await request(app)
        .patch(`/api/orders/${id}`)
        .set('Authorization', `Bearer ${buyer}`)
        .send({ action: 'cancel', cancel_reason: 'Changed my mind' });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.data.order.status, 'cancelled');

    const listing = await request(app).get('/api/listings/6');
    assert.equal(listing.body.data.listing.status, 'available');

    // and somebody else can order it now
    const other = await login(app, '24130117');
    const again = await createOrder(other, 6);
    assert.equal(again.status, 201);
});

test('a user who is not a party cannot read or change the order', async () => {
    const buyer = await login(app, '23045678');
    const created = await createOrder(buyer, 5);
    const id = created.body.data.order.id;

    const outsider = await login(app, '24099052'); // user 2, neither buyer nor seller of listing 5
    const read = await request(app).get(`/api/orders/${id}`).set('Authorization', `Bearer ${outsider}`);
    assert.equal(read.status, 403);

    const patch = await request(app)
        .patch(`/api/orders/${id}`)
        .set('Authorization', `Bearer ${outsider}`)
        .send({ action: 'cancel' });
    assert.equal(patch.status, 403);
});
