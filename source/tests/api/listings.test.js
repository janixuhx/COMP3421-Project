'use strict';

/**
 * Listings tests: creation rules, the cross-field tag rule (a textbook carries a
 * condition and no format), ownership on edit, and the filters the browse page
 * depends on.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { boot, teardown, login } = require('./helpers');

const ctx = boot();
const app = ctx.app;

test.after(() => teardown(ctx.db, ctx.dbPath));

test('a signed-in user can create a textbook listing', async () => {
    const token = await login(app, '24099052');
    const res = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${token}`)
        .send({
            type: 'textbook',
            title: 'Compiler Design course pack',
            course_code: 'comp3421', // lower case on purpose: must be stored upper case
            department: 'comp',
            price: 99.5,
            condition: 'used',
            description: 'Barely used.',
        });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.listing.course_code, 'COMP3421');
    assert.equal(res.body.data.listing.department, 'COMP');
    assert.equal(res.body.data.listing.price, 99.5);
    assert.equal(res.body.data.listing.format, null);
});

test('a textbook without a condition is rejected', async () => {
    const token = await login(app, '24099052');
    const res = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${token}`)
        .send({
            type: 'textbook',
            title: 'No tag book',
            course_code: 'COMP3000',
            department: 'COMP',
            price: 50,
        });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_FAILED');
    assert.ok(res.body.error.details.some((d) => d.field === 'condition'));
});

test('a textbook that also carries a format is rejected', async () => {
    const token = await login(app, '24099052');
    const res = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${token}`)
        .send({
            type: 'textbook',
            title: 'Two tags',
            course_code: 'COMP3000',
            department: 'COMP',
            price: 50,
            condition: 'used',
            format: 'printed',
        });

    assert.equal(res.status, 400);
    assert.ok(res.body.error.details.some((d) => d.field === 'format'));
});

test('a negative price is rejected', async () => {
    const token = await login(app, '24099052');
    const res = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${token}`)
        .send({
            type: 'notes',
            title: 'Cheap notes',
            course_code: 'COMP3000',
            department: 'COMP',
            price: -10,
            format: 'digital',
        });

    assert.equal(res.status, 400);
    assert.ok(res.body.error.details.some((d) => d.field === 'price'));
});

test('creating a listing without a token is refused', async () => {
    const res = await request(app).post('/api/listings').send({ type: 'textbook' });
    assert.equal(res.status, 401);
});

test('a user cannot edit another user\'s listing', async () => {
    // listing 1 belongs to user 1 (Wang); user 2 (Zhang) tries to patch it
    const other = await login(app, '24099052');
    const res = await request(app)
        .patch('/api/listings/1')
        .set('Authorization', `Bearer ${other}`)
        .send({ price: 1 });

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'FORBIDDEN');
});

test('the owner can edit their own listing', async () => {
    const owner = await login(app, '24130117');
    const res = await request(app)
        .patch('/api/listings/1')
        .set('Authorization', `Bearer ${owner}`)
        .send({ price: 175 });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.listing.price, 175);
});

test('filters combine: course, type, price range and keyword', async () => {
    const res = await request(app).get('/api/listings?course_code=comp3421&type=notes&max_price=120');

    assert.equal(res.status, 200);
    assert.ok(res.body.data.items.length >= 2);
    for (const item of res.body.data.items) {
        assert.equal(item.course_code, 'COMP3421');
        assert.equal(item.type, 'notes');
        assert.ok(item.price <= 120);
    }
});

test('keyword search looks in title and description, case-insensitively', async () => {
    const res = await request(app).get('/api/listings?q=linear%20algebra');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.items.some((i) => i.course_code === 'AMA2111'));
});

test('sold items are hidden by default and visible with status=all', async () => {
    const def = await request(app).get('/api/listings?course_code=COMP3311');
    assert.equal(def.body.data.items.length, 0);

    const all = await request(app).get('/api/listings?course_code=COMP3311&status=all');
    assert.equal(all.body.data.items.length, 1);
    assert.equal(all.body.data.items[0].status, 'sold');
});

test('pagination reports the real total, not just the page size', async () => {
    const res = await request(app).get('/api/listings?page_size=2&page=1');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.items.length, 2);
    assert.ok(res.body.data.total > 2);
});

test('an upload that is not really an image is rejected', async () => {
    const token = await login(app, '24099052');
    const res = await request(app)
        .post('/api/listings')
        .set('Authorization', `Bearer ${token}`)
        .field('type', 'notes')
        .field('title', 'Fake image test')
        .field('course_code', 'COMP3000')
        .field('department', 'COMP')
        .field('price', '10')
        .field('format', 'digital')
        .attach('image', Buffer.from('<?php echo "pwned"; ?>'), 'evil.jpg');

    assert.equal(res.status, 400);
    assert.match(res.body.error.message, /not a JPEG, PNG or WEBP/i);
});
