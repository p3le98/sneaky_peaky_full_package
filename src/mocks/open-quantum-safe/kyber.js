"use strict";
/**
 * Mock implementation of @open-quantum-safe/kyber
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.Kyber = void 0;
class Kyber {
    constructor(keySize = Kyber.KEY_SIZES.KYBER_768) {
        this.keySize = keySize;
    }
    generateKeyPair() {
        // Mock implementation - in a real scenario, these would be properly generated
        const publicKey = new Uint8Array(Kyber.PUBLIC_KEY_SIZE);
        const privateKey = new Uint8Array(Kyber.PRIVATE_KEY_SIZE);
        // Fill with random data for mock purposes
        crypto.getRandomValues(publicKey);
        crypto.getRandomValues(privateKey);
        return { publicKey, privateKey };
    }
    encapsulate(publicKey) {
        // Mock implementation
        const ciphertext = new Uint8Array(Kyber.CIPHERTEXT_SIZE);
        const sharedSecret = new Uint8Array(Kyber.SHARED_SECRET_SIZE);
        // Fill with random data for mock purposes
        crypto.getRandomValues(ciphertext);
        crypto.getRandomValues(sharedSecret);
        return { ciphertext, sharedSecret };
    }
    decapsulate(ciphertext, privateKey) {
        // Mock implementation
        const sharedSecret = new Uint8Array(Kyber.SHARED_SECRET_SIZE);
        // Fill with random data for mock purposes
        crypto.getRandomValues(sharedSecret);
        return sharedSecret;
    }
}
exports.Kyber = Kyber;
Kyber.KEY_SIZES = {
    KYBER_512: 512,
    KYBER_768: 768,
    KYBER_1024: 1024
};
// Kyber-1024 sizes in bytes
Kyber.PUBLIC_KEY_SIZE = 1568;
Kyber.PRIVATE_KEY_SIZE = 3168;
Kyber.CIPHERTEXT_SIZE = 1568;
Kyber.SHARED_SECRET_SIZE = 32;
exports.default = Kyber;
