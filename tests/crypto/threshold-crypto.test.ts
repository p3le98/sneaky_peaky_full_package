import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ThresholdCrypto } from '../../src/crypto/threshold-crypto';

describe('ThresholdCrypto', () => {
  let thresholdCrypto: ThresholdCrypto;
  
  beforeEach(() => {
    // Create a fresh ThresholdCrypto instance for each test
    thresholdCrypto = new ThresholdCrypto({
      threshold: 3,
      totalShares: 5
    });
    
    // Mock the crypto.getRandomValues function
    globalThis.crypto = {
      ...globalThis.crypto,
      getRandomValues: vi.fn((buffer) => {
        for (let i = 0; i < buffer.length; i++) {
          buffer[i] = i % 256;
        }
        return buffer;
      }),
      subtle: {
        ...globalThis.crypto.subtle,
        generateKey: vi.fn().mockResolvedValue({
          privateKey: { algorithm: { name: 'ECDSA' } },
          publicKey: { algorithm: { name: 'ECDSA' } }
        }),
        digest: vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3, 4]).buffer),
        importKey: vi.fn().mockResolvedValue({ algorithm: { name: 'AES-GCM' } }),
        exportKey: vi.fn().mockResolvedValue(new Uint8Array([5, 6, 7, 8]).buffer),
        encrypt: vi.fn().mockResolvedValue(new Uint8Array([10, 11, 12, 13]).buffer),
        decrypt: vi.fn().mockResolvedValue(new Uint8Array([14, 15, 16, 17]).buffer)
      }
    };
  });
  
  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });
  
  describe('generateSecret', () => {
    it('should generate a secret key with the specified size', async () => {
      const size = 32;
      const secret = await thresholdCrypto.generateSecret(size);
      
      expect(secret).toBeInstanceOf(Uint8Array);
      expect(secret.byteLength).toBe(size);
      
      // Should have used getRandomValues for generation
      expect(crypto.getRandomValues).toHaveBeenCalled();
    });
    
    it('should default to 32 bytes if no size is specified', async () => {
      const secret = await thresholdCrypto.generateSecret();
      
      expect(secret.byteLength).toBe(32);
    });
  });
  
  describe('splitSecret', () => {
    it('should split a secret into the specified number of shares', async () => {
      const secret = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
      
      const shares = await thresholdCrypto.splitSecret(secret);
      
      expect(Array.isArray(shares)).toBe(true);
      expect(shares.length).toBe(5); // totalShares = 5
      
      // Each share should be a Uint8Array
      for (const share of shares) {
        expect(share).toBeInstanceOf(Uint8Array);
        // Shares are typically larger than the secret in Shamir's scheme
        expect(share.byteLength).toBeGreaterThanOrEqual(secret.byteLength);
      }
    });
    
    it('should use Shamir\'s Secret Sharing algorithm', async () => {
      const secret = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
      
      // Spy on the internal method that implements Shamir's Secret Sharing
      const shamirSpy = vi.spyOn(thresholdCrypto as any, 'shamirSplit');
      
      await thresholdCrypto.splitSecret(secret);
      
      expect(shamirSpy).toHaveBeenCalledWith(secret, 5, 3);
    });
    
    it('should throw an error for empty secrets', async () => {
      const emptySecret = new Uint8Array(0);
      
      await expect(thresholdCrypto.splitSecret(emptySecret))
        .rejects.toThrow('Secret must not be empty');
    });
  });
  
  describe('reconstructSecret', () => {
    it('should reconstruct the original secret from enough shares', async () => {
      const originalSecret = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
      
      // Create shares
      const shares = await thresholdCrypto.splitSecret(originalSecret);
      
      // Take just enough shares to meet the threshold
      const sufficientShares = shares.slice(0, 3); // threshold = 3
      
      const reconstructedSecret = await thresholdCrypto.reconstructSecret(sufficientShares);
      
      expect(reconstructedSecret).toBeInstanceOf(Uint8Array);
      expect(Array.from(reconstructedSecret)).toEqual(Array.from(originalSecret));
    });
    
    it('should throw an error if not enough shares are provided', async () => {
      const originalSecret = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
      
      // Create shares
      const shares = await thresholdCrypto.splitSecret(originalSecret);
      
      // Take fewer shares than the threshold
      const insufficientShares = shares.slice(0, 2); // threshold = 3
      
      await expect(thresholdCrypto.reconstructSecret(insufficientShares))
        .rejects.toThrow('Not enough shares to reconstruct the secret');
    });
    
    it('should reconstruct correctly with any subset of sufficient shares', async () => {
      const originalSecret = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
      
      // Create shares
      const shares = await thresholdCrypto.splitSecret(originalSecret);
      
      // Test different combinations of shares
      const combination1 = [shares[0], shares[1], shares[2]]; // First 3
      const combination2 = [shares[0], shares[1], shares[4]]; // Mix
      const combination3 = [shares[2], shares[3], shares[4]]; // Last 3
      
      const reconstructed1 = await thresholdCrypto.reconstructSecret(combination1);
      const reconstructed2 = await thresholdCrypto.reconstructSecret(combination2);
      const reconstructed3 = await thresholdCrypto.reconstructSecret(combination3);
      
      expect(Array.from(reconstructed1)).toEqual(Array.from(originalSecret));
      expect(Array.from(reconstructed2)).toEqual(Array.from(originalSecret));
      expect(Array.from(reconstructed3)).toEqual(Array.from(originalSecret));
    });
  });
  
  describe('encryptWithThreshold', () => {
    it('should encrypt data and split the encryption key', async () => {
      const data = new TextEncoder().encode('sensitive data');
      
      const result = await thresholdCrypto.encryptWithThreshold(data);
      
      expect(result).toHaveProperty('ciphertext');
      expect(result).toHaveProperty('iv');
      expect(result).toHaveProperty('keyShares');
      
      expect(result.ciphertext).toBeInstanceOf(Uint8Array);
      expect(result.iv).toBeInstanceOf(Uint8Array);
      expect(Array.isArray(result.keyShares)).toBe(true);
      expect(result.keyShares.length).toBe(5); // totalShares = 5
    });
    
    it('should use strong encryption algorithm', async () => {
      const data = new TextEncoder().encode('sensitive data');
      
      // Spy on the crypto.subtle.encrypt method
      const encryptSpy = vi.spyOn(crypto.subtle, 'encrypt');
      
      await thresholdCrypto.encryptWithThreshold(data);
      
      expect(encryptSpy).toHaveBeenCalled();
      expect(encryptSpy).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'AES-GCM' }),
        expect.anything(),
        expect.anything()
      );
    });
  });
  
  describe('decryptWithThreshold', () => {
    it('should decrypt data with enough key shares', async () => {
      const originalData = new TextEncoder().encode('sensitive data');
      
      // First encrypt the data
      const encryptedResult = await thresholdCrypto.encryptWithThreshold(originalData);
      
      // Take just enough shares to meet the threshold
      const sufficientShares = encryptedResult.keyShares.slice(0, 3); // threshold = 3
      
      const decryptedData = await thresholdCrypto.decryptWithThreshold(
        encryptedResult.ciphertext,
        encryptedResult.iv,
        sufficientShares
      );
      
      expect(decryptedData).toBeInstanceOf(Uint8Array);
      expect(Array.from(decryptedData)).toEqual(Array.from(originalData));
    });
    
    it('should throw an error with insufficient key shares', async () => {
      const originalData = new TextEncoder().encode('sensitive data');
      
      // First encrypt the data
      const encryptedResult = await thresholdCrypto.encryptWithThreshold(originalData);
      
      // Take fewer shares than the threshold
      const insufficientShares = encryptedResult.keyShares.slice(0, 2); // threshold = 3
      
      await expect(thresholdCrypto.decryptWithThreshold(
        encryptedResult.ciphertext,
        encryptedResult.iv,
        insufficientShares
      )).rejects.toThrow('Not enough key shares to reconstruct the decryption key');
    });
  });
}); 