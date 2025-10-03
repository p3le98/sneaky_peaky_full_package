"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Dilithium = void 0;

const { createDilithium } = require('@open-quantum-safe/dilithium');

/**
 * Dilithium Post-Quantum Digital Signature
 * 
 * Wrapper around @open-quantum-safe/dilithium implementing:
 * - Dilithium-5 (highest security level)
 * - Proper error handling and fallbacks
 * - Initialization checks
 * - Memory cleanup
 */
class Dilithium {
    constructor(keySize = Dilithium.KEY_SIZES.DILITHIUM_5) {
        this.keySize = keySize;
        this.initialized = false;
        this.dilithium = null;
    }

    /**
     * Initialize Dilithium with proper error handling
     */
    async initialize() {
        try {
            // Initialize with highest security level (Dilithium-5)
            this.dilithium = await createDilithium('dilithium5');
            this.initialized = true;
        } catch (error) {
            console.error('Failed to initialize Dilithium:', error);
            throw new Error('Dilithium initialization failed: ' + error.message);
        }
    }

    /**
     * Generate a new key pair
     */
    async generateKeyPair() {
        if (!this.initialized) {
            throw new Error('Dilithium not initialized');
        }

        try {
            const { publicKey, privateKey } = await this.dilithium.keyPair();
            return { publicKey, privateKey };
        } catch (error) {
            console.error('Key pair generation failed:', error);
            throw new Error('Key pair generation failed: ' + error.message);
        }
    }

    /**
     * Sign a message using private key
     */
    async sign(message, privateKey) {
        if (!this.initialized) {
            throw new Error('Dilithium not initialized');
        }

        try {
            const signature = await this.dilithium.sign(message, privateKey);
            return signature;
        } catch (error) {
            console.error('Signing failed:', error);
            throw new Error('Signing failed: ' + error.message);
        }
    }

    /**
     * Verify a signature using public key
     */
    async verify(message, signature, publicKey) {
        if (!this.initialized) {
            throw new Error('Dilithium not initialized');
        }

        try {
            const isValid = await this.dilithium.verify(message, signature, publicKey);
            return isValid;
        } catch (error) {
            console.error('Verification failed:', error);
            throw new Error('Verification failed: ' + error.message);
        }
    }

    /**
     * Clean up resources
     */
    async destroy() {
        this.initialized = false;
        this.dilithium = null;
    }
}

// Dilithium security levels
Dilithium.KEY_SIZES = {
    DILITHIUM_2: 2,  // NIST PQC Level 2
    DILITHIUM_3: 3,  // NIST PQC Level 3
    DILITHIUM_5: 5   // NIST PQC Level 5 (highest security)
};

// Dilithium-5 sizes in bytes
Dilithium.PUBLIC_KEY_SIZE = 2592;
Dilithium.PRIVATE_KEY_SIZE = 4864;
Dilithium.SIGNATURE_SIZE = 4595;

exports.default = Dilithium; 