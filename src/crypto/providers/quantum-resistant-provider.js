"use strict";
/**
 * @fileoverview Quantum-Resistant Crypto Provider
 * Implementation using WebCrypto API and CRYSTALS-Kyber for key exchange
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.QuantumResistantProvider = void 0;
const pqc_1 = require("../pqc");
const crypto_core_1 = require("../crypto-core");
const errors_1 = require("../errors");
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();
/**
 * Quantum-resistant crypto provider using Kyber for key exchange
 */
class QuantumResistantProvider {
    constructor() {
        this.name = 'quantum-resistant';
        this.version = '1.0.0';
        this.kyberHybrid = new pqc_1.KyberX448Hybrid();
    }
    /**
     * Generate a key pair for the quantum-resistant Diffie-Hellman ratchet (legacy, maps to PQC)
     */
    async generateKeyPair() {
        try {
            const keys = await this.kyberHybrid.generate();
            const serializedPublicKey = textEncoder.encode(JSON.stringify(keys.pqcPublicKey));
            const serializedPrivateKey = textEncoder.encode(JSON.stringify(keys.pqcPrivateKey));
            return {
                publicKey: serializedPublicKey,
                privateKey: serializedPrivateKey
            };
        }
        catch (error) {
            throw new errors_1.QuantumResistanceError('Failed to generate quantum-resistant key pair (via DH compat)', error);
        }
    }
    /**
     * Generate a key pair for PQC KEM operations.
     */
    async generatePqcKeyPair() {
        try {
            const keys = await this.kyberHybrid.generate(); // Returns { pqcPublicKey: PqcHybridPublicKey, pqcPrivateKey: PqcHybridPrivateKey }
            // Assuming PqcHybridPublicKey and PqcHybridPrivateKey are objects that need JSON stringification
            // to be stored as single Uint8Array, consistent with generateKeyPair.
            const serializedPqcPublicKey = textEncoder.encode(JSON.stringify(keys.pqcPublicKey));
            const serializedPqcPrivateKey = textEncoder.encode(JSON.stringify(keys.pqcPrivateKey));
            return {
                pqcPublicKey: serializedPqcPublicKey,
                pqcPrivateKey: serializedPqcPrivateKey
            };
        }
        catch (error) {
            throw new errors_1.QuantumResistanceError('Failed to generate PQC key pair', error);
        }
    }
    /**
     * Calculate a shared secret from a private key and a public key using Kyber
     * Note: For Kyber, we don't directly calculate shared secrets like in DH.
     * Instead, we derive a shared secret from our existing keys.
     */
    async calculateSharedSecret(privateKey, publicKey) {
        // This DH-style method is not directly compatible with KEMs.
        // KEMs require encapsulate/decapsulate steps which have side effects (ciphertext).
        // Higher-level logic (e.g., RatchetSessionManager) should use dedicated KEM methods.
        throw new errors_1.UnsupportedOperationError('calculateSharedSecret is not suitable for PQC KEM provider. Use encapsulate/decapsulate.');
    }
    async encapsulate(peerPublicKeyBytes) {
        try {
            const peerPublicKey = JSON.parse(textDecoder.decode(peerPublicKeyBytes));
            const result = await this.kyberHybrid.encapsulate(peerPublicKey);
            // Serialize encapsulatedData for transmission/storage if needed by the interface
            const encapsulatedDataBytes = textEncoder.encode(JSON.stringify(result.encapsulatedData));
            return { sharedSecret: result.sharedSecret, encapsulatedDataBytes };
        }
        catch (error) {
            throw new errors_1.KeyExchangeError('PQC KEM encapsulation failed', error);
        }
    }
    async decapsulate(encapsulatedDataBytes, ownPrivateKeyBytes) {
        try {
            const encapsulatedData = JSON.parse(textDecoder.decode(encapsulatedDataBytes));
            const ownPrivateKey = JSON.parse(textDecoder.decode(ownPrivateKeyBytes));
            return await this.kyberHybrid.decapsulate(encapsulatedData, ownPrivateKey);
        }
        catch (error) {
            throw new errors_1.KeyExchangeError('PQC KEM decapsulation failed', error);
        }
    }
    /**
     * Derive a key from input key material using quantum-resistant parameters
     */
    async deriveKey(keyMaterial, salt, info) {
        try {
            // Use SHA-512 for post-quantum security
            // Still leverage the shared CryptoCore with quantum-safe prefixed info
            return await crypto_core_1.CryptoCore.deriveKey(keyMaterial, salt, `quantum-${info}`);
        }
        catch (error) {
            throw new errors_1.KeyDerivationError('Failed to derive quantum-resistant key', error);
        }
    }
    /**
     * Encrypt a message using a key with quantum-resistant parameters
     */
    async encrypt(key, plaintext) {
        try {
            // Use the Kyber implementation directly for encryption
            return await this.kyberHybrid.encrypt(plaintext, key);
        }
        catch (error) {
            throw new errors_1.EncryptionError('Failed to encrypt with quantum-resistant algorithm', error);
        }
    }
    /**
     * Decrypt a message using a key with quantum-resistant parameters
     */
    async decrypt(key, ciphertext) {
        try {
            return await this.kyberHybrid.decrypt(ciphertext, key);
        }
        catch (error) {
            throw new errors_1.DecryptionError('Failed to decrypt with quantum-resistant algorithm', error);
        }
    }
    /**
     * Calculate a message authentication code using quantum-resistant parameters
     */
    async calculateMAC(key, message) {
        try {
            return await crypto_core_1.CryptoCore.calculateMAC(key, message);
        }
        catch (error) {
            throw new errors_1.EncryptionError('Failed to calculate quantum-resistant MAC', error);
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
            console.warn('Quantum-resistant MAC verification failed:', error);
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
exports.QuantumResistantProvider = QuantumResistantProvider;
