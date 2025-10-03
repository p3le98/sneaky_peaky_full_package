"use strict";
/**
 * PQWasm Module
 *
 * This module provides WebAssembly bindings for post-quantum cryptographic operations.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PQWasmWrapper = exports.PQWasmLoader = void 0;
class PQWasmLoader {
    constructor() {
        this.wasmModule = null;
        this.wasmInstance = null;
    }
    async initialize() {
        try {
            // Load and compile the WebAssembly module
            const response = await fetch('/pq-crypto.wasm');
            const buffer = await response.arrayBuffer();
            this.wasmModule = await WebAssembly.compile(buffer);
            // Instantiate the module
            this.wasmInstance = await WebAssembly.instantiate(this.wasmModule, {
                env: {
                    memory: new WebAssembly.Memory({ initial: 256, maximum: 256 }),
                    abort: (msg, file, line, column) => {
                        console.error(`Abort at ${file}:${line}:${column} - ${msg}`);
                    }
                }
            });
        }
        catch (error) {
            console.error('Failed to initialize WebAssembly module:', error);
            throw error;
        }
    }
    cleanup() {
        this.wasmInstance = null;
        this.wasmModule = null;
    }
}
exports.PQWasmLoader = PQWasmLoader;
class PQWasmWrapper extends PQWasmLoader {
    constructor() {
        super();
        this.exports = null;
    }
    async initialize() {
        await super.initialize();
        if (!this.wasmInstance) {
            throw new Error('WebAssembly instance not initialized');
        }
        this.exports = this.wasmInstance.exports;
    }
    sphincsKeyGen() {
        if (!this.exports) {
            throw new Error('WebAssembly module not initialized');
        }
        const publicKeyPtr = this.exports.sphincs_keygen_public_key();
        const secretKeyPtr = this.exports.sphincs_keygen_secret_key();
        const publicKey = new Uint8Array(32);
        const secretKey = new Uint8Array(32);
        // Copy memory from WebAssembly to JavaScript using memory view
        const memoryView = new Uint8Array(this.exports.memory.buffer);
        publicKey.set(memoryView.slice(publicKeyPtr, publicKeyPtr + 32));
        secretKey.set(memoryView.slice(secretKeyPtr, secretKeyPtr + 32));
        return { publicKey, secretKey };
    }
    sphincsSign(message, secretKey) {
        if (!this.exports) {
            throw new Error('WebAssembly module not initialized');
        }
        // Allocate memory for message and secret key
        const messagePtr = this.exports.malloc(message.length);
        const secretKeyPtr = this.exports.malloc(secretKey.length);
        // Copy data to WebAssembly memory using memory view
        const memoryView = new Uint8Array(this.exports.memory.buffer);
        memoryView.set(message, messagePtr);
        memoryView.set(secretKey, secretKeyPtr);
        // Generate signature
        const signaturePtr = this.exports.sphincs_sign(messagePtr, message.length, secretKeyPtr);
        const signature = new Uint8Array(64);
        signature.set(memoryView.slice(signaturePtr, signaturePtr + 64));
        // Free allocated memory
        this.exports.free(messagePtr);
        this.exports.free(secretKeyPtr);
        this.exports.free(signaturePtr);
        return signature;
    }
    sphincsVerify(message, signature, publicKey) {
        if (!this.exports) {
            throw new Error('WebAssembly module not initialized');
        }
        // Allocate memory for message, signature, and public key
        const messagePtr = this.exports.malloc(message.length);
        const signaturePtr = this.exports.malloc(signature.length);
        const publicKeyPtr = this.exports.malloc(publicKey.length);
        // Copy data to WebAssembly memory using memory view
        const memoryView = new Uint8Array(this.exports.memory.buffer);
        memoryView.set(message, messagePtr);
        memoryView.set(signature, signaturePtr);
        memoryView.set(publicKey, publicKeyPtr);
        // Verify signature
        const result = this.exports.sphincs_verify(messagePtr, message.length, signaturePtr, publicKeyPtr);
        // Free allocated memory
        this.exports.free(messagePtr);
        this.exports.free(signaturePtr);
        this.exports.free(publicKeyPtr);
        return result === 1;
    }
    cleanup() {
        this.exports = null;
        this.cleanup();
    }
}
exports.PQWasmWrapper = PQWasmWrapper;
