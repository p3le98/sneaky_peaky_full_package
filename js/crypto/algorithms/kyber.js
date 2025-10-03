"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Kyber = void 0;

const { createKyber } = require('@open-quantum-safe/kyber');

/**
 * Kyber Post-Quantum Key Encapsulation Mechanism
 * 
 * Wrapper around @open-quantum-safe/kyber implementing:
 * - Kyber-1024 (highest security level)
 * - Proper error handling and fallbacks
 * - Initialization checks
 * - Memory cleanup
 */
class Kyber {
    constructor(keySize = Kyber.KEY_SIZES.KYBER_1024) {
        this.keySize = keySize;
        this.initialized = false;
        this.kyber = null;
    }

    /**
     * Initialize Kyber with proper error handling
     */
    async initialize() {
        try {
            // Initialize with highest security level (Kyber-1024)
            this.kyber = await createKyber('kyber1024');
            this.initialized = true;
        } catch (error) {
            console.error('Failed to initialize Kyber:', error);
            throw new Error('Kyber initialization failed: ' + error.message);
        }
    }

    /**
     * Generate a new key pair
     */
    async generateKeyPair() {
        if (!this.initialized) {
            throw new Error('Kyber not initialized');
        }

        try {
            const { publicKey, privateKey } = await this.kyber.keyPair();
            return { publicKey, privateKey };
        } catch (error) {
            console.error('Key pair generation failed:', error);
            throw new Error('Key pair generation failed: ' + error.message);
        }
    }

    /**
     * Encapsulate a shared secret using public key
     */
    async encapsulate(publicKey) {
        if (!this.initialized) {
            throw new Error('Kyber not initialized');
        }

        try {
            const { sharedSecret, ciphertext } = await this.kyber.encapsulate(publicKey);
            return { sharedSecret, ciphertext };
        } catch (error) {
            console.error('Encapsulation failed:', error);
            throw new Error('Encapsulation failed: ' + error.message);
        }
    }

    /**
     * Decapsulate a shared secret using private key
     */
    async decapsulate(ciphertext, privateKey) {
        if (!this.initialized) {
            throw new Error('Kyber not initialized');
        }

        try {
            const sharedSecret = await this.kyber.decapsulate(ciphertext, privateKey);
            return sharedSecret;
        } catch (error) {
            console.error('Decapsulation failed:', error);
            throw new Error('Decapsulation failed: ' + error.message);
        }
    }

    /**
     * Clean up resources
     */
    async destroy() {
        this.initialized = false;
        this.kyber = null;
    }
}

// Kyber security levels
Kyber.KEY_SIZES = {
    KYBER_512: 512,  // Not recommended for production
    KYBER_768: 768,  // NIST PQC Level 3
    KYBER_1024: 1024 // NIST PQC Level 5 (highest security)
};

// Kyber-1024 sizes in bytes
Kyber.PUBLIC_KEY_SIZE = 1568;
Kyber.PRIVATE_KEY_SIZE = 3168;
Kyber.CIPHERTEXT_SIZE = 1568;
Kyber.SHARED_SECRET_SIZE = 32;

exports.default = Kyber; 