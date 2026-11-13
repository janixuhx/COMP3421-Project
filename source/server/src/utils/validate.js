'use strict';

/**
 * Small hand-written validator.
 *
 * Why not a library: the rules in this app are few but specific (a textbook
 * must have a condition and no format, an order may only move along three
 * transitions), and expressing them here keeps the error messages in one place
 * with the exact field names the front-end forms use. Each method records a
 * failure instead of throwing immediately, so one request reports *all* of its
 * bad fields at once — which is what a user filling a form actually wants.
 */
const ApiError = require('./ApiError');

const COURSE_CODE = /^[A-Z]{2,5}\d{3,4}[A-Z]?$/;
const STUDENT_ID = /^\d{8}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DEPARTMENT = /^[A-Z]{2,8}$/;

class Validator {
    constructor(source) {
        this.source = source || {};
        this.errors = [];
    }

    fail(field, message) {
        this.errors.push({ field, message });
    }

    /** Trimmed string with an optional length window. */
    string(field, { required = true, min = 1, max = 500 } = {}) {
        const raw = this.source[field];
        if (raw === undefined || raw === null || raw === '') {
            if (required) this.fail(field, 'is required');
            return undefined;
        }
        if (typeof raw !== 'string') {
            this.fail(field, 'must be a string');
            return undefined;
        }
        const value = raw.trim();
        if (value.length < min) {
            this.fail(field, `must be at least ${min} characters`);
            return undefined;
        }
        if (value.length > max) {
            this.fail(field, `must be at most ${max} characters`);
            return undefined;
        }
        return value;
    }

    number(field, { required = true, min, max } = {}) {
        const raw = this.source[field];
        if (raw === undefined || raw === null || raw === '') {
            if (required) this.fail(field, 'is required');
            return undefined;
        }
        const value = typeof raw === 'number' ? raw : Number(raw);
        if (!Number.isFinite(value)) {
            this.fail(field, 'must be a number');
            return undefined;
        }
        if (min !== undefined && value < min) {
            this.fail(field, `must be >= ${min}`);
            return undefined;
        }
        if (max !== undefined && value > max) {
            this.fail(field, `must be <= ${max}`);
            return undefined;
        }
        // money is stored with two decimals; rounding here keeps 199.999 out of
        // the database instead of letting SQLite store a float artefact.
        return Math.round(value * 100) / 100;
    }

    oneOf(field, allowed, { required = true } = {}) {
        const value = this.string(field, { required });
        if (value === undefined) return undefined;
        if (!allowed.includes(value)) {
            this.fail(field, `must be one of: ${allowed.join(', ')}`);
            return undefined;
        }
        return value;
    }

    pattern(field, regex, message, { required = true, upper = false } = {}) {
        let value = this.string(field, { required });
        if (value === undefined) return undefined;
        if (upper) value = value.toUpperCase();
        if (!regex.test(value)) {
            this.fail(field, message);
            return undefined;
        }
        return value;
    }

    email(field = 'email', { required = true } = {}) {
        const value = this.string(field, { required, max: 120 });
        if (value === undefined) return undefined;
        if (!EMAIL.test(value)) {
            this.fail(field, 'must be a valid email address');
            return undefined;
        }
        return value.toLowerCase();
    }

    studentId(field = 'student_id') {
        return this.pattern(field, STUDENT_ID, 'must be 8 digits', { upper: false });
    }

    courseCode(field = 'course_code') {
        return this.pattern(field, COURSE_CODE, 'must look like COMP3421', { upper: true });
    }

    department(field = 'department') {
        return this.pattern(field, DEPARTMENT, 'must be 2-8 letters, e.g. COMP', { upper: true });
    }

    /** Throws once, with every collected field error, or returns nothing. */
    check() {
        if (this.errors.length) {
            const fields = this.errors.map((e) => e.field).join(', ');
            throw ApiError.badRequest(`Invalid input: ${fields}`, this.errors);
        }
    }
}

module.exports = { Validator, COURSE_CODE, STUDENT_ID, EMAIL, DEPARTMENT };
