const crypto = require('crypto');
const config = require('../config');

/**
 * Derives a 32-byte key from JWT_SECRET or a default fallback.
 * @returns {Buffer} - 32-byte key.
 */
const getEncryptionKey = () => {
    const secret = config.jwtSecret || 'dev-secret-key-fallback-cortex-clash-123456';
    return crypto.createHash('sha256').update(secret).digest();
};

/**
 * Encrypt a plain text API key.
 * @param {string} plainText - Plain text API key.
 * @returns {string} - Encrypted string formatted as 'iv:encryptedHex'.
 */
const encryptApiKey = (plainText) => {
    if (!plainText) return '';
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-cbc', getEncryptionKey(), iv);
    let encrypted = cipher.update(plainText, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return `${iv.toString('hex')}:${encrypted}`;
};

/**
 * Decrypt an encrypted API key.
 * @param {string} encryptedText - Encrypted string in format 'iv:encryptedHex'.
 * @returns {string} - Decrypted plain text API key.
 */
const decryptApiKey = (encryptedText) => {
    if (!encryptedText) return '';
    try {
        const parts = encryptedText.split(':');
        if (parts.length !== 2) return '';
        const iv = Buffer.from(parts[0], 'hex');
        const encrypted = parts[1];
        const decipher = crypto.createDecipheriv('aes-256-cbc', getEncryptionKey(), iv);
        let decrypted = decipher.update(encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch (err) {
        console.error('[CryptoUtils] Decryption failed:', err.message);
        return '';
    }
};

module.exports = {
    encryptApiKey,
    decryptApiKey
};
