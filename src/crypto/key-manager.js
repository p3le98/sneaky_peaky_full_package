"use strict";
/**
 * @fileoverview Secure Key Management
 * Handles key lifecycle, storage, and secure deletion
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.KeyManager = exports.KeyType = void 0;
/**
 * Key types managed by the key manager
 */
var KeyType;
(function (KeyType) {
    KeyType["ROOT"] = "root";
    KeyType["CHAIN"] = "chain";
    KeyType["MESSAGE"] = "message";
    KeyType["RATCHET"] = "ratchet";
    KeyType["SESSION"] = "session";
    KeyType["IDENTITY"] = "identity";
    KeyType["PQC_PUBLIC_IDENTITY"] = "pqc_public_identity";
    KeyType["PQC_PRIVATE_IDENTITY"] = "pqc_private_identity";
    KeyType["DID_ED25519_PUBLIC_KEY"] = "did_ed25519_public_key";
    KeyType["DID_ED25519_PRIVATE_KEY"] = "did_ed25519_private_key";
})(KeyType = exports.KeyType || (exports.KeyType = {}));
/**
 * Default options for keys
 */
const DEFAULT_KEY_OPTIONS = {
    lifetime: 30 * 24 * 60 * 60 * 1000,
    maxUses: undefined,
    keyLength: 32
};
/**
 * Secure key manager for handling key lifecycle
 */
class KeyManager {
    constructor(storage, cryptoProvider) {
        this.keyMetadata = new Map();
        this.pendingDeletions = new Set();
        this.storage = storage;
        this.cryptoProvider = cryptoProvider;
        // Schedule periodic cleanup
        setInterval(() => this.cleanupExpiredKeys(), 60 * 60 * 1000); // Every hour
    }
    /**
     * Create a new key
     */
    async createKey(options) {
        const fullOptions = { ...DEFAULT_KEY_OPTIONS, ...options };
        // Generate random key
        const keyData = this.cryptoProvider.getRandomBytes(fullOptions.keyLength);
        // Create metadata
        const keyId = crypto.randomUUID();
        const metadata = {
            type: fullOptions.type,
            createdAt: Date.now(),
            expiresAt: fullOptions.lifetime ? Date.now() + fullOptions.lifetime : null,
            uses: 0,
            maxUses: fullOptions.maxUses !== undefined ? fullOptions.maxUses : null,
            keyId,
            version: 1
        };
        // Store the key
        const storageKey = `key:${keyId}`;
        const handle = await this.storage.storeKey(keyData, fullOptions.lifetime);
        // Store metadata separately
        await this.storage.storeKey(new TextEncoder().encode(JSON.stringify(metadata)), fullOptions.lifetime);
        // Keep track in memory
        this.keyMetadata.set(keyId, metadata);
        return keyId;
    }
    /**
     * Retrieve a key by ID
     */
    async getKey(keyId) {
        let metadata = this.keyMetadata.get(keyId);
        if (!metadata) {
            // Try to load metadata from storage
            const storedMetadata = await this.storage.retrieveKey(`meta:${keyId}`);
            if (!storedMetadata) {
                return null;
            }
            try {
                const parsed = JSON.parse(new TextDecoder().decode(storedMetadata));
                this.keyMetadata.set(keyId, parsed);
                metadata = parsed;
            }
            catch (error) {
                console.error('Failed to parse key metadata:', error);
                return null;
            }
        }
        // Check if key is expired
        if (metadata && metadata.expiresAt && metadata.expiresAt < Date.now()) {
            await this.deleteKey(keyId);
            return null;
        }
        // Check if key has exceeded max uses
        if (metadata && metadata.maxUses && metadata.uses >= metadata.maxUses) {
            await this.deleteKey(keyId);
            return null;
        }
        // Retrieve the key
        const key = await this.storage.retrieveKey(`key:${keyId}`);
        if (key && metadata) {
            // Update usage count
            metadata.uses++;
            await this.storage.storeKey(new TextEncoder().encode(JSON.stringify(metadata)), metadata.expiresAt ? metadata.expiresAt - Date.now() : undefined);
        }
        return key;
    }
    /**
     * Delete a key by ID
     */
    async deleteKey(keyId) {
        // Add to pending deletions
        this.pendingDeletions.add(keyId);
        // Remove metadata
        this.keyMetadata.delete(keyId);
        // Delete from storage
        await this.storage.deleteKey(`key:${keyId}`);
        await this.storage.deleteKey(`meta:${keyId}`);
        // Remove from pending deletions
        this.pendingDeletions.delete(keyId);
    }
    /**
     * Rotate a key
     */
    async rotateKey(keyId) {
        const metadata = this.keyMetadata.get(keyId);
        if (!metadata) {
            throw new Error(`Key not found: ${keyId}`);
        }
        // Create a new key with the same options
        const newKeyId = await this.createKey({
            type: metadata.type,
            lifetime: metadata.expiresAt ? metadata.expiresAt - Date.now() : undefined,
            maxUses: metadata.maxUses !== null ? metadata.maxUses : undefined,
            keyLength: 32
        });
        // Schedule the old key for deletion
        setTimeout(() => this.deleteKey(keyId), 24 * 60 * 60 * 1000); // 24 hours
        return newKeyId;
    }
    /**
     * Clean up expired keys
     */
    async cleanupExpiredKeys() {
        const now = Date.now();
        // Check all keys in memory
        for (const [keyId, metadata] of this.keyMetadata.entries()) {
            if (metadata.expiresAt && metadata.expiresAt < now) {
                await this.deleteKey(keyId);
            }
        }
    }
    /**
     * Derive a new key from an existing key
     */
    async deriveKey(sourceKeyId, salt, info, options) {
        const sourceKey = await this.getKey(sourceKeyId);
        if (!sourceKey) {
            throw new Error(`Source key not found: ${sourceKeyId}`);
        }
        // Derive a new key
        const derivedKeyData = await this.cryptoProvider.deriveKey(sourceKey, salt, info);
        // Create metadata
        const keyId = crypto.randomUUID();
        const metadata = {
            type: options.type,
            createdAt: Date.now(),
            expiresAt: options.lifetime ? Date.now() + options.lifetime : null,
            uses: 0,
            maxUses: options.maxUses !== undefined ? options.maxUses : null,
            keyId,
            version: 1
        };
        // Store the key
        await this.storage.storeKey(derivedKeyData, options.lifetime);
        // Store metadata
        await this.storage.storeKey(new TextEncoder().encode(JSON.stringify(metadata)), options.lifetime);
        // Keep track in memory
        this.keyMetadata.set(keyId, metadata);
        return keyId;
    }
    /**
     * Import an existing key and store it with metadata.
     * @param keyData The raw key data.
     * @param options Options for the key (type, lifetime, etc.).
     * @param keyIdPrefix Optional prefix for generating the key ID.
     * @returns The generated key ID for the imported key.
     */
    async importKey(keyData, options, keyIdPrefix) {
        const fullOptions = { ...DEFAULT_KEY_OPTIONS, ...options };
        // Generate keyId. If prefix is provided, use it.
        const baseId = crypto.randomUUID();
        const keyId = keyIdPrefix ? `${keyIdPrefix}:${baseId}` : baseId;
        const metadata = {
            type: fullOptions.type,
            createdAt: Date.now(),
            expiresAt: fullOptions.lifetime ? Date.now() + fullOptions.lifetime : null,
            uses: 0,
            maxUses: fullOptions.maxUses !== undefined ? fullOptions.maxUses : null,
            keyId: keyId,
            version: 1
        };
        // Store the actual key data
        // The storageKey for the data itself, e.g., key:the-actual-uuid
        const dataStorageKey = `key:${keyId}`;
        await this.storage.storeKey(keyData, fullOptions.lifetime);
        // Store metadata separately, e.g., meta:the-actual-uuid
        const metadataStorageKey = `meta:${keyId}`;
        await this.storage.storeKey(new TextEncoder().encode(JSON.stringify(metadata)), fullOptions.lifetime);
        this.keyMetadata.set(keyId, metadata); // Cache metadata in memory
        return keyId;
    }
    /**
     * Generates and stores PQC identity key pairs (public and private).
     * @param userId Identifier for the user (used in key ID generation).
     * @returns Object containing IDs for the stored PQC public and private keys.
     */
    async generateAndStorePqcIdentityKeys(userId) {
        if (!('generatePqcKeyPair' in this.cryptoProvider && typeof this.cryptoProvider.generatePqcKeyPair === 'function')) {
            throw new Error('CryptoProvider does not support generatePqcKeyPair');
        }
        const pqcKeyPair = await this.cryptoProvider.generatePqcKeyPair();
        const pubKeyOptions = { type: KeyType.PQC_PUBLIC_IDENTITY, lifetime: undefined }; // No expiry for identity keys
        const pqcPublicKeyId = await this.importKey(pqcKeyPair.pqcPublicKey, pubKeyOptions, `pqc-pub-id-${userId}`);
        const privKeyOptions = { type: KeyType.PQC_PRIVATE_IDENTITY, lifetime: undefined }; // No expiry for identity keys
        // Private keys should be stored with maximum security if SecureStorage supports sensitivity levels.
        const pqcPrivateKeyId = await this.importKey(pqcKeyPair.pqcPrivateKey, privKeyOptions, `pqc-priv-id-${userId}`);
        return { pqcPublicKeyId, pqcPrivateKeyId };
    }
    /**
     * Retrieves the user's own PQC private key by its ID.
     * @param keyId The ID of the PQC private key.
     * @returns The PQC private key data or null if not found/invalid.
     */
    async getOwnPqcPrivateKeyById(keyId) {
        const keyData = await this.getKey(keyId);
        if (!keyData)
            return null;
        // Optionally, add a check here for metadata.type === KeyType.PQC_PRIVATE_IDENTITY
        const metadata = this.keyMetadata.get(keyId);
        if (metadata && metadata.type !== KeyType.PQC_PRIVATE_IDENTITY) {
            console.warn(`Retrieved key ${keyId} is not of type PQC_PRIVATE_IDENTITY.`);
            // Depending on policy, could return null or throw.
            return null;
        }
        return keyData;
    }
    /**
     * Stores a peer's PQC public key using a deterministic ID based on peerId.
     * @param peerId Identifier for the peer.
     * @param pqcPublicKey The peer's PQC public key data.
     * @returns The generated key ID for the stored public key.
     */
    async storePeerPqcPublicKey(peerId, pqcPublicKey) {
        const keyOptions = { type: KeyType.PQC_PUBLIC_IDENTITY, lifetime: undefined }; // No expiry for identity keys
        // Use a deterministic keyId prefix for easy retrieval by peerId
        const keyId = `pqc-pub-peer-${peerId}`;
        // Calling a modified importKey or directly implementing storage logic here.
        // For consistency, let's assume importKey is flexible or we replicate its core logic.
        const fullOptions = { ...DEFAULT_KEY_OPTIONS, ...keyOptions };
        const metadata = {
            type: fullOptions.type,
            createdAt: Date.now(),
            expiresAt: fullOptions.lifetime ? Date.now() + fullOptions.lifetime : null,
            uses: 0,
            maxUses: fullOptions.maxUses !== undefined ? fullOptions.maxUses : null,
            keyId: keyId,
            version: 1
        };
        const dataStorageKey = `key:${keyId}`;
        await this.storage.storeKey(pqcPublicKey, fullOptions.lifetime);
        const metadataStorageKey = `meta:${keyId}`;
        await this.storage.storeKey(new TextEncoder().encode(JSON.stringify(metadata)), fullOptions.lifetime);
        this.keyMetadata.set(keyId, metadata);
        return keyId;
    }
    /**
     * Retrieves a peer's PQC public key by their peer ID.
     * @param peerId The ID of the peer.
     * @returns The PQC public key data or null if not found/invalid.
     */
    async getPeerPqcPublicKeyByPeerId(peerId) {
        const keyId = `pqc-pub-peer-${peerId}`; // Construct the deterministic keyId
        const keyData = await this.getKey(keyId); // getKey also loads metadata into this.keyMetadata if found
        if (!keyData)
            return null;
        let metadata = this.keyMetadata.get(keyId);
        if (!metadata) {
            // If getKey didn't load it (e.g. race condition or cache miss), try to load metadata directly
            const storedMetadataBytes = await this.storage.retrieveKey(`meta:${keyId}`);
            if (storedMetadataBytes) {
                try {
                    metadata = JSON.parse(new TextDecoder().decode(storedMetadataBytes));
                    if (metadata) {
                        this.keyMetadata.set(keyId, metadata); // Re-cache if successfully loaded
                    }
                }
                catch (e) {
                    console.error(`Failed to parse metadata for keyId ${keyId} in getPeerPqcPublicKeyByPeerId:`, e);
                    return null; // Corrupted metadata
                }
            }
            else {
                // This case should ideally not be hit if getKey found data but not metadata, implies inconsistency.
                console.warn(`Data found for key ${keyId} but metadata is missing.`);
                return null;
            }
        }
        if (metadata && metadata.type !== KeyType.PQC_PUBLIC_IDENTITY) {
            console.warn(`Retrieved key for peer ${peerId} (ID: ${keyId}) is not of type PQC_PUBLIC_IDENTITY.`);
            return null;
        }
        return keyData;
    }
    /**
     * Get the local PQC public key ID for the current user (if available)
     */
    async getOwnPqcPublicKeyId() {
        // Find the first keyId in keyMetadata with type PQC_PUBLIC_IDENTITY
        for (const [keyId, metadata] of this.keyMetadata.entries()) {
            if (metadata.type === KeyType.PQC_PUBLIC_IDENTITY) {
                return keyId;
            }
        }
        return null;
    }
    /**
     * Get a peer's PQC public key ID by its bytes (if available)
     */
    async getPeerPqcPublicKeyIdByBytes(peerPqcPublicKeyBytes) {
        // Check all PQC public keys for peers and compare bytes
        for (const [keyId, metadata] of this.keyMetadata.entries()) {
            if (metadata.type === KeyType.PQC_PUBLIC_IDENTITY && keyId.startsWith('pqc-pub-peer-')) {
                const keyData = await this.getKey(keyId);
                if (keyData && Buffer.from(keyData).equals(Buffer.from(peerPqcPublicKeyBytes))) {
                    return keyId;
                }
            }
        }
        return null;
    }
}
exports.KeyManager = KeyManager;
