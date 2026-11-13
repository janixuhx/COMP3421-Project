'use strict';

/**
 * Auth tests. They check the three things a marker usually pokes at:
 * does registration validate, does login refuse the wrong password, and does a
 * protected route actually refuse a request with no token.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { boot, teardown } = require('./helpers');

const ctx = boot();
const app = ctx.app;

test.after(() => teardown(ctx.db, ctx.dbPath));

test('register creates an account and returns a usable token', async () => {
    const res = await request(app).post('/api/auth/register').send({
        student_id: '25012345',
        name: 'Test Student',
        email: '25012345@connect.polyu.hk',
        password: 'Password123',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.ok, true);
    assert.match(res.body.data.token, /^ey/);
    assert.equal(res.body.data.user.student_id, '25012345');
    // the hash must never leave the server
    assert.equal(res.body.data.user.password_hash, undefined);
});

test('register rejects a student id that is not eight digits', async () => {
    const res = await request(app).post('/api/auth/register').send({
        student_id: '1234',
        name: 'Bad Id',
        email: 'bad@connect.polyu.hk',
        password: 'Password123',
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_FAILED');
    assert.equal(res.body.error.details[0].field, 'student_id');
});

test('register rejects a duplicate student id', async () => {
    const res = await request(app).post('/api/auth/register').send({
        student_id: '24099052', // already in the seed
        name: 'Copy Cat',
        email: 'copy@connect.polyu.hk',
        password: 'Password123',
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'DUPLICATE_ACCOUNT');
});

test('login with the seeded password returns a token', async () => {
    const res = await request(app).post('/api/auth/login').send({
        student_id: '24099052',
        password: 'Campus@2026',
    });

    assert.equal(res.status, 200);
    assert.match(res.body.data.token, /^ey/);
});

test('login with a wrong password is rejected without revealing which field was wrong', async () => {
    const res = await request(app).post('/api/auth/login').send({
        student_id: '24099052',
        password: 'WrongPassword',
    });

    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'INVALID_CREDENTIALS');
    assert.equal(res.body.error.message, 'Student ID or password is incorrect');
});

test('an unknown student id gets the same error as a wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({
        student_id: '99999999',
        password: 'Whatever123',
    });

    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'INVALID_CREDENTIALS');
});

test('/api/auth/me refuses a request with no token', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'UNAUTHENTICATED');
});

test('/api/auth/me refuses a tampered token', async () => {
    const login = await request(app).post('/api/auth/login').send({
        student_id: '24099052',
        password: 'Campus@2026',
    });
    const broken = `${login.body.data.token.slice(0, -3)}abc`;

    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${broken}`);
    assert.equal(res.status, 401);
});
