"use strict";
/**
 * @fileoverview Standard Crypto Provider
 * Implementation using WebCrypto API and X25519 for Diffie-Hellman
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.StandardCryptoProvider = void 0;
const x25519_1 = require("../x25519");
const crypto_core_1 = require("../crypto-core");
const errors_1 = require("../errors");
/**
 * Standard crypto provider using WebCrypto API with X25519
 */
class StandardCryptoProvider {
    constructor() {
        this.name = 'standard';
        this.version = '1.0.0';
        this.x25519 = new x25519_1.X25519();
    }
    /**
     * Generate a key pair for the Diffie-Hellman ratchet
     */
    async generateKeyPair() {
        try {
            return await this.x25519.generateKeyPair();
        }
        catch (error) {
            throw new errors_1.KeyExchangeError('Failed to generate key pair', error);
        }
    }
    /**
     * Calculate a shared secret from a private key and a public key
     */
    async calculateSharedSecret(privateKey, publicKey) {
        try {
            return await this.x25519.getSharedSecret(privateKey, publicKey);
        }
        catch (error) {
            throw new errors_1.KeyExchangeError('Failed to calculate shared secret', error);
        }
    }
    /**
     * Derive a key from input key material
     */
    async deriveKey(keyMaterial, salt, info) {
        try {
            return await crypto_core_1.CryptoCore.deriveKey(keyMaterial, salt, info);
        }
        catch (error) {
            throw new errors_1.KeyDerivationError('Failed to derive key', error);
        }
    }
    /**
     * Encrypt a message using a key
     */
    async encrypt(key, plaintext) {
        try {
            // Generate IV
            const iv = crypto.getRandomValues(new Uint8Array(12));
            // Import key
            const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'AES-GCM' }, false, ['encrypt']);
            // Encrypt
            const ciphertext = await crypto.subtle.encrypt({
                name: 'AES-GCM',
                iv,
                tagLength: 128
            }, cryptoKey, plaintext);
            // Combine IV and ciphertext
            const result = new Uint8Array(iv.length + ciphertext.byteLength);
            result.set(iv, 0);
            result.set(new Uint8Array(ciphertext), iv.length);
            return result;
        }
        catch (error) {
            throw new errors_1.EncryptionError('Failed to encrypt data', error);
        }
    }
    /**
     * Decrypt a message using a key
     */
    async decrypt(key, ciphertext) {
        try {
            // Extract IV
            const iv = ciphertext.slice(0, 12);
            const encrypted = ciphertext.slice(12);
            // Import key
            const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'AES-GCM' }, false, ['decrypt']);
            // Decrypt
            const plaintext = await crypto.subtle.decrypt({
                name: 'AES-GCM',
                iv,
                tagLength: 128
            }, cryptoKey, encrypted);
            return new Uint8Array(plaintext);
        }
        catch (error) {
            throw new errors_1.DecryptionError('Failed to decrypt data', error);
        }
    }
    /**
     * Calculate a message authentication code
     */
    async calculateMAC(key, message) {
        try {
            return await crypto_core_1.CryptoCore.calculateMAC(key, message);
        }
        catch (error) {
            throw new errors_1.EncryptionError('Failed to calculate MAC', error);
        }
    }
    /**
     * Verify a message authentication code
     */
    async verifyMAC(key, message, mac) {
        try {
            return await crypto_core_1.CryptoCore.verifyMAC(key, message, mac);
        }
        catch (error) {
            // Don't throw on verification failure, just return false
            console.warn('MAC verification failed:', error);
            return false;
        }
    }
    /**
     * Securely compare two byte arrays in constant time
     */
    constantTimeEqual(a, b) {
        return crypto_core_1.CryptoCore.constantTimeEqual(a, b);
    }
    /**
     * Securely wipe a byte array
     */
    secureWipe(data) {
        crypto_core_1.CryptoCore.secureWipe(data);
    }
    /**
     * Get a random byte array of the specified length
     */
    getRandomBytes(length) {
        return crypto_core_1.CryptoCore.getRandomBytes(length);
    }
}
exports.StandardCryptoProvider = StandardCryptoProvider;
