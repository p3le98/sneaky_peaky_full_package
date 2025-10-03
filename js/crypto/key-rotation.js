"use strict";
/**
 * Key Rotation Management
 *
 * This module handles the secure rotation of cryptographic keys,
 * ensuring both forward secrecy and backward compatibility.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.KeyRotationManager = void 0;
/**
 * Manages key rotation with safely synchronized operations
 */
class KeyRotationManager {
    /**
     * Creates a new key rotation manager
     *
     * @param lockPrefix - Optional prefix for lock names
     */
    constructor(lockPrefix = '') {
        this.rotationLockName = 'key-rotation-lock';
        this.keyStore = new Map();
        this.masterKey = null; // Used for key wrapping
        this.auditLog = [];
        this.defaultPolicy = {
            maxAge: 7 * 24 * 60 * 60 * 1000,
            allowExpiredForDecryption: false,
            autoRotate: true
        };
        if (lockPrefix) {
            this.rotationLockName = `${lockPrefix}-${this.rotationLockName}`;
        }
    }
    /**
     * Executes a callback while holding the rotation lock
     *
     * @param callback - Function to execute with the lock
     * @returns Promise resolving to the callback result
     */
    async withRotationLock(callback) {
        // Use 'any' for the callback to satisfy the linter
        return navigator.locks.request(this.rotationLockName, callback);
    }
    /**
     * Generates a new key
     *
     * @param keyId - ID to assign to the key
     * @param algorithm - Algorithm to use for key generation
     * @returns Promise resolving to the generated key
     */
    async generateKey(keyId, algorithm = 'AES-GCM') {
        return this.withRotationLock(async () => {
            // Generate real key material
            const keyMaterial = window.crypto.getRandomValues(new Uint8Array(32)).buffer;
            const wrappedKey = await this.wrapKeyMaterial(keyMaterial);
            const newKey = {
                id: keyId,
                version: 1,
                key: wrappedKey,
                algorithm,
                created: Date.now(),
                usageCount: 0,
                lastUsed: 0
            };
            this.storeKey(newKey);
            this.logAudit('create', keyId, 1);
            return newKey;
        });
    }
    /**
     * Rotates a key, generating a new version
     *
     * @param keyId - ID of the key to rotate
     * @returns Promise resolving to the new key version
     */
    async rotateKey(keyId) {
        return this.withRotationLock(async () => {
            const keyVersions = this.keyStore.get(keyId) || [];
            if (keyVersions.length === 0)
                throw new Error(`Key ${keyId} not found`);
            const latestKey = keyVersions[0];
            const keyMaterial = window.crypto.getRandomValues(new Uint8Array(32)).buffer;
            const wrappedKey = await this.wrapKeyMaterial(keyMaterial);
            const newKey = {
                id: keyId,
                version: latestKey.version + 1,
                key: wrappedKey,
                algorithm: latestKey.algorithm,
                created: Date.now(),
                usageCount: 0,
                lastUsed: 0
            };
            latestKey.rotationDate = newKey.created;
            keyVersions.unshift(newKey);
            this.keyStore.set(keyId, keyVersions);
            this.logAudit('rotate', keyId, newKey.version);
            return newKey;
        });
    }
    /**
     * Gets the current active key for encryption
     *
     * @param keyId - ID of the key to retrieve
     * @returns Promise resolving to the current key, rotating if needed
     */
    async getCurrentKey(keyId) {
        return this.withRotationLock(async () => {
            const keyVersions = this.keyStore.get(keyId) || [];
            if (keyVersions.length === 0)
                throw new Error(`Key ${keyId} not found`);
            const currentKey = keyVersions[0];
            if (this.defaultPolicy.autoRotate && this.isKeyExpired(currentKey)) {
                return this.rotateKey(keyId);
            }
            // Update usage tracking
            currentKey.usageCount = (currentKey.usageCount || 0) + 1;
            currentKey.lastUsed = Date.now();
            this.logAudit('use', keyId, currentKey.version);
            return currentKey;
        });
    }
    /**
     * Gets all versions of a key for decryption
     *
     * @param keyId - ID of the key to retrieve
     * @returns Promise resolving to all key versions
     */
    async getAllKeyVersions(keyId) {
        return this.withRotationLock(async () => {
            const keyVersions = this.keyStore.get(keyId) || [];
            if (keyVersions.length === 0)
                throw new Error(`Key ${keyId} not found`);
            // Update usage tracking for all keys (for decryption)
            keyVersions.forEach(k => {
                k.usageCount = (k.usageCount || 0) + 1;
                k.lastUsed = Date.now();
                this.logAudit('use', keyId, k.version);
            });
            return [...keyVersions];
        });
    }
    /**
     * Stores a key in the key store
     *
     * @param key - The key to store
     */
    storeKey(key) {
        // Get existing versions or create new array
        const keyVersions = this.keyStore.get(key.id) || [];
        // Add the new key at the beginning (most recent)
        keyVersions.unshift(key);
        // Update the store
        this.keyStore.set(key.id, keyVersions);
    }
    /**
     * Checks if a key is expired
     *
     * @param key - The key to check
     * @returns True if the key is expired
     */
    isKeyExpired(key) {
        const now = Date.now();
        // If the key has an explicit expiration, use that
        if (key.expires && now > key.expires) {
            return true;
        }
        // Otherwise check against the default policy
        const keyAge = now - key.created;
        return keyAge > this.defaultPolicy.maxAge;
    }
    /**
     * Sets a custom rotation policy
     *
     * @param policy - The policy to set
     */
    setRotationPolicy(policy) {
        this.defaultPolicy = {
            ...this.defaultPolicy,
            ...policy
        };
    }
    async setMasterKeyFromPassword(password) {
        // Derive a master key from the user's password using PBKDF2
        const encoder = new TextEncoder();
        const salt = encoder.encode('key-rotation-master-salt');
        const baseKey = await window.crypto.subtle.importKey('raw', encoder.encode(password), { name: 'PBKDF2' }, false, ['deriveKey']);
        this.masterKey = await window.crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey', 'encrypt', 'decrypt']);
    }
    async wrapKeyMaterial(keyMaterial) {
        if (!this.masterKey)
            throw new Error('Master key not set');
        // Import the key material as a CryptoKey
        const keyToWrap = await window.crypto.subtle.importKey('raw', keyMaterial, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
        // Generate a random IV
        const iv = window.crypto.getRandomValues(new Uint8Array(12));
        // Wrap the key
        const wrapped = await window.crypto.subtle.wrapKey('raw', keyToWrap, this.masterKey, { name: 'AES-GCM', iv });
        // Prepend IV to wrapped key
        const result = new Uint8Array(iv.length + wrapped.byteLength);
        result.set(iv, 0);
        result.set(new Uint8Array(wrapped), iv.length);
        return result.buffer;
    }
    async unwrapKeyMaterial(wrapped) {
        if (!this.masterKey)
            throw new Error('Master key not set');
        const iv = new Uint8Array(wrapped).slice(0, 12);
        const wrappedKey = new Uint8Array(wrapped).slice(12);
        const cryptoKey = await window.crypto.subtle.unwrapKey('raw', wrappedKey, this.masterKey, { name: 'AES-GCM', iv }, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
        return await window.crypto.subtle.exportKey('raw', cryptoKey);
    }
    async backupKey(keyId) {
        // Export the wrapped key as base64 for backup
        const keyVersions = this.keyStore.get(keyId) || [];
        if (keyVersions.length === 0)
            throw new Error(`Key ${keyId} not found`);
        const wrapped = keyVersions[0].key;
        this.logAudit('backup', keyId, keyVersions[0].version);
        return btoa(String.fromCharCode(...new Uint8Array(wrapped)));
    }
    async restoreKey(keyId, base64, algorithm = 'AES-GCM') {
        // Restore a key from a base64 backup
        const wrapped = Uint8Array.from(atob(base64), c => c.charCodeAt(0)).buffer;
        // Unwrap to verify (privacy-by-design: never store unverified material)
        await this.unwrapKeyMaterial(wrapped);
        const newKey = {
            id: keyId,
            version: 1,
            key: wrapped,
            algorithm,
            created: Date.now(),
            usageCount: 0,
            lastUsed: 0
        };
        this.storeKey(newKey);
        this.logAudit('restore', keyId, 1);
        return newKey;
    }
    async deleteKey(keyId) {
        return this.withRotationLock(async () => {
            const keyVersions = this.keyStore.get(keyId) || [];
            if (keyVersions.length === 0)
                throw new Error(`Key ${keyId} not found`);
            // Securely erase all key material
            keyVersions.forEach(k => {
                if (k.key) {
                    const arr = new Uint8Array(k.key);
                    arr.fill(0);
                }
            });
            this.keyStore.delete(keyId);
            this.logAudit('delete', keyId, keyVersions[0]?.version || 0);
        });
    }
    logAudit(event, keyId, version, info) {
        // Privacy-preserving: only log hashed keyId, version, timestamp, and event type
        const hashedId = this.hashKeyId(keyId);
        this.auditLog.push({ event, keyId: hashedId, version, timestamp: Date.now(), info });
    }
    hashKeyId(keyId) {
        // Simple hash for privacy (not cryptographically strong, but avoids plaintext)
        let hash = 0;
        for (let i = 0; i < keyId.length; i++) {
            hash = ((hash << 5) - hash) + keyId.charCodeAt(i);
            hash |= 0;
        }
        return hash.toString(16);
    }
    getAuditLog() {
        return [...this.auditLog];
    }
}
exports.KeyRotationManager = KeyRotationManager;
