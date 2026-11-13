'use strict';

/**
 * Process entry point: starts the HTTP listener and shuts it down cleanly.
 * Keeping the app (app.js) separate from the listener is what lets the tests
 * import the routes without opening a port.
 */
const app = require('./app');
const config = require('./config');
const db = require('./db');

const server = app.listen(config.port, () => {
    const count = db.prepare('SELECT COUNT(*) AS n FROM listings').get().n;
    console.log(`CampusBookHub API listening on http://localhost:${config.port}`);
    console.log(`  environment : ${config.env}`);
    console.log(`  database    : ${config.dbPath} (${count} listings)`);
});

function shutdown(signal) {
    console.log(`\n${signal} received, closing server...`);
    server.close(() => {
        db.close();
        process.exit(0);
    });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
