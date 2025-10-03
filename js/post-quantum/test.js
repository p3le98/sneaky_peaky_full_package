"use strict";
/**
 * Post-Quantum Test Module
 *
 * This module provides test functionality to verify the correctness and
 * security of the post-quantum cryptographic implementation.
 *
 * Implementation details:
 * - Key generation tests
 * - Encryption/decryption tests
 * - Signature tests
 * - Performance tests
 * - Security tests
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PostQuantumTest = void 0;
const hybrid_encryption_1 = require("./hybrid-encryption");
const benchmark_1 = require("./benchmark");
/**
 * PostQuantumTest class
 *
 * Implements test functionality to verify the post-quantum cryptographic
 * implementation.
 */
class PostQuantumTest {
    /**
     * Initialize the test
     *
     * @param config Test configuration
     */
    constructor(config = {
        iterations: 100,
        keySizes: [2048, 3072, 4096],
        messageSizes: [1024, 4096, 16384],
        useWasm: true,
        useSimd: true,
        benchmark: true
    }) {
        this.config = config;
        this.pqEncryption = new hybrid_encryption_1.PostQuantumHybridEncryption();
        this.benchmark = new benchmark_1.PostQuantumBenchmark(config);
    }
    /**
     * Initialize the test
     *
     * @returns Promise that resolves when initialization is complete
     */
    async initialize() {
        try {
            await this.pqEncryption.initialize({
                useWasm: this.config.useWasm,
                pqOnly: false,
                benchmark: this.config.benchmark
            });
            if (this.config.benchmark) {
                await this.benchmark.initialize();
            }
            console.log('Test initialized');
        }
        catch (error) {
            console.error('Failed to initialize test:', error);
            throw error;
        }
    }
    /**
     * Run the tests
     *
     * @returns Promise that resolves when all tests are complete
     */
    async run() {
        try {
            // Run key generation tests
            await this.testKeyGeneration();
            // Run encryption/decryption tests
            await this.testEncryptionDecryption();
            // Run signature tests
            await this.testSignatures();
            // Run performance tests if enabled
            if (this.config.benchmark) {
                await this.testPerformance();
            }
            console.log('All tests completed successfully');
        }
        catch (error) {
            console.error('Test failed:', error);
            throw error;
        }
    }
    /**
     * Test key generation
     *
     * @returns Promise that resolves when the test is complete
     */
    async testKeyGeneration() {
        console.log('Testing key generation...');
        try {
            // Generate multiple key pairs
            for (let i = 0; i < this.config.iterations; i++) {
                const keyPair = await this.pqEncryption.generateKeyPair();
                // Verify key sizes
                if (keyPair.publicKey.length !== 64) {
                    throw new Error(`Invalid public key size: ${keyPair.publicKey.length}`);
                }
                if (keyPair.secretKey.length !== 64) {
                    throw new Error(`Invalid secret key size: ${keyPair.secretKey.length}`);
                }
                if (keyPair.pqPublicKey.length !== 32) {
                    throw new Error(`Invalid post-quantum public key size: ${keyPair.pqPublicKey.length}`);
                }
                if (keyPair.pqSecretKey.length !== 32) {
                    throw new Error(`Invalid post-quantum secret key size: ${keyPair.pqSecretKey.length}`);
                }
                // Verify key uniqueness
                const publicKeyStr = Array.from(keyPair.publicKey).join(',');
                const secretKeyStr = Array.from(keyPair.secretKey).join(',');
                if (publicKeyStr === secretKeyStr) {
                    throw new Error('Public and secret keys are identical');
                }
            }
            console.log('Key generation tests passed');
        }
        catch (error) {
            console.error('Key generation test failed:', error);
            throw error;
        }
    }
    /**
     * Test encryption and decryption
     *
     * @returns Promise that resolves when the test is complete
     */
    async testEncryptionDecryption() {
        console.log('Testing encryption and decryption...');
        try {
            // Generate a key pair
            const keyPair = await this.pqEncryption.generateKeyPair();
            // Test with different message sizes
            for (const messageSize of this.config.messageSizes) {
                // Generate a random message
                const message = new Uint8Array(messageSize);
                crypto.getRandomValues(message);
                // Encrypt the message
                const encrypted = await this.pqEncryption.encrypt(message, keyPair.publicKey);
                // Verify encryption
                if (encrypted.length <= message.length) {
                    throw new Error('Encrypted message is not longer than original message');
                }
                // Decrypt the message
                const decrypted = await this.pqEncryption.decrypt(encrypted, keyPair.secretKey);
                // Verify decryption
                if (decrypted.length !== message.length) {
                    throw new Error(`Decrypted message size mismatch: ${decrypted.length} !== ${message.length}`);
                }
                for (let i = 0; i < message.length; i++) {
                    if (decrypted[i] !== message[i]) {
                        throw new Error(`Decryption mismatch at byte ${i}`);
                    }
                }
            }
            console.log('Encryption and decryption tests passed');
        }
        catch (error) {
            console.error('Encryption and decryption test failed:', error);
            throw error;
        }
    }
    /**
     * Test signatures
     *
     * @returns Promise that resolves when the test is complete
     */
    async testSignatures() {
        console.log('Testing signatures...');
        try {
            // Generate a key pair
            const keyPair = await this.pqEncryption.generateKeyPair();
            // Test with different message sizes
            for (const messageSize of this.config.messageSizes) {
                // Generate a random message
                const message = new Uint8Array(messageSize);
                crypto.getRandomValues(message);
                // Sign the message
                const signature = await this.pqEncryption.sign(message, keyPair.secretKey);
                // Verify signature
                if (signature.length < 64) {
                    throw new Error(`Invalid signature size: ${signature.length}`);
                }
                // Verify the signature
                const isValid = await this.pqEncryption.verify(message, signature, keyPair.publicKey);
                if (!isValid) {
                    throw new Error('Signature verification failed');
                }
                // Test signature tampering
                const tamperedMessage = new Uint8Array(messageSize);
                crypto.getRandomValues(tamperedMessage);
                const isTamperedValid = await this.pqEncryption.verify(tamperedMessage, signature, keyPair.publicKey);
                if (isTamperedValid) {
                    throw new Error('Tampered message passed verification');
                }
                // Test signature tampering
                const tamperedSignature = new Uint8Array(signature.length);
                crypto.getRandomValues(tamperedSignature);
                const isTamperedSignatureValid = await this.pqEncryption.verify(message, tamperedSignature, keyPair.publicKey);
                if (isTamperedSignatureValid) {
                    throw new Error('Tampered signature passed verification');
                }
            }
            console.log('Signature tests passed');
        }
        catch (error) {
            console.error('Signature test failed:', error);
            throw error;
        }
    }
    /**
     * Test performance
     *
     * @returns Promise that resolves when the test is complete
     */
    async testPerformance() {
        console.log('Testing performance...');
        try {
            // Run the benchmark
            const results = await this.benchmark.run();
            // Generate the benchmark report
            const report = this.benchmark.generateReport(results);
            // Log the report
            console.log(report);
            console.log('Performance tests completed');
        }
        catch (error) {
            console.error('Performance test failed:', error);
            throw error;
        }
    }
    /**
     * Clean up resources
     */
    cleanup() {
        this.pqEncryption.cleanup();
        if (this.config.benchmark) {
            this.benchmark.cleanup();
        }
    }
}
exports.PostQuantumTest = PostQuantumTest;
