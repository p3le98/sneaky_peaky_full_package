import { describe, it, expect } from 'vitest';
import {
  generateKeyPair,
  encryptData,
  decryptData,
  generateBackupKey,
  validateSecurityLevel,
  createZeroKnowledgeProof,
} from './crypto';

describe('Crypto Utilities', () => {
  describe('Key Generation', () => {
    it('should generate a valid key pair', async () => {
      const keyPair = await generateKeyPair();
      expect(keyPair).toHaveProperty('publicKey');
      expect(keyPair).toHaveProperty('privateKey');
      expect(keyPair.publicKey).toBeInstanceOf(CryptoKey);
      expect(keyPair.privateKey).toBeInstanceOf(CryptoKey);
    });

    it('should generate a valid backup key', async () => {
      const backupKey = await generateBackupKey();
      expect(backupKey).toHaveProperty('key');
      expect(backupKey).toHaveProperty('iv');
      expect(backupKey.key).toBeInstanceOf(CryptoKey);
      expect(backupKey.iv).toBeInstanceOf(Uint8Array);
      expect(backupKey.iv.length).toBe(12); // GCM IV length
    });
  });

  describe('Encryption and Decryption', () => {
    it('should encrypt and decrypt data correctly', async () => {
      const keyPair = await generateKeyPair();
      const testData = new TextEncoder().encode('Test message');
      
      const encrypted = await encryptData(testData, keyPair.publicKey);
      expect(encrypted).toBeInstanceOf(Uint8Array);
      
      const decrypted = await decryptData(encrypted, keyPair.privateKey);
      expect(new TextDecoder().decode(decrypted)).toBe('Test message');
    });
  });

  describe('Security Level Validation', () => {
    it('should validate security levels correctly', () => {
      expect(validateSecurityLevel(3)).toBe(true);
      expect(validateSecurityLevel(4)).toBe(true);
      expect(validateSecurityLevel(5)).toBe(true);
    });

    it('should reject invalid security levels', () => {
      [1, 2, 0, 6].forEach(level => {
        expect(() => {
          validateSecurityLevel(level);
        }).toThrow('Security level must be between 1 and 5');
      });
    });
  });

  describe('Zero Knowledge Proof', () => {
    it('should create a valid zero knowledge proof', async () => {
      const proof = await createZeroKnowledgeProof('test-secret');
      expect(proof).toHaveProperty('commitment');
      expect(proof).toHaveProperty('challenge');
      expect(proof).toHaveProperty('response');
      expect(proof.commitment).toBeInstanceOf(Uint8Array);
      expect(proof.challenge).toBeInstanceOf(Uint8Array);
      expect(proof.response).toBeInstanceOf(Uint8Array);
    });
  });
}); 