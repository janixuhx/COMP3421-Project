'use strict';

/**
 * Image upload.
 *
 * The file is kept in memory only long enough to inspect its first bytes: a
 * client can rename a .php to .jpg and send `Content-Type: image/jpeg`, so the
 * declared type and the extension are both untrusted. We accept the file only
 * when the actual bytes match one of the three formats we display, then write
 * it under a random name. That also stops a file named `../../config.js` from
 * escaping the uploads folder.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const config = require('../config');
const ApiError = require('../utils/ApiError');

fs.mkdirSync(config.uploadDir, { recursive: true });

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.maxUploadBytes, files: 1 },
});

/** Returns the file extension when the magic bytes are a supported image. */
function detectImage(buffer) {
    if (!buffer || buffer.length < 12) return null;

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return '.jpg';
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
        buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
    ) {
        return '.png';
    }
    // WEBP: "RIFF" .... "WEBP"
    if (
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
    ) {
        return '.webp';
    }
    return null;
}

/** Writes a validated buffer to disk and returns the public path. */
function saveImage(file) {
    const ext = detectImage(file.buffer);
    if (!ext) {
        throw ApiError.badRequest('The uploaded file is not a JPEG, PNG or WEBP image', [
            { field: 'image', message: 'unsupported image format' },
        ]);
    }
    const name = `${crypto.randomBytes(12).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(config.uploadDir, name), file.buffer);
    return `/uploads/${name}`;
}

/** Removes a previously stored image; failures are ignored on purpose. */
function removeImage(publicPath) {
    if (!publicPath || !publicPath.startsWith('/uploads/')) return;
    const full = path.join(config.uploadDir, path.basename(publicPath));
    fs.promises.unlink(full).catch(() => {});
}

module.exports = { upload, detectImage, saveImage, removeImage };
