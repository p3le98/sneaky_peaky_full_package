import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AdaptiveCrypto } from '../../src/crypto/adaptive-crypto';
import { DeviceProfiler, DeviceTier } from '../../src/crypto/device-profiler';

// Mock dependencies
vi.mock('../../src/crypto/device-profiler', () => {
  const mockDeviceProfiler = {
    getProfile: vi.fn(),
    getDeviceTier: vi.fn()
  };
  
  return {
    DeviceProfiler: vi.fn(() => mockDeviceProfiler),
    DeviceTier: {
      TIER_1: 'FLAGSHIP',
      TIER_2: 'MIDRANGE',
      TIER_3: 'LEGACY'
    }
  };
});

vi.mock('crypto', () => ({
  createHmac: vi.fn(() => ({
    update: vi.fn(() => ({
      digest: vi.fn(() => new Uint8Array([1, 2, 3, 4]))
    }))
  }))
}));

vi.mock('@noble/hashes/sha2', () => ({
  sha256: vi.fn(),
  sha512: vi.fn()
}));

vi.mock('@noble/curves/ed25519', () => ({
  ed25519: {
    sign: vi.fn(() => new Uint8Array([5, 6, 7, 8])),
    verify: vi.fn(() => true)
  },
  x25519: {
    getPublicKey: vi.fn(),
    sharedSecret: vi.fn()
  }
}));

describe('AdaptiveCrypto', () => {
  let adaptiveCrypto: AdaptiveCrypto;
  let mockFetch: any;
  let mockSubtleGenerateKey: any;
  let mockSubtleEncrypt: any;
  let mockGetRandomValues: any;
  
  beforeEach(() => {
    // Mock WebAssembly
    global.WebAssembly = {
      Memory: vi.fn(),
      Table: vi.fn(),
      instantiate: vi.fn().mockResolvedValue({
        instance: {
          exports: {
            generateKeyPair: vi.fn(),
            encrypt: vi.fn()
          }
        }
      })
    } as any;

    // Mock fetch
    mockFetch = vi.fn().mockResolvedValue({
      arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(10))
    });
    global.fetch = mockFetch;
    
    // Mock crypto.subtle
    mockSubtleGenerateKey = vi.fn().mockResolvedValue({
      privateKey: new Uint8Array([1, 2, 3]),
      publicKey: new Uint8Array([4, 5, 6])
    });
    
    mockSubtleEncrypt = vi.fn().mockResolvedValue(new ArrayBuffer(16));
    
    mockGetRandomValues = vi.fn().mockImplementation(array => {
      for (let i = 0; i < array.length; i++) {
        array[i] = i;
      }
      return array;
    });
    
    global.crypto = {
      subtle: {
        generateKey: mockSubtleGenerateKey,
        encrypt: mockSubtleEncrypt
      } as any,
      getRandomValues: mockGetRandomValues
    } as any;
    
    // Set up device profiler mock
    const deviceProfilerMock = (DeviceProfiler as any).mock.results[0]?.value || new DeviceProfiler();
    deviceProfilerMock.getProfile.mockReturnValue({
      tier: DeviceTier.TIER_1,
      hasSIMD: true,
      hasNEON: true,
      memoryMB: 4096,
      cpuCores: 8
    });
    deviceProfilerMock.getDeviceTier.mockReturnValue(DeviceTier.TIER_1);
    
    // Create the system under test
    adaptiveCrypto = new AdaptiveCrypto();
  });
  
  afterEach(() => {
    vi.clearAllMocks();
  });
  
  describe('getCryptoProfile', () => {
    it('should return the crypto profile for the current device tier', () => {
      const profile = adaptiveCrypto.getCryptoProfile();
      
      expect(profile).toBeDefined();
      expect(profile.keyExchange).toBe('X25519');
      expect(profile.encryption).toBe('AES-256-GCM');
      expect(profile.signature).toBe('Ed25519');
      expect(profile.hash).toBe('SHA-512');
      expect(profile.keySize).toBe(256);
    });
  });
  
  describe('generateKeyPair', () => {
    it('should use WebCrypto API for key generation', async () => {
      const keyPair = await adaptiveCrypto.generateKeyPair();
      
      expect(mockSubtleGenerateKey).toHaveBeenCalled();
      expect(keyPair).toHaveProperty('privateKey');
      expect(keyPair).toHaveProperty('publicKey');
    });
    
    it('should throw an error if key generation fails', async () => {
      mockSubtleGenerateKey.mockResolvedValueOnce({});
      
      await expect(adaptiveCrypto.generateKeyPair()).rejects.toThrow('Failed to generate key pair');
    });
  });
  
  describe('encrypt', () => {
    it('should encrypt data using Web Crypto API', async () => {
      const data = new Uint8Array([1, 2, 3, 4]);
      const key = {} as CryptoKey;
      
      const result = await adaptiveCrypto.encrypt(data, key);
      
      expect(mockGetRandomValues).toHaveBeenCalled();
      expect(mockSubtleEncrypt).toHaveBeenCalled();
      expect(result).toBeInstanceOf(Uint8Array);
      expect(result.length).toBeGreaterThan(0);
    });
  });
  
  describe('signMessage', () => {
    it('should use Ed25519 for critical messages on tier 1 devices', async () => {
      const message = new Uint8Array([1, 2, 3, 4]);
      
      const signature = await adaptiveCrypto.signMessage(message, 'critical');
      
      expect(signature).toBeInstanceOf(Uint8Array);
      // Ed25519 mock returns [5, 6, 7, 8]
      expect(Array.from(signature)).toEqual([5, 6, 7, 8]);
    });
    
    it('should use HMAC for standard messages', async () => {
      const message = new Uint8Array([1, 2, 3, 4]);
      
      const signature = await adaptiveCrypto.signMessage(message, 'standard');
      
      expect(signature).toBeInstanceOf(Uint8Array);
      // HMAC mock returns [1, 2, 3, 4]
      expect(Array.from(signature)).toEqual([1, 2, 3, 4]);
    });
  });
  
  describe('verifyMessage', () => {
    it('should verify Ed25519 signatures for critical messages on tier 1 devices', async () => {
      const message = new Uint8Array([1, 2, 3, 4]);
      const signature = new Uint8Array([5, 6, 7, 8]);
      
      const result = await adaptiveCrypto.verifyMessage(message, signature, 'critical');
      
      expect(result).toBe(true);
    });
  });
  
  // Test for key rotation and cleanup would go here
}); 