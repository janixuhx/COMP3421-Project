'use strict';

/**
 * One database connection for the whole process. better-sqlite3 is
 * synchronous on purpose: every query is a function call, transactions are
 * explicit, and there is no connection pool to leak. For a single-course
 * project on one SQLite file that is the simplest correct choice.
 *
 * The schema is applied on open (all statements are IF NOT EXISTS), so a fresh
 * clone starts with empty tables and `npm run db:seed` has somewhere to write.
 */
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('./config');

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

const db = new Database(config.dbPath);

// WAL keeps reads fast while a write is in progress; foreign_keys has to be
// switched on per connection or SQLite silently ignores the REFERENCES clauses.
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(fs.readFileSync(config.schemaPath, 'utf8'));

module.exports = db;
