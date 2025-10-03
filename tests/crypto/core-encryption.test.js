/**
 * Core Encryption Tests
 * 
 * Tests for the core encryption implementation including:
 * - AES encryption/decryption
 * - Key derivation
 * - IV management
 * - Encryption mode validation
 * - Error handling
 */

import { AES } from '../../js/crypto/algorithms/aes.js';
import { expect } from 'chai';

describe('Core Encryption Implementation', () => {
  let aes;
  const testMessage = 'Test message for encryption';
  const testPublicKey = 'test-public-key-123';
  const testPrivateKey = 'test-private-key-456';
  const testPassphrase = 'test-passphrase-789';

  beforeEach(() => {
    aes = new AES();
  });

  describe('AES Class Initialization', () => {
    it('should initialize with default configuration', () => {
      expect(aes.config.iterations).to.equal(AES.MIN_ITERATIONS);
      expect(aes.config.saltLength).to.equal(AES.SALT_LENGTH);
      expect(aes.config.preferredMode).to.equal('AES-GCM');
      expect(aes.config.maxRetries).to.equal(AES.MAX_RETRIES);
    });

    it('should initialize with custom configuration', () => {
      const customConfig = {
        iterations: 200000,
        saltLength: 48,
        preferredMode: 'AES-CBC',
        maxRetries: 5
      };
      const customAes = new AES(customConfig);
      expect(customAes.config).to.deep.equal(customConfig);
    });
  });

  describe('Key Material Validation', () => {
    it('should reject weak key material', async () => {
      const weakKey = new Uint8Array(16); // Too short
      await expect(aes.validateKeyMaterial(weakKey)).to.be.rejectedWith('Key material too weak');
    });

    it('should reject all-zero key material', async () => {
      const zeroKey = new Uint8Array(32).fill(0);
      await expect(aes.validateKeyMaterial(zeroKey)).to.be.rejectedWith('Key material contains only zeros');
    });

    it('should accept valid key material', async () => {
      const validKey = new Uint8Array(32);
      crypto.getRandomValues(validKey);
      await expect(aes.validateKeyMaterial(validKey)).to.be.fulfilled;
    });
  });

  describe('Encryption Mode Validation', () => {
    it('should accept supported encryption modes', () => {
      expect(() => aes.validateMode('AES-GCM')).to.not.throw();
      expect(() => aes.validateMode('AES-CBC')).to.not.throw();
    });

    it('should reject unsupported encryption modes', () => {
      expect(() => aes.validateMode('AES-ECB')).to.throw('Unsupported encryption mode');
    });
  });

  describe('Encryption and Decryption', () => {
    it('should successfully encrypt and decrypt a message', async () => {
      const encrypted = await aes.encrypt(testMessage, testPublicKey);
      expect(encrypted).to.be.a('string');
      expect(encrypted).to.include('.'); // Should contain delimiters

      const decrypted = await aes.decrypt(encrypted, testPrivateKey);
      expect(decrypted).to.equal(testMessage);
    });

    it('should handle encryption with passphrase', async () => {
      const encrypted = await aes.encrypt(testMessage, testPublicKey);
      const decrypted = await aes.decrypt(encrypted, testPrivateKey, testPassphrase);
      expect(decrypted).to.equal(testMessage);
    });

    it('should reject invalid encrypted message format', async () => {
      await expect(aes.decrypt('invalid.format', testPrivateKey))
        .to.be.rejectedWith('Invalid encrypted message format');
    });

    it('should reject empty message or key', async () => {
      await expect(aes.encrypt('', testPublicKey))
        .to.be.rejectedWith('Message and public key are required');
      await expect(aes.encrypt(testMessage, ''))
        .to.be.rejectedWith('Message and public key are required');
    });
  });

  describe('Key Derivation', () => {
    it('should derive encryption key from public key', async () => {
      const key = await aes.deriveKeyFromPublic(testPublicKey);
      expect(key).to.be.instanceof(CryptoKey);
      expect(key.type).to.equal('secret');
      expect(key.extractable).to.be.false;
      expect(key.algorithm.name).to.equal(aes.config.preferredMode);
    });

    it('should derive decryption key from private key', async () => {
      const key = await aes.deriveKeyFromPrivate(testPrivateKey);
      expect(key).to.be.instanceof(CryptoKey);
      expect(key.type).to.equal('secret');
      expect(key.extractable).to.be.false;
      expect(key.algorithm.name).to.equal(aes.config.preferredMode);
    });

    it('should derive key with passphrase', async () => {
      const key = await aes.deriveKeyFromPrivate(testPrivateKey, testPassphrase);
      expect(key).to.be.instanceof(CryptoKey);
      expect(key.type).to.equal('secret');
      expect(key.extractable).to.be.false;
    });
  });

  describe('IV Management', () => {
    it('should generate unique IVs for each encryption', async () => {
      const encrypted1 = await aes.encrypt(testMessage, testPublicKey);
      const encrypted2 = await aes.encrypt(testMessage, testPublicKey);
      
      const iv1 = encrypted1.split('.')[1];
      const iv2 = encrypted2.split('.')[1];
      
      expect(iv1).to.not.equal(iv2);
    });

    it('should use correct IV length for GCM mode', async () => {
      const encrypted = await aes.encrypt(testMessage, testPublicKey);
      const iv = aes.base64ToArrayBuffer(encrypted.split('.')[1]);
      expect(iv.byteLength).to.equal(AES.IV_LENGTH);
    });
  });

  describe('Error Handling and Retries', () => {
    it('should handle encryption failures gracefully', async () => {
      // Mock a failing encryption
      const originalEncrypt = window.crypto.subtle.encrypt;
      window.crypto.subtle.encrypt = () => Promise.reject(new Error('Encryption failed'));
      
      await expect(aes.encrypt(testMessage, testPublicKey))
        .to.be.rejectedWith('Encryption failed');
      
      // Restore original function
      window.crypto.subtle.encrypt = originalEncrypt;
    });

    it('should retry failed operations up to max retries', async () => {
      let attempts = 0;
      const originalEncrypt = window.crypto.subtle.encrypt;
      
      window.crypto.subtle.encrypt = () => {
        attempts++;
        if (attempts < aes.config.maxRetries) {
          return Promise.reject(new Error('Temporary failure'));
        }
        return originalEncrypt.apply(window.crypto.subtle, arguments);
      };
      
      await aes.encrypt(testMessage, testPublicKey);
      expect(attempts).to.equal(aes.config.maxRetries);
      
      window.crypto.subtle.encrypt = originalEncrypt;
    });
  });

  describe('Mode Fallback', () => {
    it('should fallback to CBC mode if GCM fails', async () => {
      const originalEncrypt = window.crypto.subtle.encrypt;
      let modeUsed = '';
      
      window.crypto.subtle.encrypt = (algorithm, ...args) => {
        modeUsed = algorithm.name;
        if (algorithm.name === 'AES-GCM') {
          return Promise.reject(new Error('GCM not supported'));
        }
        return originalEncrypt.apply(window.crypto.subtle, [algorithm, ...args]);
      };
      
      await aes.encrypt(testMessage, testPublicKey);
      expect(modeUsed).to.equal('AES-CBC');
      
      window.crypto.subtle.encrypt = originalEncrypt;
    });
  });

  describe('Performance and Resource Usage', () => {
    it('should complete encryption within reasonable time', async () => {
      const startTime = performance.now();
      await aes.encrypt(testMessage, testPublicKey);
      const endTime = performance.now();
      
      expect(endTime - startTime).to.be.below(1000); // Should complete within 1 second
    });

    it('should handle large messages', async () => {
      const largeMessage = 'x'.repeat(1024 * 1024); // 1MB message
      const encrypted = await aes.encrypt(largeMessage, testPublicKey);
      const decrypted = await aes.decrypt(encrypted, testPrivateKey);
      
      expect(decrypted).to.equal(largeMessage);
    });
  });
}); 