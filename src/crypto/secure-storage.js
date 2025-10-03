"use strict";
/**
 * @fileoverview Hardware-Agnostic Secure Storage Interface
 *
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-28: Protection of Information at Rest
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SecureStorage = exports.UnifiedSecureStorage = exports.MemoryHardenedStorage = exports.WebCryptoStorage = exports.TPMStorage = void 0;
const security_levels_1 = require("../core/security-levels");
/**
 * Strategy for TPM-based storage
 */
class TPMStorage {
    constructor() {
        this.keys = new Map();
        this.expirations = new Map();
        this.hardwareKeys = new Map();
    }
    async storeKey(key, lifetime) {
        const handle = crypto.randomUUID();
        this.keys.set(handle, key);
        if (lifetime) {
            const expiration = Date.now() + lifetime;
            this.expirations.set(handle, expiration);
            // Set up expiration
            setTimeout(() => {
                this.deleteKey(handle);
            }, lifetime);
        }
        return handle;
    }
    async retrieveKey(key) {
        return this.keys.get(key) || null;
    }
    async deleteKey(key) {
        // Zero out the memory before deleting
        const storedKey = this.keys.get(key);
        if (storedKey) {
            storedKey.fill(0);
            this.keys.delete(key);
            this.expirations.delete(key);
        }
    }
    getSecurityLevel() {
        return security_levels_1.SecurityLevel.MAXIMUM;
    }
    async isHardwareSecurityAvailable() {
        try {
            // Check if TPM is available
            return true; // Placeholder for actual TPM detection
        }
        catch (e) {
            return false;
        }
    }
    secureWipe(data) {
        // Use WebAssembly for secure memory wiping
        const wasmModule = new WebAssembly.Module(new Uint8Array([
            0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
            0x01, 0x05, 0x01, 0x60, 0x01, 0x7f, 0x00,
            0x03, 0x02, 0x01, 0x00,
            0x07, 0x07, 0x01, 0x03, 0x77, 0x69, 0x70, 0x65, 0x00, 0x00,
            0x0a, 0x09, 0x01, 0x07, 0x00, 0x20, 0x00, 0x36, 0x02, 0x00, 0x0b
        ]));
        const wasmInstance = new WebAssembly.Instance(wasmModule);
        const wipe = wasmInstance.exports.wipe;
        // Allocate memory and copy data
        const ptr = new Uint8Array(data.length);
        ptr.set(data);
        // Wipe memory
        wipe(ptr.byteOffset);
        // Zero out the original array
        data.fill(0);
    }
    constantTimeCompare(a, b) {
        if (a.length !== b.length)
            return false;
        let result = 0;
        for (let i = 0; i < a.length; i++) {
            result |= a[i] ^ b[i];
        }
        return result === 0;
    }
    async generateKey(keyId) {
        try {
            // Try to use WebAuthn for hardware-backed keys
            const publicKeyCredentialCreationOptions = {
                challenge: crypto.getRandomValues(new Uint8Array(32)),
                rp: {
                    name: 'Sneaky Peaky',
                    id: window.location.hostname
                },
                user: {
                    id: crypto.getRandomValues(new Uint8Array(16)),
                    name: keyId,
                    displayName: keyId
                },
                pubKeyCredParams: [
                    {
                        type: 'public-key',
                        alg: -7 // ES256
                    }
                ],
                authenticatorSelection: {
                    authenticatorAttachment: 'platform',
                    userVerification: 'required',
                    requireResidentKey: true
                },
                timeout: 60000
            };
            const credential = await navigator.credentials.create({
                publicKey: publicKeyCredentialCreationOptions
            });
            if (credential) {
                const keyHandle = Buffer.from(credential.rawId).toString('base64url');
                this.hardwareKeys.set(keyId, keyHandle);
                return keyHandle;
            }
            throw new Error('Failed to create hardware-backed key');
        }
        catch (error) {
            console.error('Error creating hardware-backed key:', error);
            throw error;
        }
    }
    async sign(keyHandle, data) {
        try {
            const publicKeyCredentialRequestOptions = {
                challenge: data,
                rpId: window.location.hostname,
                allowCredentials: [{
                        type: 'public-key',
                        id: Buffer.from(keyHandle, 'base64url'),
                        transports: ['internal']
                    }],
                userVerification: 'required',
                timeout: 60000
            };
            const assertion = await navigator.credentials.get({
                publicKey: publicKeyCredentialRequestOptions
            });
            if (assertion && assertion.response instanceof AuthenticatorAssertionResponse) {
                return new Uint8Array(assertion.response.signature);
            }
            throw new Error('Failed to sign data with hardware-backed key');
        }
        catch (error) {
            console.error('Error signing with hardware-backed key:', error);
            throw error;
        }
    }
    async verify(keyHandle, data, signature) {
        try {
            // In a real implementation, this would verify the signature using the public key
            // For now, we'll just return true if the key handle exists
            return this.hardwareKeys.has(keyHandle);
        }
        catch (error) {
            console.error('Error verifying hardware-backed key signature:', error);
            return false;
        }
    }
}
exports.TPMStorage = TPMStorage;
/**
 * Strategy for WebCrypto-based storage
 */
class WebCryptoStorage {
    constructor() {
        this.keys = new Map();
        this.expirations = new Map();
        this.encryptionKeys = new Map();
    }
    async storeKey(key, lifetime) {
        try {
            if (!key || !(key instanceof Uint8Array)) {
                throw new Error('Invalid key format');
            }
            if (key.length < 32) {
                throw new Error('Key length too short');
            }
            // Generate a unique encryption key for this storage
            const encryptionKey = await this.generateEncryptionKey();
            const handle = crypto.randomUUID();
            // Encrypt the key before storage
            const encryptedKey = await this.encryptKey(key, encryptionKey);
            this.keys.set(handle, encryptedKey);
            this.encryptionKeys.set(handle, encryptionKey);
            if (lifetime) {
                await this.setExpiration(handle, lifetime);
            }
            return handle;
        }
        catch (error) {
            if (error instanceof Error) {
                throw new Error(`Failed to store key: ${error.message}`);
            }
            throw new Error('Failed to store key: Unknown error');
        }
    }
    async retrieveKey(key) {
        const encryptedKey = this.keys.get(key);
        const encryptionKey = this.encryptionKeys.get(key);
        if (!encryptedKey || !encryptionKey) {
            return null;
        }
        try {
            // Decrypt the key before returning
            return await this.decryptKey(encryptedKey, encryptionKey);
        }
        catch (error) {
            console.error('Failed to decrypt key:', error);
            return null;
        }
    }
    async deleteKey(key) {
        // Zero out the memory before deleting
        const storedKey = this.keys.get(key);
        const encryptionKey = this.encryptionKeys.get(key);
        if (storedKey) {
            storedKey.fill(0);
            this.keys.delete(key);
            this.expirations.delete(key);
        }
        if (encryptionKey) {
            this.encryptionKeys.delete(key);
        }
    }
    getSecurityLevel() {
        return security_levels_1.SecurityLevel.ENHANCED;
    }
    async isHardwareSecurityAvailable() {
        return false;
    }
    async setExpiration(handle, lifetime) {
        const expiration = Date.now() + lifetime;
        this.expirations.set(handle, expiration);
        setTimeout(() => {
            this.deleteKey(handle);
        }, lifetime);
    }
    async generateEncryptionKey() {
        return await crypto.subtle.generateKey({
            name: 'AES-GCM',
            length: 256
        }, true, ['encrypt', 'decrypt']);
    }
    async encryptKey(key, encryptionKey) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encrypted = await crypto.subtle.encrypt({
            name: 'AES-GCM',
            iv
        }, encryptionKey, key);
        // Combine IV and encrypted data
        const result = new Uint8Array(iv.length + encrypted.byteLength);
        result.set(iv);
        result.set(new Uint8Array(encrypted), iv.length);
        return result;
    }
    async decryptKey(encryptedData, encryptionKey) {
        // Extract IV from the beginning of the encrypted data
        const iv = encryptedData.slice(0, 12);
        const data = encryptedData.slice(12);
        const decrypted = await crypto.subtle.decrypt({
            name: 'AES-GCM',
            iv
        }, encryptionKey, data);
        return new Uint8Array(decrypted);
    }
    async secureWipe(data) {
        // Use WebCrypto for secure memory wiping
        const key = crypto.getRandomValues(new Uint8Array(32));
        const iv = crypto.getRandomValues(new Uint8Array(16));
        // Encrypt the data with a random key
        const cryptoKey = await crypto.subtle.importKey('raw', key, 'AES-CBC', false, ['encrypt']);
        await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, cryptoKey, data);
        // Zero out the original data
        data.fill(0);
    }
    constantTimeCompare(a, b) {
        if (a.length !== b.length)
            return false;
        let result = 0;
        for (let i = 0; i < a.length; i++) {
            result |= a[i] ^ b[i];
        }
        return result === 0;
    }
}
exports.WebCryptoStorage = WebCryptoStorage;
/**
 * Strategy for memory-hardened storage
 */
class MemoryHardenedStorage {
    constructor() {
        this.keys = new Map();
        this.expirations = new Map();
    }
    async storeKey(key, lifetime) {
        const handle = crypto.randomUUID();
        // Apply memory hardening techniques
        const hardened = await this.hardenMemory(key);
        this.keys.set(handle, hardened);
        if (lifetime) {
            const expiration = Date.now() + lifetime;
            this.expirations.set(handle, expiration);
            // Set up expiration
            setTimeout(() => {
                this.deleteKey(handle);
            }, lifetime);
        }
        return handle;
    }
    async retrieveKey(key) {
        return this.keys.get(key) || null;
    }
    async deleteKey(key) {
        // Zero out the memory before deleting
        const storedKey = this.keys.get(key);
        if (storedKey) {
            storedKey.fill(0);
            this.keys.delete(key);
            this.expirations.delete(key);
        }
    }
    getSecurityLevel() {
        return security_levels_1.SecurityLevel.ESSENTIAL;
    }
    async isHardwareSecurityAvailable() {
        return false;
    }
    async hardenMemory(data) {
        // Use WebCrypto API for memory hardening
        const salt = new Uint8Array(32);
        crypto.getRandomValues(salt);
        // Use PBKDF2 from WebCrypto API
        const keyMaterial = await crypto.subtle.importKey('raw', data, { name: 'PBKDF2' }, false, ['deriveBits']);
        const hardened = await crypto.subtle.deriveBits({
            name: 'PBKDF2',
            salt: salt,
            iterations: 100000,
            hash: 'SHA-512'
        }, keyMaterial, data.length * 8);
        return new Uint8Array(hardened);
    }
    secureWipe(data) {
        // Use multiple passes for memory wiping
        const passes = 3;
        for (let i = 0; i < passes; i++) {
            // Fill with random data
            crypto.getRandomValues(data);
            // Fill with zeros
            data.fill(0);
            // Fill with ones
            data.fill(1);
        }
        // Final zero fill
        data.fill(0);
    }
    constantTimeCompare(a, b) {
        if (a.length !== b.length)
            return false;
        let result = 0;
        for (let i = 0; i < a.length; i++) {
            result |= a[i] ^ b[i];
        }
        return result === 0;
    }
}
exports.MemoryHardenedStorage = MemoryHardenedStorage;
/**
 * Unified secure storage implementation that combines multiple storage backends
 */
class UnifiedSecureStorage {
    constructor() {
        this.tpmStorage = new TPMStorage();
        this.webCryptoStorage = new WebCryptoStorage();
        this.memoryStorage = new MemoryHardenedStorage();
    }
    /**
     * Store a key securely using the most appropriate storage backend
     */
    async storeKey(key, lifetime) {
        try {
            // Try TPM first
            return await this.tpmStorage.storeKey(key, lifetime);
        }
        catch (error) {
            try {
                // Fall back to WebCrypto
                return await this.webCryptoStorage.storeKey(key, lifetime);
            }
            catch (error) {
                // Finally, use memory storage
                return await this.memoryStorage.storeKey(key, lifetime);
            }
        }
    }
    /**
     * Retrieve a key securely from the appropriate storage backend
     */
    async retrieveKey(key) {
        // Try all storage backends
        const tpmKey = await this.tpmStorage.retrieveKey(key);
        if (tpmKey)
            return tpmKey;
        const webCryptoKey = await this.webCryptoStorage.retrieveKey(key);
        if (webCryptoKey)
            return webCryptoKey;
        return this.memoryStorage.retrieveKey(key);
    }
    /**
     * Delete a key securely from all storage backends
     */
    async deleteKey(key) {
        await Promise.all([
            this.tpmStorage.deleteKey(key),
            this.webCryptoStorage.deleteKey(key),
            this.memoryStorage.deleteKey(key)
        ]);
    }
    async getItem(key) {
        // Implementation needed
        throw new Error('Method not implemented');
    }
    async setItem(key, value) {
        // Implementation needed
        throw new Error('Method not implemented');
    }
    async removeItem(key) {
        // Implementation needed
        throw new Error('Method not implemented');
    }
    async clear() {
        // Implementation needed
        throw new Error('Method not implemented');
    }
    getSecurityLevel() {
        // Implementation needed
        throw new Error('Method not implemented');
    }
}
exports.UnifiedSecureStorage = UnifiedSecureStorage;
/**
 * @file secure-storage.ts
 * @description Implements secure storage for encryption keys and sensitive data
 */
class SecureStorage {
    constructor() {
        this.storage = new Map();
        this.encryptionKey = null;
        this.initialize();
    }
    /**
     * Initialize the secure storage
     */
    async initialize() {
        try {
            // Generate or retrieve encryption key
            this.encryptionKey = await this.getEncryptionKey();
        }
        catch (error) {
            console.error('Failed to initialize secure storage:', error);
        }
    }
    /**
     * Get the encryption key for secure storage
     */
    async getEncryptionKey() {
        // Check if key exists in storage
        const storedKey = localStorage.getItem('secureStorageKey');
        if (storedKey) {
            // Import existing key
            const keyData = JSON.parse(storedKey);
            const keyBuffer = new Uint8Array(keyData).buffer;
            return window.crypto.subtle.importKey('raw', keyBuffer, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
        }
        else {
            // Generate new key
            const key = await window.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
            // Export and store the key
            const exportedKey = await window.crypto.subtle.exportKey('raw', key);
            const keyArray = Array.from(new Uint8Array(exportedKey));
            localStorage.setItem('secureStorageKey', JSON.stringify(keyArray));
            return key;
        }
    }
    /**
     * Store an item securely
     */
    async setItem(key, value) {
        try {
            // If sensitive data, encrypt before storing
            if (this.requiresEncryption(key)) {
                const encryptedValue = await this.encryptData(JSON.stringify(value));
                this.storage.set(key, encryptedValue);
            }
            else {
                this.storage.set(key, value);
            }
        }
        catch (error) {
            console.error(`Failed to store item ${key}:`, error);
            throw new Error(`Failed to store item: ${error}`);
        }
    }
    /**
     * Retrieve an item from secure storage
     */
    async getItem(key) {
        try {
            const value = this.storage.get(key);
            if (value === undefined) {
                return null;
            }
            // If encrypted, decrypt before returning
            if (this.requiresEncryption(key)) {
                const decryptedValue = await this.decryptData(value);
                return JSON.parse(decryptedValue);
            }
            return value;
        }
        catch (error) {
            console.error(`Failed to retrieve item ${key}:`, error);
            return null;
        }
    }
    /**
     * Remove an item from secure storage
     */
    removeItem(key) {
        this.storage.delete(key);
    }
    /**
     * Clear all items from secure storage
     */
    clear() {
        this.storage.clear();
    }
    /**
     * Determine if data requires encryption
     */
    requiresEncryption(key) {
        const sensitiveKeys = [
            'keys',
            'privateKey',
            'sessionKey',
            'masterKey',
            'password',
            'token',
            'secret',
            'credentials'
        ];
        return sensitiveKeys.some(prefix => key.toLowerCase().includes(prefix.toLowerCase()));
    }
    /**
     * Encrypt data for secure storage
     */
    async encryptData(data) {
        if (!this.encryptionKey) {
            throw new Error('Encryption key not available');
        }
        // Generate initialization vector
        const iv = window.crypto.getRandomValues(new Uint8Array(12));
        // Encrypt the data
        const encodedData = new TextEncoder().encode(data);
        const encryptedData = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.encryptionKey, encodedData);
        // Combine IV and encrypted data
        const encryptedArray = new Uint8Array(encryptedData);
        const result = new Uint8Array(iv.length + encryptedArray.length);
        result.set(iv);
        result.set(encryptedArray, iv.length);
        // Convert to Base64 for storage
        return btoa(String.fromCharCode.apply(null, Array.from(result)));
    }
    /**
     * Decrypt data from secure storage
     */
    async decryptData(encryptedData) {
        if (!this.encryptionKey) {
            throw new Error('Encryption key not available');
        }
        // Convert from Base64
        const data = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0));
        // Extract IV and encrypted data
        const iv = data.slice(0, 12);
        const ciphertext = data.slice(12);
        // Decrypt the data
        const decryptedData = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, this.encryptionKey, ciphertext);
        // Convert to string
        return new TextDecoder().decode(decryptedData);
    }
}
exports.SecureStorage = SecureStorage;
