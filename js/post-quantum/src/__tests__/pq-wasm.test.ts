/// <reference types="jest" />

declare global {
  namespace NodeJS {
    interface Global {
      fetch: jest.Mock;
      WebAssembly: {
        validate: (bytes: Uint8Array) => boolean;
        instantiateStreaming: jest.Mock;
        Memory: { new(opts: { initial: number }): WebAssembly.Memory };
      };
    }
  }
}

import { PQWasmLoader, PQWasmModule, PQWasmWrapper } from '../pq-wasm';

describe('PQWasmLoader', () => {
  beforeEach(() => {
    PQWasmLoader.cleanup();
    // Mock fetch and WebAssembly.instantiateStreaming
    global.fetch = jest.fn();
    WebAssembly.instantiateStreaming = jest.fn();
    // Mock WebAssembly.validate to return true by default
    jest.spyOn(WebAssembly, 'validate').mockReturnValue(true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should detect SIMD support', async () => {
    expect(WebAssembly.validate).toBeDefined();
  });

  it('should throw error for invalid WASM URL', async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));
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

    (global.fetch as jest.Mock).mockResolvedValue({});
    (WebAssembly.instantiateStreaming as jest.Mock).mockResolvedValue({ instance: mockInstance });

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

    (global.fetch as jest.Mock).mockResolvedValue({});
    (WebAssembly.instantiateStreaming as jest.Mock).mockResolvedValue({ instance: mockInstance });

    const module1 = await PQWasmLoader.load('valid.wasm');
    const module2 = await PQWasmLoader.load('valid.wasm');
    expect(module1).toBe(module2);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('should throw error when SIMD is not supported', async () => {
    jest.spyOn(WebAssembly, 'validate').mockReturnValue(false);
    await expect(PQWasmLoader.load('valid.wasm')).rejects.toThrow('SIMD is not supported');
  });

  it('should handle non-Error objects in catch block', async () => {
    (global.fetch as jest.Mock).mockRejectedValue('String error');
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
      malloc: jest.fn((size: number) => {
        // Simulate malloc by returning an offset within the memory
        const ptr = 1024; // Fixed offset for testing
        return ptr;
      }),
      free: jest.fn(),
      memory: mockMemory,
      kyber_keygen: jest.fn(() => ({ pk: 2048, sk: 3072 })),
      kyber_encaps: jest.fn(() => ({ ct: 4096, ss: 5120 })),
      kyber_decaps: jest.fn(() => ({ ss: 6144 })),
      sphincs_keygen: jest.fn(() => ({ pk: 7168, sk: 8192 })),
      sphincs_sign: jest.fn(() => ({ sig: 9216, sigLen: 512 })),
      sphincs_verify: jest.fn(() => true),
      poly_add: jest.fn(() => 10240),
      poly_sub: jest.fn(() => 11264),
      poly_mul: jest.fn(() => 12288),
      poly_ntt: jest.fn(() => 13312),
      poly_intt: jest.fn(() => 14336)
    };

    wrapper = new PQWasmWrapper(mockModule);
  });

  afterEach(() => {
    jest.clearAllMocks();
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
    (mockModule.malloc as jest.Mock).mockReturnValue(0);
    const pk = new Uint8Array(32);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory allocation failed');
    expect(mockModule.free).not.toHaveBeenCalled();
  });

  it('should handle memory allocation failure in copyFromWasm', async () => {
    (mockModule.kyber_encaps as jest.Mock).mockReturnValue({ ct: 0, ss: 5120 });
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
    (mockModule.kyber_encaps as jest.Mock).mockImplementation(() => {
      throw new Error('Kyber encapsulation error');
    });

    const pk = new Uint8Array(32);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow('Kyber encapsulation error');
    expect(mockModule.free).toHaveBeenCalledTimes(2); // pkPtr in catch and finally blocks
  });

  it('should handle error during ct memory allocation check', async () => {
    (mockModule.kyber_encaps as jest.Mock).mockReturnValue({ ct: 0, ss: 5120 });
    const pk = new Uint8Array(32);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow('Memory allocation failed');
    expect(mockModule.free).toHaveBeenCalledTimes(3); // pkPtr in catch and finally, ssPtr in catch
  });

  it('should handle error during ss memory allocation check', async () => {
    (mockModule.kyber_encaps as jest.Mock).mockReturnValue({ ct: 4096, ss: 0 });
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
    (mockModule.malloc as jest.Mock).mockReturnValue(Number.MAX_SAFE_INTEGER);
    await expect(wrapper.encapsulateKey(pk)).rejects.toThrow();
    expect(mockModule.free).toHaveBeenCalled();
  });
}); 