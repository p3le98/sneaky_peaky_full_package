"use strict";
/**
 * Key Store Module
 *
 * Manages secure storage of cryptographic keys using IndexedDB with WebLocks
 * for concurrent access protection and memory-hardened key storage.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.KeyStore = void 0;
const crypto_1 = require("crypto");
/**
 * KeyStore provides thread-safe key management using Web Locks
 */
class KeyStore {
    /**
     * Creates a new KeyStore
     *
     * @param storeName - Name of the key store (for namespacing locks)
     */
    constructor(storeName = 'default-keystore') {
        this.db = null;
        this.lockName = 'sneaky-peaky-key-store';
        this.lock = null;
        this.memoryProtection = true;
        this.keyExpirationTime = 7 * 24 * 60 * 60 * 1000; // 7 days
        this.storeName = storeName;
        this.dbName = `keys-${storeName}`;
    }
    /**
     * Initialize the key store
     */
    async initialize() {
        // Request a lock to prevent concurrent initialization
        await this.acquireLock('initialize');
        try {
            // Open IndexedDB database
            this.db = await this.openDatabase();
            console.log('Key store initialized successfully');
        }
        finally {
            // Release the lock
            await this.releaseLock();
        }
    }
    /**
     * Open the IndexedDB database
     */
    openDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('sneaky-peaky-keys', 1);
            request.onerror = () => {
                reject(new Error('Failed to open key store database'));
            };
            request.onsuccess = () => {
                resolve(request.result);
            };
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                // Create object stores
                if (!db.objectStoreNames.contains('keys')) {
                    const keyStore = db.createObjectStore('keys', { keyPath: 'id' });
                    keyStore.createIndex('peerId', 'peerId', { unique: true });
                    keyStore.createIndex('expiration', 'expiration', { unique: false });
                }
                if (!db.objectStoreNames.contains('metadata')) {
                    db.createObjectStore('metadata', { keyPath: 'id' });
                }
            };
        });
    }
    /**
     * Acquire a WebLock
     */
    async acquireLock(mode) {
        if (!navigator.locks) {
            console.warn('WebLocks API not available, proceeding without locks');
            return;
        }
        try {
            this.lock = await navigator.locks.request(this.lockName, {
                mode: mode === 'write' ? 'exclusive' : 'shared',
                ifAvailable: true
            });
        }
        catch (error) {
            console.warn('Failed to acquire lock:', error);
        }
    }
    /**
     * Release a WebLock
     */
    async releaseLock() {
        if (this.lock) {
            this.lock = null;
        }
    }
    /**
     * Executes a callback while holding a lock on a specific resource
     *
     * @param resourceName - Name of the resource to lock
     * @param callback - Function to execute while holding the lock
     * @param options - Lock acquisition options
     * @returns Promise resolving to the result of the callback
     */
    async withLock(resourceName, callback, options = {}) {
        const lockName = `${this.storeName}:${resourceName}`;
        const lockMode = options.mode || 'exclusive';
        // Use the Web Locks API to ensure thread safety
        return navigator.locks.request(lockName, {
            mode: lockMode,
            ifAvailable: options.ifAvailable,
            steal: options.steal,
            timeout: options.timeout
        }, async (lock) => {
            // If lock is null, it means we requested with ifAvailable:true and the lock wasn't available
            if (lock === null && options.ifAvailable) {
                throw new Error(`Lock ${lockName} not available`);
            }
            try {
                // Execute the callback while holding the lock
                return await callback();
            }
            catch (error) {
                console.error(`Error while holding lock ${lockName}:`, error);
                throw error;
            }
        });
    }
    /**
     * Generate a new key pair
     */
    async generateKeyPair() {
        // Request a lock for key generation
        await this.acquireLock('write');
        try {
            // Generate a random private key
            const privateKey = crypto.getRandomValues(new Uint8Array(32));
            // Derive the public key (in a real implementation, this would use proper key derivation)
            const publicKey = await this.derivePublicKey(privateKey);
            // Create a key pair
            const keyPair = {
                id: crypto.randomUUID(),
                privateKey,
                publicKey,
                createdAt: Date.now()
            };
            // Store the key pair
            await this.storeKeyPair(keyPair);
            // Return a copy without the private key for memory protection
            return {
                id: keyPair.id,
                publicKey: keyPair.publicKey,
                createdAt: keyPair.createdAt
            };
        }
        finally {
            // Release the lock
            await this.releaseLock();
        }
    }
    /**
     * Derive a public key from a private key
     */
    async derivePublicKey(privateKey) {
        // In a real implementation, this would use proper key derivation
        // For this example, we'll just hash the private key
        const hash = (0, crypto_1.createHash)('sha256')
            .update(Buffer.from(privateKey))
            .digest('hex');
        return hash;
    }
    /**
     * Store a key pair in the database
     */
    async storeKeyPair(keyPair) {
        if (!this.db) {
            throw new Error('Key store not initialized');
        }
        // Request a lock for database access
        await this.acquireLock('write');
        try {
            if (!keyPair.privateKey) {
                throw new Error('Private key is required for storage');
            }
            // Encrypt the private key before storage
            const encryptedPrivateKey = await this.encryptPrivateKey(keyPair.privateKey);
            // Create a key record
            const keyRecord = {
                id: keyPair.id,
                privateKey: encryptedPrivateKey,
                publicKey: keyPair.publicKey,
                createdAt: keyPair.createdAt,
                expiration: keyPair.createdAt + this.keyExpirationTime
            };
            // Store the key record
            await this.putKeyRecord(keyRecord);
            // Zero the private key for memory protection
            if (this.memoryProtection) {
                keyPair.privateKey.fill(0);
            }
        }
        finally {
            // Release the lock
            await this.releaseLock();
        }
    }
    /**
     * Encrypt a private key for storage
     */
    async encryptPrivateKey(privateKey) {
        // In a real implementation, this would use proper encryption
        // For this example, we'll just encode it as base64
        return btoa(String.fromCharCode(...privateKey));
    }
    /**
     * Decrypt a private key from storage
     */
    async decryptPrivateKey(encryptedPrivateKey) {
        // In a real implementation, this would use proper decryption
        // For this example, we'll just decode it from base64
        const binaryString = atob(encryptedPrivateKey);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }
        return bytes;
    }
    /**
     * Store a key record in the database
     */
    async putKeyRecord(keyRecord) {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('Key store not initialized'));
                return;
            }
            const transaction = this.db.transaction(['keys'], 'readwrite');
            const store = transaction.objectStore('keys');
            const request = store.put(keyRecord);
            request.onsuccess = () => {
                resolve();
            };
            request.onerror = () => {
                reject(new Error('Failed to store key record'));
            };
        });
    }
    /**
     * Get a key record from the database
     */
    async getKeyRecord(id) {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('Key store not initialized'));
                return;
            }
            const transaction = this.db.transaction(['keys'], 'readonly');
            const store = transaction.objectStore('keys');
            const request = store.get(id);
            request.onsuccess = () => {
                resolve(request.result || null);
            };
            request.onerror = () => {
                reject(new Error('Failed to get key record'));
            };
        });
    }
    /**
     * Get a key record by peer ID
     */
    async getKeyRecordByPeerId(peerId) {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('Key store not initialized'));
                return;
            }
            const transaction = this.db.transaction(['keys'], 'readonly');
            const store = transaction.objectStore('keys');
            const index = store.index('peerId');
            const request = index.get(peerId);
            request.onsuccess = () => {
                resolve(request.result || null);
            };
            request.onerror = () => {
                reject(new Error('Failed to get key record by peer ID'));
            };
        });
    }
    /**
     * Store a peer's public key
     */
    async storePeerKey(peerId, publicKey, sharedSecret) {
        // Request a lock for database access
        await this.acquireLock('write');
        try {
            // Encrypt the shared secret before storage
            const encryptedSharedSecret = await this.encryptPrivateKey(sharedSecret);
            // Create a peer key record
            const peerKeyRecord = {
                id: crypto.randomUUID(),
                privateKey: '',
                peerId,
                publicKey,
                sharedSecret: encryptedSharedSecret,
                createdAt: Date.now(),
                expiration: Date.now() + this.keyExpirationTime
            };
            // Store the peer key record
            await this.putPeerKeyRecord(peerKeyRecord);
            // Zero the shared secret for memory protection
            if (this.memoryProtection) {
                sharedSecret.fill(0);
            }
        }
        finally {
            // Release the lock
            await this.releaseLock();
        }
    }
    /**
     * Store a peer key record in the database
     */
    async putPeerKeyRecord(peerKeyRecord) {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('Key store not initialized'));
                return;
            }
            const transaction = this.db.transaction(['keys'], 'readwrite');
            const store = transaction.objectStore('keys');
            const request = store.put(peerKeyRecord);
            request.onsuccess = () => {
                resolve();
            };
            request.onerror = () => {
                reject(new Error('Failed to store peer key record'));
            };
        });
    }
    /**
     * Get a peer's key
     */
    async getPeerKey(peerId) {
        // Request a lock for database access
        await this.acquireLock('read');
        try {
            // Get the peer key record
            const peerKeyRecord = await this.getKeyRecordByPeerId(peerId);
            if (!peerKeyRecord || !peerKeyRecord.sharedSecret || !peerKeyRecord.peerId) {
                return null;
            }
            // Check if the key has expired
            if (peerKeyRecord.expiration < Date.now()) {
                // Delete the expired key
                await this.deletePeerKey(peerId);
                return null;
            }
            // Decrypt the shared secret
            const sharedSecret = await this.decryptPrivateKey(peerKeyRecord.sharedSecret);
            // Create a peer key object
            const peerKey = {
                peerId: peerKeyRecord.peerId,
                publicKey: peerKeyRecord.publicKey,
                sharedSecret
            };
            return peerKey;
        }
        finally {
            // Release the lock
            await this.releaseLock();
        }
    }
    /**
     * Delete a peer's key
     */
    async deletePeerKey(peerId) {
        // Request a lock for database access
        await this.acquireLock('write');
        try {
            // Get the peer key record
            const peerKeyRecord = await this.getKeyRecordByPeerId(peerId);
            if (!peerKeyRecord) {
                return;
            }
            // Delete the peer key record
            await this.deleteKeyRecord(peerKeyRecord.id);
        }
        finally {
            // Release the lock
            await this.releaseLock();
        }
    }
    /**
     * Delete a key record from the database
     */
    async deleteKeyRecord(id) {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('Key store not initialized'));
                return;
            }
            const transaction = this.db.transaction(['keys'], 'readwrite');
            const store = transaction.objectStore('keys');
            const request = store.delete(id);
            request.onsuccess = () => {
                resolve();
            };
            request.onerror = () => {
                reject(new Error('Failed to delete key record'));
            };
        });
    }
    /**
     * Derive a shared secret from a private key and a peer's public key
     */
    async deriveSharedSecret(privateKey, peerPublicKey) {
        // In a real implementation, this would use proper key derivation
        // For this example, we'll just concatenate and hash the keys
        const combined = new Uint8Array(privateKey.length + peerPublicKey.length);
        combined.set(privateKey, 0);
        combined.set(new TextEncoder().encode(peerPublicKey), privateKey.length);
        const hash = (0, crypto_1.createHash)('sha256')
            .update(Buffer.from(combined))
            .digest();
        return new Uint8Array(hash);
    }
    /**
     * Clean up expired keys
     */
    async cleanupExpiredKeys() {
        // Request a lock for database access
        await this.acquireLock('write');
        try {
            if (!this.db) {
                throw new Error('Key store not initialized');
            }
            const transaction = this.db.transaction(['keys'], 'readonly');
            const store = transaction.objectStore('keys');
            const index = store.index('expiration');
            const range = IDBKeyRange.upperBound(Date.now());
            const request = index.openCursor(range);
            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor) {
                    // Delete the expired key
                    this.deleteKeyRecord(cursor.value.id);
                    cursor.continue();
                }
            };
        }
        finally {
            // Release the lock
            await this.releaseLock();
        }
    }
    /**
     * Enable or disable memory protection
     */
    setMemoryProtection(enabled) {
        this.memoryProtection = enabled;
    }
    /**
     * Set the key expiration time
     */
    setKeyExpirationTime(milliseconds) {
        this.keyExpirationTime = milliseconds;
    }
    /**
     * Stores a key with thread safety
     *
     * @param key - The key to store
     * @returns Promise resolving when the key is stored
     */
    async storeKey(key) {
        return this.withLock(`key:${key.id}`, async () => {
            // In a real implementation, this would store to IndexedDB
            // For testing, we're just simulating the operation
            await new Promise(resolve => setTimeout(resolve, 10));
            console.log(`Key ${key.id} stored`);
        });
    }
    /**
     * Retrieves a key with thread safety
     *
     * @param keyId - ID of the key to retrieve
     * @returns Promise resolving to the key, or null if not found
     */
    async getKey(keyId) {
        return this.withLock(`key:${keyId}`, async () => {
            // In a real implementation, this would retrieve from IndexedDB
            // For testing, we're just simulating the operation
            await new Promise(resolve => setTimeout(resolve, 10));
            // Return a mock key
            return {
                id: keyId,
                publicKey: new ArrayBuffer(32),
                algorithm: 'RSA-OAEP',
                created: Date.now()
            };
        }, { mode: 'shared' }); // Use shared lock for reads
    }
    /**
     * Deletes a key with thread safety
     *
     * @param keyId - ID of the key to delete
     * @returns Promise resolving to true if deleted, false if not found
     */
    async deleteKey(keyId) {
        return this.withLock(`key:${keyId}`, async () => {
            // In a real implementation, this would delete from IndexedDB
            // For testing, we're just simulating the operation
            await new Promise(resolve => setTimeout(resolve, 10));
            return true;
        });
    }
    /**
     * Lists all keys with thread safety
     *
     * @returns Promise resolving to an array of key IDs
     */
    async listKeys() {
        return this.withLock('keylist', async () => {
            // In a real implementation, this would query IndexedDB
            // For testing, we're just simulating the operation
            await new Promise(resolve => setTimeout(resolve, 10));
            return ['key1', 'key2', 'key3'];
        }, { mode: 'shared' }); // Use shared lock for reads
    }
    /**
     * Rotates a key with thread safety
     *
     * @param keyId - ID of the key to rotate
     * @returns Promise resolving to the new key
     */
    async rotateKey(keyId) {
        return this.withLock(`key:${keyId}`, async () => {
            // Get the old key
            const oldKey = await this.getKey(keyId);
            if (!oldKey) {
                throw new Error(`Key ${keyId} not found`);
            }
            // Create a new key
            const newKey = {
                id: keyId,
                publicKey: new ArrayBuffer(32),
                algorithm: oldKey.algorithm,
                created: Date.now()
            };
            // Store the new key
            await this.storeKey(newKey);
            return newKey;
        });
    }
}
exports.KeyStore = KeyStore;
