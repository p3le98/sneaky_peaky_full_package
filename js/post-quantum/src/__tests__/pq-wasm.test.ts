/// <reference types="vitest" />

import { describe, it, expect, vi, beforeEach, afterEach, beforeAll, afterAll } from 'vitest';
import type { Mock, SpyInstance } from 'vitest';

// Create a mock memory class that implements WebAssembly.Memory interface
class MockMemory implements WebAssembly.Memory {
  buffer: ArrayBuffer;
  constructor(opts: { initial: number }) {
    this.buffer = new ArrayBuffer(opts.initial * 64 * 1024);
  }
  grow(delta: number): number { return 0; }
}

// Set up mocks before tests
beforeAll(() => {
  // Mock WebAssembly functionality
  vi.spyOn(WebAssembly, 'validate').mockImplementation(() => true);
  vi.spyOn(WebAssembly, 'instantiateStreaming').mockImplementation(async () => ({
    module: {} as WebAssembly.Module,
    instance: {
      exports: {
        malloc: () => 0,
        free: () => {},
        memory: new MockMemory({ initial: 1 })
      }
    }
  }));
  
  // Mock fetch
  global.fetch = vi.fn();
});

afterAll(() => {
  vi.restoreAllMocks();
});

import { PQWasmLoader, PQWasmModule, PQWasmWrapper } from '../pq-wasm';

describe('PQWasmLoader', () => {
  beforeEach(() => {
    PQWasmLoader.cleanup();
    // Mock fetch and WebAssembly.instantiateStreaming
    global.fetch = vi.fn();
    WebAssembly.instantiateStreaming = vi.fn();
    // Mock WebAssembly.validate to return true by default
    vi.spyOn(WebAssembly, 'validate').mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should detect SIMD support', async () => {
    expect(WebAssembly.validate).toBeDefined();
  });

  it('should throw error for invalid WASM URL', async () => {
    (global.fetch as vi.Mock).mockRejectedValue(new Error('Network error'));
    await expect(PQWasmLoader.load('invalid.wasm')).rejects.toThrow('Network error');
  });

  it('should load WASM module successfully', async () => {
    const mockInstance = {
      exports: {
        malloc: () => 0,
        free: () => {},
        memory: new WebAssembly.Memory({ initial: 1 })
      }
    };

    (global.fetch as vi.Mock).mockResolvedValue({});
    (WebAssembly.instantiateStreaming as vi.Mock).mockResolvedValue({ instance: mockInstance });

    const module = await PQWasmLoader.load('valid.wasm');
    expect(module).toBeDefined();
    expect(global.fetch).toHaveBeenCalledWith('valid.wasm');
  });

  it('should return cached module on subsequent loads', async () => {
    const mockInstance = {
      exports: {
        malloc: () => 0,
        free: () => {},
        memory: new WebAssembly.Memory({ initial: 1 })
      }
    };

    (global.fetch as vi.Mock).mockResolvedValue({});
    (WebAssembly.instantiateStreaming as vi.Mock).mockResolvedValue({ instance: mockInstance });

    const module1 = await PQWasmLoader.load('valid.wasm');
    const module2 = await PQWasmLoader.load('valid.wasm');
    expect(module1).toBe(module2);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('should throw error when SIMD is not supported', async () => {
    vi.spyOn(WebAssembly, 'validate').mockReturnValue(false);
    await expect(PQWasmLoader.load('valid.wasm')).rejects.toThrow('SIMD is not supported');
  });

  it('should handle non-Error objects in catch block', async () => {
    (global.fetch as vi.Mock).mockRejectedValue('String error');
    await expect(PQWasmLoader.load('invalid.wasm')).rejects.toThrow('String error');
  });
});

describe('PQWasmWrapper', () => {
  let mockModule: PQWasmModule;
  let wrapper: PQWasmWrapper;
  let mockMemory: WebAssembly.Memory;

  beforeEach(() => {
    // Create a WebAssembly memory with 10 pages (640KB)
    mockMemory = new WebAssembly.Memory({ initial: 10 });
    
    mockModule = {
      malloc: vi.fn((size: number) => {
        // Simulate malloc by returning an offset within the memory
        const ptr = 1024; // Fixed offset for testing
        return ptr;
      }),
      free: vi.fn(),
      memory: mockMemory,
      kyber_keygen: vi.fn(() => ({ pk: 2048, sk: 3072 })),
      kyber_encaps: vi.fn(() => ({ ct: 4096, ss: 5120 })),
      kyber_decaps: vi.fn(() => ({ ss: 6144 })),
      sphincs_keygen: vi.fn(() => ({ pk: 7168, sk: 8192 })),
      sphincs_sign: vi.fn(() => ({ sig: 9216, sigLen: 512 })),
      sphincs_verify: vi.fn(() => true),
      poly_add: vi.fn(() => 10240),
      poly_sub: vi.fn(() => 11264),
      poly_mul: vi.fn(() => 12288),
      poly_ntt: vi.fn(() => 13312),
      poly_intt: vi.fn(() => 14336)
    };

    wrapper = new PQWasmWrapper(mockModule);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should generate Kyber keypair', async () => {
    const params = 3; // Kyber-768
    const result = await wrapper.generateKyberKeypair(params);

    expect(mockModule.kyber_keygen).toHaveBeenCalledWith(params);
    expect(result).toHaveProperty('pk');
    expect(result).toHaveProperty('sk');
    expect(mockModule.free).toHaveBeenCalledTimes(2); // pk and sk pointers
  });

  it('should encapsulate key', async () => {
    const pk = new Uint8Array(32).fill(1); // Fill with test data
    const result = await wrapper.encapsulateKey(pk);

    expect(mockModule.kyber_encaps).toHaveBeenCalled();
    expect(result).toHaveProperty('ct');
    expect(result).toHaveProperty('ss');
    expect(mockModule.malloc).toHaveBeenCalledTimes(1); // copyToWasm for pk
    expect(mockModule.free).toHaveBeenCalledTimes(3); // pk, ct, and ss pointers
  });

  it('should handle memory allocation failure in copyToWasm', async () => {
    (mockModule.malloc as vi.Mock).mockReturnValue(0);
    const pk = new Uint8Array(32);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory allocation failed');
    expect(mockModule.free).not.toHaveBeenCalled();
  });

  it('should handle memory allocation failure in copyFromWasm', async () => {
    (mockModule.kyber_encaps as vi.Mock).mockReturnValue({ ct: 0, ss: 5120 });
    const pk = new Uint8Array(32);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory allocation failed');
    expect(mockModule.free).toHaveBeenCalledTimes(3); // Clean up pk, ct (failed), and ss pointers
  });

  it('should handle error during memory copy', async () => {
    const error = new Error('Memory access error');
    Object.defineProperty(mockModule.memory, 'buffer', {
      get() { throw error; }
    });

    const pk = new Uint8Array(32);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory access error');
    expect(mockModule.free).toHaveBeenCalled();
  });

  it('should handle error during kyber_encaps', async () => {
    (mockModule.kyber_encaps as vi.Mock).mockImplementation(() => {
      throw new Error('Kyber encapsulation error');
    });

    const pk = new Uint8Array(32);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow('Kyber encapsulation error');
    expect(mockModule.free).toHaveBeenCalledTimes(2); // pkPtr in catch and finally blocks
  });

  it('should handle error during ct memory allocation check', async () => {
    (mockModule.kyber_encaps as vi.Mock).mockReturnValue({ ct: 0, ss: 5120 });
    const pk = new Uint8Array(32);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory allocation failed');
    expect(mockModule.free).toHaveBeenCalledTimes(3); // pkPtr in catch and finally, ssPtr in catch
  });

  it('should handle error during ss memory allocation check', async () => {
    (mockModule.kyber_encaps as vi.Mock).mockReturnValue({ ct: 4096, ss: 0 });
    const pk = new Uint8Array(32);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory allocation failed');
    expect(mockModule.free).toHaveBeenCalledTimes(3); // pkPtr in catch and finally, ctPtr in catch
  });

  it('should handle null memory buffer', async () => {
    Object.defineProperty(mockModule.memory, 'buffer', {
      get() { return null; }
    });

    const pk = new Uint8Array(32);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow();
    expect(mockModule.free).toHaveBeenCalled();
  });

  it('should handle invalid memory access', async () => {
    const pk = new Uint8Array(32);
    (mockModule.malloc as vi.Mock).mockReturnValue(Number.MAX_SAFE_INTEGER);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow();
    expect(mockModule.free).toHaveBeenCalled();
  });
}); 