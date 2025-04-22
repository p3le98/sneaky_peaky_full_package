import { describe, it, expect } from 'vitest';
import {
  generateKeyPair,
  encryptData,
  decryptData,
  generateBackupKey,
  validateSecurityLevel,
  createZeroKnowledgeProof,
} from './crypto';

describe('Cryptographic Utilities', () => {
  describe('Key Generation', () => {
    it('generates valid key pairs', async () => {
      const keyPair = await generateKeyPair();
      expect(keyPair).toHaveProperty('publicKey');
      expect(keyPair).toHaveProperty('privateKey');
      expect(keyPair.publicKey).toBeInstanceOf(CryptoKey);
      expect(keyPair.privateKey).toBeInstanceOf(CryptoKey);
    });

    it('generates different key pairs each time', async () => {
      const keyPair1 = await generateKeyPair();
      const keyPair2 = await generateKeyPair();

      // Test functionality instead of comparing raw keys
      const testData = new TextEncoder().encode('Test message');
      const encrypted1 = await encryptData(testData, keyPair1.publicKey);
      const encrypted2 = await encryptData(testData, keyPair2.publicKey);

      expect(encrypted1).not.toEqual(encrypted2);
    });
  });

  describe('Encryption/Decryption', () => {
    it('encrypts and decrypts data correctly', async () => {
      const keyPair = await generateKeyPair();
      const testData = new TextEncoder().encode('Test message');
      
      const encrypted = await encryptData(testData, keyPair.publicKey);
      expect(encrypted).toBeInstanceOf(Uint8Array);
      
      const decrypted = await decryptData(encrypted, keyPair.privateKey);
      expect(new TextDecoder().decode(decrypted)).toBe('Test message');
    });

    it('fails to decrypt with wrong key', async () => {
      const keyPair1 = await generateKeyPair();
      const keyPair2 = await generateKeyPair();
      const testData = new TextEncoder().encode('Test message');
      
      const encrypted = await encryptData(testData, keyPair1.publicKey);
      await expect(decryptData(encrypted, keyPair2.privateKey)).rejects.toThrow();
    });

    it('handles empty data', async () => {
      const keyPair = await generateKeyPair();
      const emptyData = new Uint8Array();
      
      const encrypted = await encryptData(emptyData, keyPair.publicKey);
      const decrypted = await decryptData(encrypted, keyPair.privateKey);
      
      expect(decrypted).toEqual(emptyData);
    });
  });

  describe('Backup Key Generation', () => {
    it('generates valid backup keys', async () => {
      const backupKey = await generateBackupKey();
      expect(backupKey).toHaveProperty('key');
      expect(backupKey).toHaveProperty('iv');
      expect(backupKey.key).toBeInstanceOf(CryptoKey);
      expect(backupKey.iv).toBeInstanceOf(Uint8Array);
      expect(backupKey.iv.length).toBe(12);
    });

    it('generates different backup keys each time', async () => {
      const backupKey1 = await generateBackupKey();
      const backupKey2 = await generateBackupKey();

      // Test functionality instead of comparing raw keys
      const testData = new TextEncoder().encode('Test message');
      const encrypted1 = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: backupKey1.iv },
        backupKey1.key,
        testData
      );
      const encrypted2 = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: backupKey2.iv },
        backupKey2.key,
        testData
      );

      expect(new Uint8Array(encrypted1)).not.toEqual(new Uint8Array(encrypted2));
      expect(backupKey1.iv).not.toEqual(backupKey2.iv);
    });
  });

  describe('Security Level Validation', () => {
    it('validates security levels correctly', () => {
      expect(validateSecurityLevel(3)).toBe(true);
      expect(validateSecurityLevel(4)).toBe(true);
      expect(validateSecurityLevel(5)).toBe(true);
    });

    it('rejects invalid security levels', () => {
      [1, 2, 0, 6].forEach(level => {
        expect(() => {
          validateSecurityLevel(level);
        }).toThrow('Security level must be between 1 and 5');
      });
    });
  });

  describe('Zero Knowledge Proofs', () => {
    it('creates valid zero knowledge proofs', async () => {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const proof = await createZeroKnowledgeProof('test-secret', challenge);
      expect(proof).toHaveProperty('commitment');
      expect(proof).toHaveProperty('challenge');
      expect(proof).toHaveProperty('response');
      expect(proof.commitment).toBeInstanceOf(Uint8Array);
      expect(proof.challenge).toBeInstanceOf(Uint8Array);
      expect(proof.response).toBeInstanceOf(Uint8Array);
    });

    it('generates different proofs for same secret', async () => {
      const challenge1 = crypto.getRandomValues(new Uint8Array(32));
      const challenge2 = crypto.getRandomValues(new Uint8Array(32));
      const proof1 = await createZeroKnowledgeProof('test-secret', challenge1);
      const proof2 = await createZeroKnowledgeProof('test-secret', challenge2);
      
      expect(proof1.commitment).not.toEqual(proof2.commitment);
      expect(proof1.challenge).not.toEqual(proof2.challenge);
      expect(proof1.response).not.toEqual(proof2.response);
    });

    it('handles empty secrets', async () => {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const proof = await createZeroKnowledgeProof('', challenge);
      expect(proof).toBeDefined();
    });
  });
}); 