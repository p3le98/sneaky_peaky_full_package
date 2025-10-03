"use strict";
/**
 * WebAssembly module interface for post-quantum operations
 *
 * This module provides SIMD-accelerated implementations of:
 * - CRYSTALS-Kyber key encapsulation
 * - SPHINCS+ signatures
 * - Polynomial arithmetic for lattice-based cryptography
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PQWasmWrapper = exports.PQWasmLoader = void 0;
class PQWasmLoader {
    static async load(wasmUrl) {
        if (this.module) {
            return this.module;
        }
        // Check for SIMD support
        const simdSupported = WebAssembly.validate(new Uint8Array([
            0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
            0x01, 0x04, 0x01, 0x60, 0x00, 0x00, 0x03, 0x02,
            0x01, 0x00, 0x0a, 0x09, 0x01, 0x07, 0x00, 0xfd,
            0x0c, 0x00, 0x00, 0x0b
        ]));
        if (!simdSupported) {
            throw new Error('WebAssembly SIMD is not supported in this environment');
        }
        try {
            const response = await fetch(wasmUrl);
            const { instance } = await WebAssembly.instantiateStreaming(response);
            this.module = instance.exports;
            return this.module;
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Failed to load WebAssembly module: ${errorMessage}`);
        }
    }
    static cleanup() {
        if (this.module) {
            // Clean up any allocated memory
            this.module = null;
        }
    }
}
exports.PQWasmLoader = PQWasmLoader;
PQWasmLoader.module = null;
class PQWasmWrapper {
    constructor(module) {
        this.module = module;
    }
    checkMemoryAllocation(ptr) {
        if (ptr === 0) {
            throw new Error('Memory allocation failed');
        }
    }
    copyToWasm(data) {
        const ptr = this.module.malloc(data.length);
        this.checkMemoryAllocation(ptr);
        try {
            const view = new Uint8Array(this.module.memory.buffer, ptr, data.length);
            view.set(data);
            return ptr;
        }
        catch (error) {
            this.module.free(ptr);
            throw error;
        }
    }
    copyFromWasm(ptr, length) {
        this.checkMemoryAllocation(ptr);
        const result = new Uint8Array(length);
        try {
            const view = new Uint8Array(this.module.memory.buffer, ptr, length);
            result.set(view);
            return result;
        }
        finally {
            this.module.free(ptr);
        }
    }
    async generateKyberKeypair(params) {
        let pkPtr = 0;
        let skPtr = 0;
        try {
            const result = this.module.kyber_keygen(params);
            pkPtr = result.pk;
            skPtr = result.sk;
            this.checkMemoryAllocation(pkPtr);
            this.checkMemoryAllocation(skPtr);
            const pk = this.copyFromWasm(pkPtr, 32);
            pkPtr = 0; // Prevent double free in finally block
            const sk = this.copyFromWasm(skPtr, 32);
            skPtr = 0; // Prevent double free in finally block
            return { pk, sk };
        }
        catch (error) {
            if (pkPtr !== 0)
                this.module.free(pkPtr);
            if (skPtr !== 0)
                this.module.free(skPtr);
            throw error;
        }
    }
    async encapsulateKey(pk) {
        let pkPtr = 0;
        let ctPtr = 0;
        let ssPtr = 0;
        try {
            pkPtr = this.copyToWasm(pk);
            const result = this.module.kyber_encaps(pkPtr);
            ctPtr = result.ct;
            ssPtr = result.ss;
            this.checkMemoryAllocation(ctPtr);
            this.checkMemoryAllocation(ssPtr);
            const ct = this.copyFromWasm(ctPtr, 32);
            ctPtr = 0; // Prevent double free in finally block
            const ss = this.copyFromWasm(ssPtr, 32);
            ssPtr = 0; // Prevent double free in finally block
            return { ct, ss };
        }
        catch (error) {
            if (pkPtr !== 0)
                this.module.free(pkPtr);
            if (ctPtr !== 0)
                this.module.free(ctPtr);
            if (ssPtr !== 0)
                this.module.free(ssPtr);
            throw error;
        }
        finally {
            if (pkPtr !== 0)
                this.module.free(pkPtr);
        }
    }
}
exports.PQWasmWrapper = PQWasmWrapper;
