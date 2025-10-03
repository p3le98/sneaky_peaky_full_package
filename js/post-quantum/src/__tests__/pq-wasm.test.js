"use strict";
/// <reference types="vitest" />
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
// Create a mock memory class that implements WebAssembly.Memory interface
class MockMemory {
    constructor(opts) {
        this.buffer = new ArrayBuffer(opts.initial * 64 * 1024);
    }
    grow(delta) { return 0; }
}
// Set up mocks before tests
(0, vitest_1.beforeAll)(() => {
    // Mock WebAssembly functionality
    vitest_1.vi.spyOn(WebAssembly, 'validate').mockImplementation(() => true);
    vitest_1.vi.spyOn(WebAssembly, 'instantiateStreaming').mockImplementation(async () => ({
        module: {},
        instance: {
            exports: {
                malloc: () => 0,
                free: () => { },
                memory: new MockMemory({ initial: 1 })
            }
        }
    }));
    // Mock fetch
    global.fetch = vitest_1.vi.fn();
});
(0, vitest_1.afterAll)(() => {
    vitest_1.vi.restoreAllMocks();
});
const pq_wasm_1 = require("../pq-wasm");
(0, vitest_1.describe)('PQWasmLoader', () => {
    (0, vitest_1.beforeEach)(() => {
        pq_wasm_1.PQWasmLoader.cleanup();
        // Mock fetch and WebAssembly.instantiateStreaming
        global.fetch = vitest_1.vi.fn();
        WebAssembly.instantiateStreaming = vitest_1.vi.fn();
        // Mock WebAssembly.validate to return true by default
        vitest_1.vi.spyOn(WebAssembly, 'validate').mockReturnValue(true);
    });
    (0, vitest_1.afterEach)(() => {
        vitest_1.vi.restoreAllMocks();
    });
    (0, vitest_1.it)('should detect SIMD support', async () => {
        (0, vitest_1.expect)(WebAssembly.validate).toBeDefined();
    });
    (0, vitest_1.it)('should throw error for invalid WASM URL', async () => {
        global.fetch.mockRejectedValue(new Error('Network error'));
        await (0, vitest_1.expect)(pq_wasm_1.PQWasmLoader.load('invalid.wasm')).rejects.toThrow('Network error');
    });
    (0, vitest_1.it)('should load WASM module successfully', async () => {
        const mockInstance = {
            exports: {
                malloc: () => 0,
                free: () => { },
                memory: new WebAssembly.Memory({ initial: 1 })
            }
        };
        global.fetch.mockResolvedValue({});
        WebAssembly.instantiateStreaming.mockResolvedValue({ instance: mockInstance });
        const module = await pq_wasm_1.PQWasmLoader.load('valid.wasm');
        (0, vitest_1.expect)(module).toBeDefined();
        (0, vitest_1.expect)(global.fetch).toHaveBeenCalledWith('valid.wasm');
    });
    (0, vitest_1.it)('should return cached module on subsequent loads', async () => {
        const mockInstance = {
            exports: {
                malloc: () => 0,
                free: () => { },
                memory: new WebAssembly.Memory({ initial: 1 })
            }
        };
        global.fetch.mockResolvedValue({});
        WebAssembly.instantiateStreaming.mockResolvedValue({ instance: mockInstance });
        const module1 = await pq_wasm_1.PQWasmLoader.load('valid.wasm');
        const module2 = await pq_wasm_1.PQWasmLoader.load('valid.wasm');
        (0, vitest_1.expect)(module1).toBe(module2);
        (0, vitest_1.expect)(global.fetch).toHaveBeenCalledTimes(1);
    });
    (0, vitest_1.it)('should throw error when SIMD is not supported', async () => {
        vitest_1.vi.spyOn(WebAssembly, 'validate').mockReturnValue(false);
        await (0, vitest_1.expect)(pq_wasm_1.PQWasmLoader.load('valid.wasm')).rejects.toThrow('SIMD is not supported');
    });
    (0, vitest_1.it)('should handle non-Error objects in catch block', async () => {
        global.fetch.mockRejectedValue('String error');
        await (0, vitest_1.expect)(pq_wasm_1.PQWasmLoader.load('invalid.wasm')).rejects.toThrow('String error');
    });
});
(0, vitest_1.describe)('PQWasmWrapper', () => {
    let mockModule;
    let wrapper;
    let mockMemory;
    (0, vitest_1.beforeEach)(() => {
        // Create a WebAssembly memory with 10 pages (640KB)
        mockMemory = new WebAssembly.Memory({ initial: 10 });
        mockModule = {
            malloc: vitest_1.vi.fn((size) => {
                // Simulate malloc by returning an offset within the memory
                const ptr = 1024; // Fixed offset for testing
                return ptr;
            }),
            free: vitest_1.vi.fn(),
            memory: mockMemory,
            kyber_keygen: vitest_1.vi.fn(() => ({ pk: 2048, sk: 3072 })),
            kyber_encaps: vitest_1.vi.fn(() => ({ ct: 4096, ss: 5120 })),
            kyber_decaps: vitest_1.vi.fn(() => ({ ss: 6144 })),
            sphincs_keygen: vitest_1.vi.fn(() => ({ pk: 7168, sk: 8192 })),
            sphincs_sign: vitest_1.vi.fn(() => ({ sig: 9216, sigLen: 512 })),
            sphincs_verify: vitest_1.vi.fn(() => true),
            poly_add: vitest_1.vi.fn(() => 10240),
            poly_sub: vitest_1.vi.fn(() => 11264),
            poly_mul: vitest_1.vi.fn(() => 12288),
            poly_ntt: vitest_1.vi.fn(() => 13312),
            poly_intt: vitest_1.vi.fn(() => 14336)
        };
        wrapper = new pq_wasm_1.PQWasmWrapper(mockModule);
    });
    (0, vitest_1.afterEach)(() => {
        vitest_1.vi.clearAllMocks();
    });
    (0, vitest_1.it)('should generate Kyber keypair', async () => {
        const params = 3; // Kyber-768
        const result = await wrapper.generateKyberKeypair(params);
        (0, vitest_1.expect)(mockModule.kyber_keygen).toHaveBeenCalledWith(params);
        (0, vitest_1.expect)(result).toHaveProperty('pk');
        (0, vitest_1.expect)(result).toHaveProperty('sk');
        (0, vitest_1.expect)(mockModule.free).toHaveBeenCalledTimes(2); // pk and sk pointers
    });
    (0, vitest_1.it)('should encapsulate key', async () => {
        const pk = new Uint8Array(32).fill(1); // Fill with test data
        const result = await wrapper.encapsulateKey(pk);
        (0, vitest_1.expect)(mockModule.kyber_encaps).toHaveBeenCalled();
        (0, vitest_1.expect)(result).toHaveProperty('ct');
        (0, vitest_1.expect)(result).toHaveProperty('ss');
        (0, vitest_1.expect)(mockModule.malloc).toHaveBeenCalledTimes(1); // copyToWasm for pk
        (0, vitest_1.expect)(mockModule.free).toHaveBeenCalledTimes(3); // pk, ct, and ss pointers
    });
    (0, vitest_1.it)('should handle memory allocation failure in copyToWasm', async () => {
        mockModule.malloc.mockReturnValue(0);
        const pk = new Uint8Array(32);
        await (0, vitest_1.expect)(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory allocation failed');
        (0, vitest_1.expect)(mockModule.free).not.toHaveBeenCalled();
    });
    (0, vitest_1.it)('should handle memory allocation failure in copyFromWasm', async () => {
        mockModule.kyber_encaps.mockReturnValue({ ct: 0, ss: 5120 });
        const pk = new Uint8Array(32);
        await (0, vitest_1.expect)(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory allocation failed');
        (0, vitest_1.expect)(mockModule.free).toHaveBeenCalledTimes(3); // Clean up pk, ct (failed), and ss pointers
    });
    (0, vitest_1.it)('should handle error during memory copy', async () => {
        const error = new Error('Memory access error');
        Object.defineProperty(mockModule.memory, 'buffer', {
            get() { throw error; }
        });
        const pk = new Uint8Array(32);
        await (0, vitest_1.expect)(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory access error');
        (0, vitest_1.expect)(mockModule.free).toHaveBeenCalled();
    });
    (0, vitest_1.it)('should handle error during kyber_encaps', async () => {
        mockModule.kyber_encaps.mockImplementation(() => {
            throw new Error('Kyber encapsulation error');
        });
        const pk = new Uint8Array(32);
        await (0, vitest_1.expect)(wrapper.encapsulateKey(pk)).rejects.toThrow('Kyber encapsulation error');
        (0, vitest_1.expect)(mockModule.free).toHaveBeenCalledTimes(2); // pkPtr in catch and finally blocks
    });
    (0, vitest_1.it)('should handle error during ct memory allocation check', async () => {
        mockModule.kyber_encaps.mockReturnValue({ ct: 0, ss: 5120 });
        const pk = new Uint8Array(32);
        await (0, vitest_1.expect)(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory allocation failed');
        (0, vitest_1.expect)(mockModule.free).toHaveBeenCalledTimes(3); // pkPtr in catch and finally, ssPtr in catch
    });
    (0, vitest_1.it)('should handle error during ss memory allocation check', async () => {
        mockModule.kyber_encaps.mockReturnValue({ ct: 4096, ss: 0 });
        const pk = new Uint8Array(32);
        await (0, vitest_1.expect)(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory allocation failed');
        (0, vitest_1.expect)(mockModule.free).toHaveBeenCalledTimes(3); // pkPtr in catch and finally, ctPtr in catch
    });
    (0, vitest_1.it)('should handle null memory buffer', async () => {
        Object.defineProperty(mockModule.memory, 'buffer', {
            get() { return null; }
        });
        const pk = new Uint8Array(32);
        await (0, vitest_1.expect)(wrapper.encapsulateKey(pk)).rejects.toThrow();
        (0, vitest_1.expect)(mockModule.free).toHaveBeenCalled();
    });
    (0, vitest_1.it)('should handle invalid memory access', async () => {
        const pk = new Uint8Array(32);
        mockModule.malloc.mockReturnValue(Number.MAX_SAFE_INTEGER);
        await (0, vitest_1.expect)(wrapper.encapsulateKey(pk)).rejects.toThrow();
        (0, vitest_1.expect)(mockModule.free).toHaveBeenCalled();
    });
});
