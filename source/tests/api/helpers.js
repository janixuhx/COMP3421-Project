'use strict';

/**
 * Shared test harness.
 *
 * Each test file runs in its own process (node:test behaviour), so each gets a
 * private SQLite file named after the process. That keeps tests independent and
 * lets them run in parallel without fighting over one database, and it guarantees
 * a test never touches the developer's real database.
 */
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

function boot() {
    process.env.NODE_ENV = 'test';
    process.env.DB_PATH = path.join(os.tmpdir(), `cb-test-${process.pid}-${crypto.randomBytes(4).toString('hex')}.db`);
    process.env.JWT_SECRET = 'test-secret';

    // config and db are read lazily on first require, after the env above is set
    const config = require('../../server/src/config');
    const db = require('../../server/src/db');
    const app = require('../../server/src/app');

    db.exec(fs.readFileSync(config.seedPath, 'utf8'));

    return { app, db, dbPath: config.dbPath };
}

function teardown(db, dbPath) {
    try {
        db.close();
    } catch (err) {
        /* already closed */
    }
    for (const suffix of ['', '-wal', '-shm']) {
        const file = `${dbPath}${suffix}`;
        if (fs.existsSync(file)) fs.unlinkSync(file);
    }
}

/** Logs a seeded account in and returns its bearer token. */
async function login(app, studentId, password = 'Campus@2026') {
    const res = await require('supertest')(app)
        .post('/api/auth/login')
        .send({ student_id: studentId, password });
    if (res.status !== 200) throw new Error(`login failed for ${studentId}: ${res.status}`);
    return res.body.data.token;
}

module.exports = { boot, teardown, login };
