'use strict';

/**
 * Deletes the SQLite file (and its WAL side files) and recreates an empty
 * schema. This is the "start from nothing" button used by the README's clean
 * install check and by the tests.
 */
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('../config');

for (const suffix of ['', '-wal', '-shm']) {
    const file = `${config.dbPath}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
}

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
const db = new Database(config.dbPath);
db.exec(fs.readFileSync(config.schemaPath, 'utf8'));
db.close();

console.log(`Reset ${config.dbPath} (schema only, no rows)`);
