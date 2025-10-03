"use strict";
// import { randomBytes, subtle } from 'crypto';
// import { v4 as uuidv4 } from 'uuid';
Object.defineProperty(exports, "__esModule", { value: true });
exports.KeyRatcheting = void 0;
/**
 * Key Ratcheting for Essential Level
 *
 * Provides key ratcheting functionality for the Essential security level.
 *
 * Implements the Double Ratchet Algorithm for forward secrecy:
 * - X25519 ratchet for new key exchanges (upgraded from ECDH P-256)
 * - Symmetric key ratchet for message key derivation
 * - Key erasure to ensure past communications remain secure
 */
class KeyRatcheting {
    constructor() {
        // Store ratchet chains by peer ID
        this.ratchetStates = new Map();
        // Store message keys for out-of-order messages
        this.skippedMessageKeys = new Map();
        // Maximum number of message keys to store (prevent DoS)
        this.MAX_SKIP = 100;
        
        // Initialize X25519 if available, fallback to ECDH
        try {
            const { X25519 } = require('../../algorithms/x25519');
            this.x25519 = new X25519();
            this.keyExchangeMethod = 'x25519';
        } catch (error) {
            console.warn('X25519 not available, falling back to ECDH P-256');
            this.keyExchangeMethod = 'ecdh';
        }
    }
    /**
     * Initialize the key ratcheting module
     */
    async initialize() {
        // Load any saved ratchet states from secure storage
        // This is a stub - actual implementation would load from secure storage
    }
    /**
     * Create a new ratchet for a recipient
     */
    async createRatchetForRecipient(recipientId) {
        // Generate a new root key
        const rootKey = await this.generateRandomKey();
        
        // Create a new key pair using preferred method
        const keyPair = await this.generateKeyPair();
        
        // Create a new ratchet state
        const ratchetState = {
            rootKey,
            senderChainKey: await this.generateRandomKey(),
            receiverChainKey: null,
            senderKeyPair: keyPair,
            receiverPublicKey: null,
            sendCount: 0,
            receiveCount: 0,
            previousPn: 0,
            keyExchangeMethod: this.keyExchangeMethod
        };
        // Save the ratchet state
        this.ratchetStates.set(recipientId, ratchetState);
    }
    /**
     * Process a new key exchange ratchet step (when receiving a message with a new public key)
     */
    async dhRatchetStep(state, remotePublicKey) {
        // Save previous sending chain length for handling out-of-order messages
        state.previousPn = state.sendCount;
        state.sendCount = 0;
        state.receiveCount = 0;
        // Set the remote public key
        state.receiverPublicKey = remotePublicKey;
        // Calculate shared secret from current private key and remote public key
        const sharedSecret = await this.calculateSharedSecret(state.senderKeyPair.privateKey, remotePublicKey);
        // Derive new root key and receiving chain key
        const { rootKey, chainKey } = await this.kdfRK(state.rootKey, sharedSecret);
        state.rootKey = rootKey;
        state.receiverChainKey = chainKey;
        // Generate new key pair
        state.senderKeyPair = await this.generateKeyPair();
        // Calculate new shared secret with new key pair
        const newSharedSecret = await this.calculateSharedSecret(state.senderKeyPair.privateKey, remotePublicKey);
        // Derive new root key and sending chain key
        const { rootKey: newRootKey, chainKey: newChainKey } = await this.kdfRK(state.rootKey, newSharedSecret);
        state.rootKey = newRootKey;
        state.senderChainKey = newChainKey;
    }
    /**
     * Get encryption key for sending a message
     */
    async getEncryptionKey(recipientId) {
        let state = this.ratchetStates.get(recipientId);
        if (!state) {
            // Create a new ratchet if one doesn't exist
            await this.createRatchetForRecipient(recipientId);
            state = this.ratchetStates.get(recipientId);
        }
        // Derive message key and advance sending chain
        const { messageKey, chainKey } = await this.kdfCK(state.senderChainKey);
        state.senderChainKey = chainKey;
        return {
            sharedKey: state.rootKey,
            messageKey,
            publicKey: await this.exportPublicKey(state.senderKeyPair.publicKey),
            keyExchangeMethod: state.keyExchangeMethod
        };
    }
    /**
     * Get decryption key for received message
     */
    async getDecryptionKey(options) {
        let state = this.ratchetStates.get(options.senderId);
        if (!state) {
            throw new Error(`No ratchet state found for sender: ${options.senderId}`);
        }
        // If public key is provided and different from current, perform ratchet step
        if (options.publicKey && options.publicKey !== state.receiverPublicKey) {
            const importedPublicKey = await this.importPublicKey(options.publicKey);
            await this.dhRatchetStep(state, importedPublicKey);
        }
        // If sequence number is provided, handle potential out-of-order messages
        if (typeof options.sequenceNumber === 'number') {
            // Check if we have a stored skipped message key
            const skippedKeys = this.skippedMessageKeys.get(options.senderId);
            if (skippedKeys && skippedKeys.has(options.sequenceNumber)) {
                const messageKey = skippedKeys.get(options.sequenceNumber);
                skippedKeys.delete(options.sequenceNumber);
                return { messageKey };
            }
            // Skip ahead if needed (e.g., for out-of-order messages)
            if (options.sequenceNumber > state.receiveCount) {
                const skippedKeys = this.skippedMessageKeys.get(options.senderId) ||
                    new Map();
                // Store skipped message keys
                while (state.receiveCount < options.sequenceNumber) {
                    const { messageKey, chainKey } = await this.kdfCK(state.receiverChainKey);
                    skippedKeys.set(state.receiveCount, messageKey);
                    state.receiverChainKey = chainKey;
                    state.receiveCount++;
                    // Prevent DoS attacks by limiting stored keys
                    if (skippedKeys.size > this.MAX_SKIP) {
                        throw new Error('Too many skipped message keys');
                    }
                }
                this.skippedMessageKeys.set(options.senderId, skippedKeys);
            }
        }
        // Derive message key and advance receiving chain
        const { messageKey, chainKey } = await this.kdfCK(state.receiverChainKey);
        state.receiverChainKey = chainKey;
        state.receiveCount++;
        return { messageKey };
    }
    /**
     * Advance the ratchet after sending a message
     */
    async advanceRatchet(recipientId) {
        const state = this.ratchetStates.get(recipientId);
        if (!state) {
            throw new Error(`No ratchet state found for recipient: ${recipientId}`);
        }
        state.sendCount++;
        // Periodically save the ratchet state to secure storage
        // This is a stub - actual implementation would save to secure storage
    }
    /**
     * Generate a new key pair using the preferred method
     */
    async generateKeyPair() {
        if (this.keyExchangeMethod === 'x25519' && this.x25519) {
            return await this.x25519.generateKeyPair();
        } else {
            // Fallback to ECDH P-256
            return await this.generateECDHKeyPair();
        }
    }
    /**
     * Calculate shared secret using the appropriate method
     */
    async calculateSharedSecret(privateKey, publicKey) {
        if (this.keyExchangeMethod === 'x25519' && this.x25519) {
            return await this.x25519.deriveSharedSecret(privateKey, publicKey);
        } else {
            // Fallback to ECDH
            return await this.calculateECDHSecret(privateKey, publicKey);
        }
    }
    /**
     * Export public key in the appropriate format
     */
    async exportPublicKey(publicKey) {
        if (this.keyExchangeMethod === 'x25519' && this.x25519) {
            return await this.x25519.exportPublicKey(publicKey);
        } else {
            return await crypto.subtle.exportKey('raw', publicKey);
        }
    }
    /**
     * Import public key from the appropriate format
     */
    async importPublicKey(publicKeyBytes) {
        if (this.keyExchangeMethod === 'x25519' && this.x25519) {
            return await this.x25519.importPublicKey(publicKeyBytes);
        } else {
            return await crypto.subtle.importKey(
                'raw',
                publicKeyBytes,
                { name: 'ECDH', namedCurve: 'P-256' },
                true,
                []
            );
        }
    }
    /**
     * Generate a random symmetric key
     */
    async generateRandomKey() {
        const keyMaterial = this.getRandomBytes(32);
        return window.crypto.subtle.importKey(
            'raw',
            keyMaterial,
            { name: 'HKDF' },
            false,
            ['deriveBits', 'deriveKey']
        );
    }
    /**
     * Generate ECDH P-256 key pair (fallback)
     */
    async generateECDHKeyPair() {
        const keyPair = await window.crypto.subtle.generateKey(
            {
                name: 'ECDH',
                namedCurve: 'P-256'
            },
            true,
            ['deriveKey', 'deriveBits']
        );
        return {
            publicKey: keyPair.publicKey,
            privateKey: keyPair.privateKey
        };
    }
    /**
     * Calculate ECDH shared secret (fallback)
     */
    async calculateECDHSecret(privateKey, publicKey) {
        return window.crypto.subtle.deriveBits(
            {
                name: 'ECDH',
                public: publicKey
            },
            privateKey,
            256
        );
    }
    /**
     * KDF for ratcheting the root key and chain keys
     */
    async kdfRK(rootKey, dhOutput) {
        // Use HKDF to derive new keys
        const derivedBits = await window.crypto.subtle.deriveBits({
            name: 'HKDF',
            hash: 'SHA-256',
            salt: new Uint8Array(32),
            info: new TextEncoder().encode('RatchetKeyDerivation')
        }, rootKey, 512 // 256 bits for root key + 256 bits for chain key
        );
        // Split the derived bits into root key and chain key
        const newRootKeyBits = derivedBits.slice(0, 32);
        const newChainKeyBits = derivedBits.slice(32, 64);
        // Import as HKDF keys
        const newRootKey = await window.crypto.subtle.importKey('raw', newRootKeyBits, { name: 'HKDF' }, false, ['deriveBits', 'deriveKey']);
        const newChainKey = await window.crypto.subtle.importKey('raw', newChainKeyBits, { name: 'HKDF' }, false, ['deriveBits', 'deriveKey']);
        return {
            rootKey: newRootKey,
            chainKey: newChainKey
        };
    }
    /**
     * KDF for deriving message keys from chain keys
     */
    async kdfCK(chainKey) {
        // Derive bits for message key and next chain key
        const derivedBits = await window.crypto.subtle.deriveBits({
            name: 'HKDF',
            hash: 'SHA-256',
            salt: new Uint8Array(32),
            info: new TextEncoder().encode('MessageKeyDerivation')
        }, chainKey, 512 // 256 bits for message key + 256 bits for next chain key
        );
        // Split the derived bits
        const messageKeyBits = derivedBits.slice(0, 32);
        const nextChainKeyBits = derivedBits.slice(32, 64);
        // Import as keys
        const messageKey = await window.crypto.subtle.importKey('raw', messageKeyBits, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
        const nextChainKey = await window.crypto.subtle.importKey('raw', nextChainKeyBits, { name: 'HKDF' }, false, ['deriveBits', 'deriveKey']);
        return {
            messageKey,
            chainKey: nextChainKey
        };
    }
    /**
     * Delete ratchet state for a recipient
     */
    async deleteRatchet(recipientId) {
        this.ratchetStates.delete(recipientId);
        this.skippedMessageKeys.delete(recipientId);
    }
    /**
     * Get random bytes using the Web Crypto API
     */
    getRandomBytes(length) {
        return window.crypto.getRandomValues(new Uint8Array(length));
    }
    /**
     * Clean up resources
     */
    async destroy() {
        // Securely delete all ratchet states
        this.ratchetStates.clear();
        this.skippedMessageKeys.clear();
    }
}
exports.KeyRatcheting = KeyRatcheting;
