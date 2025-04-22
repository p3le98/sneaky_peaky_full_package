import { describe, it, expect, vi, beforeEach } from 'vitest';
import mockEnv from '../setup';

// Enhanced mock for WebCrypto API
const originalCrypto = global.crypto;
global.crypto = {
  ...originalCrypto,
  getRandomValues: (array: Uint8Array) => {
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(Math.random() * 256);
    }
    return array;
  },
  subtle: {
    ...originalCrypto.subtle,
    // Mock for PBKDF2
    importKey: vi.fn().mockImplementation(async (format, keyData, algorithm, extractable, keyUsages) => {
      return { algorithm, extractable, usages: keyUsages, type: 'secret' };
    }),
    // Mock for derivation
    deriveKey: vi.fn().mockImplementation(async (algorithm, baseKey, derivedKeyAlgorithm, extractable, keyUsages) => {
      // Return a mock key based on the algorithm
      return {
        algorithm: derivedKeyAlgorithm,
        extractable,
        usages: keyUsages,
        type: 'secret'
      };
    }),
    // Mock for PBKDF2
    deriveBits: vi.fn().mockImplementation(async (algorithm, baseKey, length) => {
      // Return a simulated derived key based on the parameters
      const result = new Uint8Array(length / 8);
      
      // Fill with deterministic but parameter-dependent values
      const saltString = algorithm.salt ? new TextDecoder().decode(algorithm.salt) : '';
      const iterationHash = algorithm.iterations % 256;
      
      for (let i = 0; i < result.length; i++) {
        result[i] = (saltString.charCodeAt(i % saltString.length) + iterationHash + i) % 256;
      }
      
      return result.buffer;
    }),
    // Mock for encryption
    encrypt: vi.fn().mockImplementation(async (algorithm, key, data) => {
      // Create a simulated encrypted buffer that's larger than the input
      const input = new Uint8Array(data);
      const output = new Uint8Array(input.length + 16); // Add 16 bytes for IV and authentication tag
      
      // Copy the input data and add a marker
      output.set(input, 16);
      output[0] = 0xAA; // Mark as "encrypted"
      
      return output.buffer;
    }),
    // Mock for decryption
    decrypt: vi.fn().mockImplementation(async (algorithm, key, data) => {
      // Check if this is our simulated encrypted data
      const encrypted = new Uint8Array(data);
      if (encrypted[0] !== 0xAA) {
        throw new Error('Invalid ciphertext');
      }
      
      // Extract the original data (skip the 16 bytes header)
      const output = encrypted.slice(16);
      return output.buffer;
    })
  }
};

describe('Password-Based Encryption Key Derivation Tests', () => {
  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();
  });
  
  describe('Key Derivation', () => {
    it('should derive cryptographic keys from passwords using PBKDF2', async () => {
      // Import the module
      const { deriveKeyFromPassword } = await import('../../src/utils/crypto');
      
      // Test parameters
      const password = 'StrongP@ssw0rd';
      const salt = new Uint8Array(16).fill(1);
      const iterations = 100000;
      
      // Derive a key
      const key = await deriveKeyFromPassword(password, salt, iterations);
      
      // Verify the key was derived correctly
      expect(key).toBeDefined();
      expect(crypto.subtle.importKey).toHaveBeenCalledWith(
        'raw', 
        expect.any(ArrayBuffer), 
        { name: 'PBKDF2' },
        false, 
        ['deriveKey', 'deriveBits']
      );
      
      expect(crypto.subtle.deriveBits).toHaveBeenCalledWith(
        {
          name: 'PBKDF2',
          salt,
          iterations,
          hash: 'SHA-256'
        },
        expect.any(Object),
        256 // 256 bits key
      );
    });
    
    it('should derive different keys for different passwords', async () => {
      // Import the module
      const { deriveKeyFromPassword } = await import('../../src/utils/crypto');
      
      // Fixed salt for comparison
      const salt = new Uint8Array(16).fill(1);
      const iterations = 100000;
      
      // Derive keys from different passwords
      const key1 = await deriveKeyFromPassword('Password1', salt, iterations);
      const key2 = await deriveKeyFromPassword('Password2', salt, iterations);
      
      // Convert keys to hex strings for comparison
      const key1Hex = Array.from(new Uint8Array(key1)).map(b => b.toString(16).padStart(2, '0')).join('');
      const key2Hex = Array.from(new Uint8Array(key2)).map(b => b.toString(16).padStart(2, '0')).join('');
      
      // Keys should be different
      expect(key1Hex).not.toEqual(key2Hex);
    });
    
    it('should derive different keys for different salts', async () => {
      // Import the module
      const { deriveKeyFromPassword } = await import('../../src/utils/crypto');
      
      // Fixed password for comparison
      const password = 'SamePassword';
      const iterations = 100000;
      
      // Different salts
      const salt1 = new Uint8Array(16).fill(1);
      const salt2 = new Uint8Array(16).fill(2);
      
      // Derive keys with different salts
      const key1 = await deriveKeyFromPassword(password, salt1, iterations);
      const key2 = await deriveKeyFromPassword(password, salt2, iterations);
      
      // Convert keys to hex strings for comparison
      const key1Hex = Array.from(new Uint8Array(key1)).map(b => b.toString(16).padStart(2, '0')).join('');
      const key2Hex = Array.from(new Uint8Array(key2)).map(b => b.toString(16).padStart(2, '0')).join('');
      
      // Keys should be different
      expect(key1Hex).not.toEqual(key2Hex);
    });
    
    it('should use secure iteration counts for PBKDF2', async () => {
      // Import the module
      const { deriveKeyFromPassword } = await import('../../src/utils/crypto');
      
      // Test parameters (without specifying iterations)
      const password = 'TestPassword';
      const salt = new Uint8Array(16).fill(1);
      
      // Derive a key with default iterations
      await deriveKeyFromPassword(password, salt);
      
      // Get the parameters that were passed to deriveBits
      const deriveBitsCall = crypto.subtle.deriveBits.mock.calls[0][0];
      
      // Verify the iteration count is sufficiently high (OWASP recommends at least 310,000 for PBKDF2 with SHA-256)
      expect(deriveBitsCall.iterations).toBeGreaterThanOrEqual(100000);
    });
  });
  
  describe('Password-Based Encryption', () => {
    it('should encrypt and decrypt data using a password-derived key', async () => {
      // Import the module
      const { encryptWithPassword, decryptWithPassword } = await import('../../src/utils/crypto');
      
      // Test data
      const password = 'SecureP@ssw0rd';
      const plaintext = new TextEncoder().encode('This is a secret message');
      
      // Encrypt the data
      const encryptedData = await encryptWithPassword(plaintext, password);
      
      // The encrypted data should include salt and IV
      expect(encryptedData.byteLength).toBeGreaterThan(plaintext.byteLength);
      
      // Decrypt the data
      const decryptedData = await decryptWithPassword(encryptedData, password);
      
      // Verify the decrypted data matches the original
      expect(new TextDecoder().decode(decryptedData)).toBe('This is a secret message');
    });
    
    it('should fail to decrypt with an incorrect password', async () => {
      // Import the module
      const { encryptWithPassword, decryptWithPassword } = await import('../../src/utils/crypto');
      
      // Test data
      const password = 'CorrectPassword';
      const wrongPassword = 'WrongPassword';
      const plaintext = new TextEncoder().encode('Secret message');
      
      // Encrypt the data
      const encryptedData = await encryptWithPassword(plaintext, password);
      
      // Try to decrypt with wrong password
      await expect(decryptWithPassword(encryptedData, wrongPassword))
        .rejects
        .toThrow('Decryption failed');
    });
    
    it('should handle different input sizes', async () => {
      // Import the module
      const { encryptWithPassword, decryptWithPassword } = await import('../../src/utils/crypto');
      
      // Test data
      const password = 'TestPassword';
      
      // Test with different message sizes
      const testCases = [
        new TextEncoder().encode(''), // Empty message
        new TextEncoder().encode('A'), // Single byte
        new TextEncoder().encode('A'.repeat(1024)), // 1KB
        new TextEncoder().encode('A'.repeat(1024 * 1024)) // 1MB
      ];
      
      for (const plaintext of testCases) {
        // Encrypt and decrypt
        const encryptedData = await encryptWithPassword(plaintext, password);
        const decryptedData = await decryptWithPassword(encryptedData, password);
        
        // Verify the decrypted data matches the original
        expect(decryptedData).toEqual(plaintext);
      }
    });
  });
  
  describe('Memory Security', () => {
    it('should securely wipe sensitive data from memory', async () => {
      // Import the module
      const { deriveKeyFromPassword, wipeMemory } = await import('../../src/utils/crypto');
      
      // Test data
      const password = 'SensitivePassword';
      const salt = new Uint8Array(16).fill(1);
      
      // Derive a key
      const key = await deriveKeyFromPassword(password, salt);
      
      // Create a copy of the key for comparison
      const keyCopy = new Uint8Array(key);
      
      // Wipe the key from memory
      await wipeMemory(key);
      
      // Verify the key was wiped (all bytes should be zero)
      expect(Array.from(new Uint8Array(key))).not.toEqual(Array.from(keyCopy));
      expect(Array.from(new Uint8Array(key)).every(byte => byte === 0)).toBe(true);
    });
  });
}); 