'use strict';

/**
 * Loads database/seed.sql into the database. Safe to run repeatedly: the SQL
 * starts by clearing the demo tables, so the state after `npm run db:seed` is
 * always exactly the state described in the README.
 */
const fs = require('fs');
const db = require('../db');
const config = require('../config');

const sql = fs.readFileSync(config.seedPath, 'utf8');
db.exec(sql);

// Generate the demo matches with the real engine instead of hard-coding rows.
// Hand-written matches can silently break the engine's own rules (for example a
// textbook request pointing at a notes listing), and then the report shows data
// the application would never produce.
const matching = require('../services/matching');
const created = matching.runAll();

const counts = {
    users: db.prepare('SELECT COUNT(*) AS n FROM users').get().n,
    listings: db.prepare('SELECT COUNT(*) AS n FROM listings').get().n,
    wanted: db.prepare('SELECT COUNT(*) AS n FROM wanted_requests').get().n,
    orders: db.prepare('SELECT COUNT(*) AS n FROM orders').get().n,
    matches: db.prepare('SELECT COUNT(*) AS n FROM matches').get().n,
};

console.log(`Seeded ${config.dbPath} (${created} matches created by the engine)`);
console.table(counts);
console.log('Demo accounts (password Campus@2026): 24130117, 24099052, 23045678, 23112233, 22104455');
