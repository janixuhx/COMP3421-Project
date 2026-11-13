'use strict';

/**
 * A typed error the routes are allowed to throw. The error middleware turns it
 * into the JSON envelope described in docs/api-contract.md, so route code never
 * has to build an error response by hand.
 */
class ApiError extends Error {
    constructor(status, code, message, details) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.details = details;
    }

    static badRequest(message, details) {
        return new ApiError(400, 'VALIDATION_FAILED', message, details);
    }

    static unauthenticated(message = 'Authentication required') {
        return new ApiError(401, 'UNAUTHENTICATED', message);
    }

    static forbidden(message = 'You are not allowed to do that') {
        return new ApiError(403, 'FORBIDDEN', message);
    }

    static notFound(message = 'Not found') {
        return new ApiError(404, 'NOT_FOUND', message);
    }

    static conflict(code, message) {
        return new ApiError(409, code, message);
    }
}

module.exports = ApiError;
