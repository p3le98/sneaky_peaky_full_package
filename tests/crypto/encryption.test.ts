import { describe, it, expect, beforeEach } from 'vitest';
import { CryptoManager } from '../../src/crypto/CryptoManager';
import { KeyManager } from '../../src/crypto/KeyManager';
import { MessageEncryption } from '../../src/crypto/MessageEncryption';

describe('Encryption/Decryption Tests', () => {
  let cryptoManager: CryptoManager;
  let keyManager: KeyManager;
  let messageEncryption: MessageEncryption;
  
  const testMessage = 'Sensitive test message';
  const testMetadata = {
    timestamp: Date.now(),
    priority: 'high',
    routing: 'tor'
  };

  beforeEach(async () => {
    cryptoManager = new CryptoManager();
    keyManager = new KeyManager();
    messageEncryption = new MessageEncryption(cryptoManager, keyManager);
    await cryptoManager.initialize();
    await keyManager.initialize();
  });

  describe('Message Encryption', () => {
    it('should successfully encrypt and decrypt a message', async () => {
      const { encrypted, metadata } = await messageEncryption.encrypt(testMessage, testMetadata);
      expect(encrypted).toBeDefined();
      expect(metadata).toBeDefined();

      const decrypted = await messageEncryption.decrypt(encrypted, metadata);
      expect(decrypted).toBe(testMessage);
    });

    it('should maintain message integrity', async () => {
      const { encrypted, metadata } = await messageEncryption.encrypt(testMessage, testMetadata);
      
      // Simulate tampering
      const tampered = encrypted.slice(0, -1) + 'X';
      
      await expect(
        messageEncryption.decrypt(tampered, metadata)
      ).rejects.toThrow('Message integrity check failed');
    });

    it('should handle different message sizes', async () => {
      const sizes = [1, 100, 1000, 10000];
      
      for (const size of sizes) {
        const message = 'X'.repeat(size);
        const { encrypted, metadata } = await messageEncryption.encrypt(message, testMetadata);
        const decrypted = await messageEncryption.decrypt(encrypted, metadata);
        expect(decrypted).toBe(message);
      }
    });
  });

  describe('Key Management', () => {
    it('should rotate keys periodically', async () => {
      const initialKey = await keyManager.getCurrentKey();
      await keyManager.rotateKey();
      const newKey = await keyManager.getCurrentKey();
      
      expect(initialKey).not.toEqual(newKey);
    });

    it('should maintain key history for message decryption', async () => {
      const { encrypted, metadata } = await messageEncryption.encrypt(testMessage, testMetadata);
      await keyManager.rotateKey();
      
      const decrypted = await messageEncryption.decrypt(encrypted, metadata);
      expect(decrypted).toBe(testMessage);
    });
  });

  describe('Metadata Protection', () => {
    it('should protect sensitive metadata', async () => {
      const { encrypted, metadata } = await messageEncryption.encrypt(testMessage, testMetadata);
      
      expect(metadata.timestamp).not.toBe(testMetadata.timestamp);
      expect(metadata.priority).not.toBe(testMetadata.priority);
    });

    it('should maintain necessary routing information', async () => {
      const { encrypted, metadata } = await messageEncryption.encrypt(testMessage, testMetadata);
      
      expect(metadata.routing).toBe(testMetadata.routing);
    });
  });

  describe('Performance', () => {
    it('should handle rapid message encryption/decryption', async () => {
      const messages = Array(100).fill(testMessage);
      const start = performance.now();
      
      for (const message of messages) {
        const { encrypted, metadata } = await messageEncryption.encrypt(message, testMetadata);
        await messageEncryption.decrypt(encrypted, metadata);
      }
      
      const duration = performance.now() - start;
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid encrypted data', async () => {
      const invalidData = 'invalid-encrypted-data';
      
      await expect(
        messageEncryption.decrypt(invalidData, testMetadata)
      ).rejects.toThrow();
    });

    it('should handle missing metadata', async () => {
      const { encrypted } = await messageEncryption.encrypt(testMessage, testMetadata);
      
      await expect(
        messageEncryption.decrypt(encrypted, {})
      ).rejects.toThrow();
    });
  });
}); 