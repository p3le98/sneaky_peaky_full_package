"use strict";
/**
 * Post-Quantum Benchmark Module
 *
 * This module provides benchmarking functionality to compare the performance
 * of post-quantum cryptographic operations against classical WebCrypto operations.
 *
 * Implementation details:
 * - CRYSTALS-Kyber vs RSA key generation
 * - SPHINCS+ vs ECDSA signatures
 * - Hybrid encryption vs AES-GCM
 * - Performance metrics collection and reporting
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PostQuantumBenchmark = void 0;
const hybrid_encryption_1 = require("./hybrid-encryption");
const pq_wasm_1 = require("./pq-wasm");
/**
 * PostQuantumBenchmark class
 *
 * Implements benchmarking functionality to compare post-quantum and classical
 * cryptographic operations.
 */
class PostQuantumBenchmark {
    /**
     * Initialize the benchmark
     *
     * @param config Benchmark configuration
     */
    constructor(config = {
        iterations: 100,
        keySizes: [2048, 3072, 4096],
        messageSizes: [1024, 4096, 16384],
        useWasm: true,
        useSimd: true
    }) {
        this.config = config;
        this.pqEncryption = new hybrid_encryption_1.PostQuantumHybridEncryption();
        this.wasmLoader = new pq_wasm_1.PQWasmLoader();
        this.wasmWrapper = new pq_wasm_1.PQWasmWrapper();
    }
    /**
     * Initialize the benchmark
     *
     * @returns Promise that resolves when initialization is complete
     */
    async initialize() {
        try {
            await this.pqEncryption.initialize({
                useWasm: this.config.useWasm,
                pqOnly: false,
                benchmark: true
            });
            if (this.config.useWasm) {
                await this.wasmWrapper.initialize();
            }
            console.log('Benchmark initialized');
        }
        catch (error) {
            console.error('Failed to initialize benchmark:', error);
            throw error;
        }
    }
    /**
     * Run the benchmark
     *
     * @returns Promise that resolves with the benchmark results
     */
    async run() {
        const results = {
            kyberKeyGen: [],
            kyberEncaps: [],
            kyberDecaps: [],
            sphincsKeyGen: [],
            sphincsSign: [],
            sphincsVerify: [],
            rsaKeyGen: [],
            rsaEncrypt: [],
            rsaDecrypt: [],
            ecdsaKeyGen: [],
            ecdsaSign: [],
            ecdsaVerify: [],
            aesKeyGen: [],
            aesEncrypt: [],
            aesDecrypt: []
        };
        try {
            // Benchmark Kyber key generation
            for (let i = 0; i < this.config.iterations; i++) {
                const start = performance.now();
                await this.pqEncryption.generateKeyPair();
                const end = performance.now();
                results.kyberKeyGen.push(end - start);
            }
            // Benchmark SPHINCS+ key generation
            for (let i = 0; i < this.config.iterations; i++) {
                const start = performance.now();
                const { publicKey, secretKey } = this.wasmWrapper.sphincsKeyGen();
                const end = performance.now();
                results.sphincsKeyGen.push(end - start);
                // Benchmark SPHINCS+ signing
                const message = new Uint8Array(1024);
                crypto.getRandomValues(message);
                const signStart = performance.now();
                const signature = this.wasmWrapper.sphincsSign(message, secretKey);
                const signEnd = performance.now();
                results.sphincsSign.push(signEnd - signStart);
                // Benchmark SPHINCS+ verification
                const verifyStart = performance.now();
                this.wasmWrapper.sphincsVerify(message, signature, publicKey);
                const verifyEnd = performance.now();
                results.sphincsVerify.push(verifyEnd - verifyStart);
            }
            // Benchmark RSA key generation
            for (const keySize of this.config.keySizes) {
                for (let i = 0; i < this.config.iterations; i++) {
                    const start = performance.now();
                    const keyPair = await crypto.subtle.generateKey({
                        name: 'RSA-OAEP',
                        modulusLength: keySize,
                        publicExponent: new Uint8Array([1, 0, 1]),
                        hash: 'SHA-256'
                    }, true, ['encrypt', 'decrypt']);
                    const end = performance.now();
                    results.rsaKeyGen.push(end - start);
                    // Benchmark RSA encryption
                    const message = new Uint8Array(1024);
                    crypto.getRandomValues(message);
                    const encryptStart = performance.now();
                    await crypto.subtle.encrypt({
                        name: 'RSA-OAEP'
                    }, keyPair.publicKey, message);
                    const encryptEnd = performance.now();
                    results.rsaEncrypt.push(encryptEnd - encryptStart);
                    // Benchmark RSA decryption
                    const encrypted = await crypto.subtle.encrypt({
                        name: 'RSA-OAEP'
                    }, keyPair.publicKey, message);
                    const decryptStart = performance.now();
                    await crypto.subtle.decrypt({
                        name: 'RSA-OAEP'
                    }, keyPair.privateKey, encrypted);
                    const decryptEnd = performance.now();
                    results.rsaDecrypt.push(decryptEnd - decryptStart);
                }
            }
            // Benchmark ECDSA key generation
            for (let i = 0; i < this.config.iterations; i++) {
                const start = performance.now();
                const keyPair = await crypto.subtle.generateKey({
                    name: 'ECDSA',
                    namedCurve: 'P-256'
                }, true, ['sign', 'verify']);
                const end = performance.now();
                results.ecdsaKeyGen.push(end - start);
                // Benchmark ECDSA signing
                const message = new Uint8Array(1024);
                crypto.getRandomValues(message);
                const signStart = performance.now();
                await crypto.subtle.sign({
                    name: 'ECDSA',
                    hash: 'SHA-256'
                }, keyPair.privateKey, message);
                const signEnd = performance.now();
                results.ecdsaSign.push(signEnd - signStart);
                // Benchmark ECDSA verification
                const signature = await crypto.subtle.sign({
                    name: 'ECDSA',
                    hash: 'SHA-256'
                }, keyPair.privateKey, message);
                const verifyStart = performance.now();
                await crypto.subtle.verify({
                    name: 'ECDSA',
                    hash: 'SHA-256'
                }, keyPair.publicKey, signature, message);
                const verifyEnd = performance.now();
                results.ecdsaVerify.push(verifyEnd - verifyStart);
            }
            // Benchmark AES key generation
            for (let i = 0; i < this.config.iterations; i++) {
                const start = performance.now();
                const key = await crypto.subtle.generateKey({
                    name: 'AES-GCM',
                    length: 256
                }, true, ['encrypt', 'decrypt']);
                const end = performance.now();
                results.aesKeyGen.push(end - start);
                // Benchmark AES encryption
                for (const messageSize of this.config.messageSizes) {
                    const message = new Uint8Array(messageSize);
                    crypto.getRandomValues(message);
                    const encryptStart = performance.now();
                    await crypto.subtle.encrypt({
                        name: 'AES-GCM',
                        iv: crypto.getRandomValues(new Uint8Array(12))
                    }, key, message);
                    const encryptEnd = performance.now();
                    results.aesEncrypt.push(encryptEnd - encryptStart);
                    // Benchmark AES decryption
                    const encrypted = await crypto.subtle.encrypt({
                        name: 'AES-GCM',
                        iv: crypto.getRandomValues(new Uint8Array(12))
                    }, key, message);
                    const decryptStart = performance.now();
                    await crypto.subtle.decrypt({
                        name: 'AES-GCM',
                        iv: crypto.getRandomValues(new Uint8Array(12))
                    }, key, encrypted);
                    const decryptEnd = performance.now();
                    results.aesDecrypt.push(decryptEnd - decryptStart);
                }
            }
            return results;
        }
        catch (error) {
            console.error('Failed to run benchmark:', error);
            throw error;
        }
    }
    /**
     * Generate a benchmark report
     *
     * @param results Benchmark results
     * @returns Formatted benchmark report
     */
    generateReport(results) {
        let report = 'Post-Quantum Cryptographic Benchmark Report\n';
        report += '==========================================\n\n';
        // Kyber results
        report += 'Kyber (Post-Quantum KEM)\n';
        report += '------------------------\n';
        report += `Key Generation: ${this.average(results.kyberKeyGen).toFixed(2)} ms\n`;
        report += `Encapsulation: ${this.average(results.kyberEncaps).toFixed(2)} ms\n`;
        report += `Decapsulation: ${this.average(results.kyberDecaps).toFixed(2)} ms\n\n`;
        // SPHINCS+ results
        report += 'SPHINCS+ (Post-Quantum Signatures)\n';
        report += '--------------------------------\n';
        report += `Key Generation: ${this.average(results.sphincsKeyGen).toFixed(2)} ms\n`;
        report += `Signing: ${this.average(results.sphincsSign).toFixed(2)} ms\n`;
        report += `Verification: ${this.average(results.sphincsVerify).toFixed(2)} ms\n\n`;
        // RSA results
        report += 'RSA (Classical Public Key)\n';
        report += '-------------------------\n';
        report += `Key Generation: ${this.average(results.rsaKeyGen).toFixed(2)} ms\n`;
        report += `Encryption: ${this.average(results.rsaEncrypt).toFixed(2)} ms\n`;
        report += `Decryption: ${this.average(results.rsaDecrypt).toFixed(2)} ms\n\n`;
        // ECDSA results
        report += 'ECDSA (Classical Signatures)\n';
        report += '---------------------------\n';
        report += `Key Generation: ${this.average(results.ecdsaKeyGen).toFixed(2)} ms\n`;
        report += `Signing: ${this.average(results.ecdsaSign).toFixed(2)} ms\n`;
        report += `Verification: ${this.average(results.ecdsaVerify).toFixed(2)} ms\n\n`;
        // AES results
        report += 'AES-GCM (Classical Symmetric)\n';
        report += '----------------------------\n';
        report += `Key Generation: ${this.average(results.aesKeyGen).toFixed(2)} ms\n`;
        report += `Encryption: ${this.average(results.aesEncrypt).toFixed(2)} ms\n`;
        report += `Decryption: ${this.average(results.aesDecrypt).toFixed(2)} ms\n\n`;
        // Performance comparison
        report += 'Performance Comparison\n';
        report += '--------------------\n';
        report += `Kyber vs RSA Key Generation: ${(this.average(results.kyberKeyGen) / this.average(results.rsaKeyGen)).toFixed(2)}x\n`;
        report += `SPHINCS+ vs ECDSA Key Generation: ${(this.average(results.sphincsKeyGen) / this.average(results.ecdsaKeyGen)).toFixed(2)}x\n`;
        report += `SPHINCS+ vs ECDSA Signing: ${(this.average(results.sphincsSign) / this.average(results.ecdsaSign)).toFixed(2)}x\n`;
        report += `SPHINCS+ vs ECDSA Verification: ${(this.average(results.sphincsVerify) / this.average(results.ecdsaVerify)).toFixed(2)}x\n`;
        return report;
    }
    /**
     * Calculate the average of a number array
     *
     * @param numbers Array of numbers
     * @returns Average of the numbers
     */
    average(numbers) {
        return numbers.reduce((a, b) => a + b, 0) / numbers.length;
    }
    /**
     * Clean up resources
     */
    cleanup() {
        this.pqEncryption.cleanup();
        this.wasmWrapper.cleanup();
    }
}
exports.PostQuantumBenchmark = PostQuantumBenchmark;
