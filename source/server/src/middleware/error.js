'use strict';

/**
 * One error handler for the whole API.
 *
 * Three kinds of failure arrive here:
 *  - ApiError, thrown deliberately by routes (validation, 403, 409, ...);
 *  - MulterError, thrown by the upload middleware (too large, wrong field);
 *  - anything else, which is a bug and is logged but answered with a generic 500
 *    so no stack trace or SQL text reaches the browser.
 *
 * SQLite constraint violations are mapped too, because a race between two
 * requests can slip past an application-level check and only the database
 * catches it. Mapping them means the client still gets a useful 409.
 */
const config = require('../config');

function notFoundHandler(req, res) {
    res.status(404).json({
        ok: false,
        error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.originalUrl}` },
    });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
    if (err && err.name === 'MulterError') {
        const tooLarge = err.code === 'LIMIT_FILE_SIZE';
        return res.status(tooLarge ? 413 : 400).json({
            ok: false,
            error: {
                code: tooLarge ? 'FILE_TOO_LARGE' : 'VALIDATION_FAILED',
                message: tooLarge
                    ? `Image must be smaller than ${config.maxUploadBytes / 1024 / 1024} MB`
                    : err.message,
            },
        });
    }

    if (err && err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return res.status(409).json({
            ok: false,
            error: { code: 'ALREADY_SOLD', message: 'That item already has an active order' },
        });
    }

    if (err instanceof SyntaxError && 'body' in err) {
        return res.status(400).json({
            ok: false,
            error: { code: 'VALIDATION_FAILED', message: 'Request body is not valid JSON' },
        });
    }

    if (err && err.status && err.code) {
        return res.status(err.status).json({
            ok: false,
            error: { code: err.code, message: err.message, details: err.details },
        });
    }

    // Unexpected: log the whole thing, answer with nothing useful to an attacker.
    console.error('[unhandled]', err);
    return res.status(500).json({
        ok: false,
        error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on the server' },
    });
}

module.exports = { notFoundHandler, errorHandler };
