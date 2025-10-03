/**
 * Key Management System Tests
 * 
 * Tests for the key management system including:
 * - Key rotation
 * - Key recovery
 * - Key versioning
 * - Key wrapping
 * - Key backup
 */

import { KeyRotationManager } from '../../js/crypto/key-rotation.js';
import { KeyRecoverySystem } from '../../js/crypto/key-recovery.js';
import { expect } from 'chai';

describe('Key Management System', () => {
  let keyRotationManager;
  let keyRecoverySystem;
  const testPassword = 'test-password-123';
  const testKeyId = 'test-key-1';

  beforeEach(async () => {
    keyRotationManager = new KeyRotationManager();
    keyRecoverySystem = new KeyRecoverySystem();
    await keyRotationManager.setMasterKeyFromPassword(testPassword);
  });

  describe('Key Rotation', () => {
    it('should generate a new key', async () => {
      const key = await keyRotationManager.generateKey(testKeyId);
      expect(key).to.have.property('id', testKeyId);
      expect(key).to.have.property('version', 1);
      expect(key).to.have.property('algorithm', 'AES-GCM');
      expect(key).to.have.property('created');
      expect(key).to.have.property('key');
    });

    it('should rotate a key and increment version', async () => {
      // Generate initial key
      const initialKey = await keyRotationManager.generateKey(testKeyId);
      
      // Rotate the key
      const rotatedKey = await keyRotationManager.rotateKey(testKeyId);
      
      expect(rotatedKey.version).to.equal(initialKey.version + 1);
      expect(rotatedKey.id).to.equal(testKeyId);
      expect(rotatedKey.created).to.be.greaterThan(initialKey.created);
      expect(rotatedKey.key).to.not.deep.equal(initialKey.key);
    });

    it('should maintain key history after rotation', async () => {
      await keyRotationManager.generateKey(testKeyId);
      await keyRotationManager.rotateKey(testKeyId);
      await keyRotationManager.rotateKey(testKeyId);
      
      const keyVersions = await keyRotationManager.getAllKeyVersions(testKeyId);
      expect(keyVersions).to.have.lengthOf(3);
      expect(keyVersions[0].version).to.equal(3);
      expect(keyVersions[1].version).to.equal(2);
      expect(keyVersions[2].version).to.equal(1);
    });

    it('should track key usage', async () => {
      const key = await keyRotationManager.generateKey(testKeyId);
      await keyRotationManager.getAllKeyVersions(testKeyId);
      
      const updatedKey = (await keyRotationManager.getAllKeyVersions(testKeyId))[0];
      expect(updatedKey.usageCount).to.be.greaterThan(0);
      expect(updatedKey.lastUsed).to.be.greaterThan(0);
    });
  });

  describe('Key Recovery', () => {
    it('should create a backup of a key', async () => {
      const key = await keyRotationManager.generateKey(testKeyId);
      const backup = await keyRecoverySystem.backupKeys([key], { password: testPassword });
      
      expect(backup.success).to.be.true;
      expect(backup.backupData).to.have.property('keys');
      expect(backup.backupData).to.have.property('metadata');
      expect(backup.backupData.metadata.keyCount).to.equal(1);
    });

    it('should restore keys from backup', async () => {
      // Create and backup a key
      const key = await keyRotationManager.generateKey(testKeyId);
      const backup = await keyRecoverySystem.backupKeys([key], { password: testPassword });
      
      // Restore from backup
      const restoreResult = await keyRecoverySystem.restoreFromBackup(
        backup.backupData,
        { password: testPassword }
      );
      
      expect(restoreResult.success).to.be.true;
      expect(restoreResult.restoredKeys).to.have.lengthOf(1);
      expect(restoreResult.restoredKeys[0].id).to.equal(testKeyId);
    });

    it('should verify backup integrity', async () => {
      const key = await keyRotationManager.generateKey(testKeyId);
      const backup = await keyRecoverySystem.backupKeys([key], { password: testPassword });
      
      // Tamper with backup data
      backup.backupData.keys[0].data = 'tampered-data';
      
      const restoreResult = await keyRecoverySystem.restoreFromBackup(
        backup.backupData,
        { password: testPassword }
      );
      
      expect(restoreResult.success).to.be.false;
    });
  });

  describe('Key Versioning', () => {
    it('should maintain backward compatibility', async () => {
      // Generate and rotate keys multiple times
      await keyRotationManager.generateKey(testKeyId);
      await keyRotationManager.rotateKey(testKeyId);
      await keyRotationManager.rotateKey(testKeyId);
      
      const keyVersions = await keyRotationManager.getAllKeyVersions(testKeyId);
      expect(keyVersions).to.have.lengthOf(3);
      
      // Verify all versions are accessible
      for (const key of keyVersions) {
        expect(key).to.have.property('version');
        expect(key).to.have.property('key');
        expect(key).to.have.property('algorithm');
      }
    });

    it('should handle key expiration', async () => {
      const key = await keyRotationManager.generateKey(testKeyId);
      const expirationDate = Date.now() + 1000; // 1 second from now
      
      // Set expiration
      key.expires = expirationDate;
      await keyRotationManager.updateKey(testKeyId, key);
      
      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 1100));
      
      const keyVersions = await keyRotationManager.getAllKeyVersions(testKeyId);
      expect(keyVersions[0].expires).to.be.lessThan(Date.now());
    });
  });

  describe('Key Wrapping', () => {
    it('should wrap and unwrap keys securely', async () => {
      const key = await keyRotationManager.generateKey(testKeyId);
      const wrappedKey = key.key;
      
      // Verify wrapped key is different from original
      expect(wrappedKey).to.not.equal(key.key);
      
      // Unwrap and verify
      const unwrappedKey = await keyRotationManager.unwrapKeyMaterial(wrappedKey);
      expect(unwrappedKey).to.be.instanceof(ArrayBuffer);
      expect(unwrappedKey.byteLength).to.equal(32);
    });

    it('should reject invalid wrapped keys', async () => {
      const invalidWrappedKey = new Uint8Array(32).buffer;
      await expect(keyRotationManager.unwrapKeyMaterial(invalidWrappedKey))
        .to.be.rejectedWith('Failed to unwrap key');
    });
  });

  describe('Key Backup and Restore', () => {
    it('should create and verify backups', async () => {
      const key = await keyRotationManager.generateKey(testKeyId);
      const backup = await keyRecoverySystem.backupKeys([key], { password: testPassword });
      
      // Verify backup format
      expect(backup.backupData.metadata).to.have.property('timestamp');
      expect(backup.backupData.metadata).to.have.property('version');
      expect(backup.backupData.metadata).to.have.property('encryptionAlgorithm');
    });

    it('should rotate backups automatically', async () => {
      // Create initial backup
      const key = await keyRotationManager.generateKey(testKeyId);
      await keyRecoverySystem.backupKeys([key], { password: testPassword });
      
      // Force backup rotation
      await keyRecoverySystem.rotateBackups();
      
      // Verify new backup exists
      const backups = await keyRecoverySystem.listBackups();
      expect(backups).to.have.lengthOf(1);
      expect(backups[0].metadata.timestamp).to.be.greaterThan(Date.now() - 1000);
    });

    it('should handle backup restoration with different passwords', async () => {
      const key = await keyRotationManager.generateKey(testKeyId);
      const backup = await keyRecoverySystem.backupKeys([key], { password: testPassword });
      
      // Try restoring with wrong password
      const wrongPasswordResult = await keyRecoverySystem.restoreFromBackup(
        backup.backupData,
        { password: 'wrong-password' }
      );
      
      expect(wrongPasswordResult.success).to.be.false;
    });
  });

  describe('Error Handling', () => {
    it('should handle missing keys gracefully', async () => {
      await expect(keyRotationManager.rotateKey('non-existent-key'))
        .to.be.rejectedWith('Key non-existent-key not found');
    });

    it('should handle invalid backup data', async () => {
      const invalidBackup = {
        keys: [],
        metadata: { timestamp: Date.now(), keyCount: 0 }
      };
      
      const result = await keyRecoverySystem.restoreFromBackup(
        invalidBackup,
        { password: testPassword }
      );
      
      expect(result.success).to.be.false;
    });

    it('should handle concurrent key operations', async () => {
      const keyPromises = [];
      for (let i = 0; i < 5; i++) {
        keyPromises.push(keyRotationManager.generateKey(`test-key-${i}`));
      }
      
      const results = await Promise.all(keyPromises);
      expect(results).to.have.lengthOf(5);
      
      // Verify no conflicts occurred
      const uniqueIds = new Set(results.map(k => k.id));
      expect(uniqueIds.size).to.equal(5);
    });
  });

  describe('Performance', () => {
    it('should complete key operations within reasonable time', async () => {
      const startTime = performance.now();
      
      await keyRotationManager.generateKey(testKeyId);
      await keyRotationManager.rotateKey(testKeyId);
      const backup = await keyRecoverySystem.backupKeys(
        [await keyRotationManager.getAllKeyVersions(testKeyId)[0]],
        { password: testPassword }
      );
      await keyRecoverySystem.restoreFromBackup(backup.backupData, { password: testPassword });
      
      const endTime = performance.now();
      expect(endTime - startTime).to.be.below(5000); // Should complete within 5 seconds
    });

    it('should handle multiple key rotations efficiently', async () => {
      const startTime = performance.now();
      
      await keyRotationManager.generateKey(testKeyId);
      for (let i = 0; i < 10; i++) {
        await keyRotationManager.rotateKey(testKeyId);
      }
      
      const endTime = performance.now();
      expect(endTime - startTime).to.be.below(1000); // Should complete within 1 second
    });
  });
}); 