'use strict';

/**
 * Central configuration. Every value comes from the environment, with a
 * development default so `npm start` works on a fresh clone with no .env.
 * Nothing secret is ever given a real default: JWT_SECRET falls back to a
 * clearly-fake string and the server refuses to boot with it in production.
 */
require('dotenv').config();

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');

const config = {
    env: process.env.NODE_ENV || 'development',
    port: Number(process.env.PORT) || 3000,

    // SQLite file. Kept inside the repository's database/ folder by default so
    // the whole persistent state of the app is one readable file.
    dbPath: process.env.DB_PATH
        ? path.resolve(ROOT, process.env.DB_PATH)
        : path.join(ROOT, 'database', 'campusbookhub.db'),

    schemaPath: path.join(ROOT, 'database', 'schema.sql'),
    seedPath: path.join(ROOT, 'database', 'seed.sql'),

    jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-do-not-use-in-production',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

    uploadDir: process.env.UPLOAD_DIR
        ? path.resolve(ROOT, process.env.UPLOAD_DIR)
        : path.join(ROOT, 'uploads'),
    maxUploadBytes: (Number(process.env.MAX_UPLOAD_MB) || 5) * 1024 * 1024,

    // Static pages live in source/client/ ; the API lives under /api. Serving
    // both from one origin keeps CORS out of the picture. Falls back to the
    // parent folder so the older flat layout (pages beside server/) still works.
    clientDir: fs.existsSync(path.join(ROOT, 'client'))
        ? path.join(ROOT, 'client')
        : ROOT,
};

if (config.env === 'production' && config.jwtSecret.startsWith('dev-only')) {
    throw new Error('JWT_SECRET must be set to a real value in production');
}

module.exports = config;
