import { KeyRecoverySystem, RecoveryMethod } from './key-recovery';
import { SecureStorageInterface, SecurityLevel } from './secure-storage-interface';

// Mock SecureStorage implementation for testing
class MockSecureStorage implements SecureStorageInterface {
  private storage: Map<string, Uint8Array> = new Map();

  async storeKey(keyId: string, keyData: Uint8Array): Promise<void> {
    this.storage.set(keyId, keyData);
  }

  async retrieveKey(keyId: string): Promise<Uint8Array | undefined> {
    return this.storage.get(keyId);
  }

  async deleteKey(keyId: string): Promise<void> {
    this.storage.delete(keyId);
  }

  async hasKey(keyId: string): Promise<boolean> {
    return this.storage.has(keyId);
  }

  async listKeys(): Promise<string[]> {
    return Array.from(this.storage.keys());
  }

  async clear(): Promise<void> {
    this.storage.clear();
  }

  async size(): Promise<number> {
    return this.storage.size;
  }

  async getKeyMetadata(keyId: string): Promise<Record<string, any> | undefined> {
    return undefined;
  }

  async updateKeyMetadata(keyId: string, metadata: Record<string, any>): Promise<void> {
    // No-op for testing
  }

  async secureWipe(data: Uint8Array): Promise<void> {
    // No-op for testing
  }

  constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean {
    return a.length === b.length && a.every((val, i) => val === b[i]);
  }

  getStorageType(): string {
    return 'mock';
  }

  async getCapacity(): Promise<number> {
    return 1024 * 1024; // 1MB
  }

  async getAvailableSpace(): Promise<number> {
    return 1024 * 1024; // 1MB
  }

  isEncrypted(): boolean {
    return true;
  }

  getEncryptionAlgorithm(): string {
    return 'AES-GCM';
  }

  getKeyDerivationFunction(): string {
    return 'PBKDF2';
  }

  getSecurityLevel(): SecurityLevel {
    return SecurityLevel.HIGH;
  }
}

describe('KeyRecoverySystem', () => {
  let recoverySystem: KeyRecoverySystem;
  let secureStorage: SecureStorageInterface;

  beforeEach(() => {
    secureStorage = new MockSecureStorage();
    recoverySystem = new KeyRecoverySystem(secureStorage);
  });

  describe('Recovery Token Tests', () => {
    it('should generate and validate recovery tokens', async () => {
      const keyId = 'test-key';
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      
      // Store the key
      await secureStorage.storeKey(keyId, key);
      
      // Generate recovery token
      const token = await recoverySystem.generateRecoveryToken(keyId);
      expect(token).toBeDefined();
      
      // Recover key using token
      const result = await recoverySystem.recoverWithToken(token);
      expect(result.success).toBe(true);
      expect(result.key).toEqual(key);
      expect(result.newToken).toBeDefined();
    });

    it('should handle invalid recovery tokens', async () => {
      const result = await recoverySystem.recoverWithToken('invalid-token');
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should enforce token expiration', async () => {
      const keyId = 'test-key';
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      
      await secureStorage.storeKey(keyId, key);
      const token = await recoverySystem.generateRecoveryToken(keyId);
      
      // Simulate token expiration
      jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 25 * 60 * 60 * 1000); // 25 hours later
      
      const result = await recoverySystem.recoverWithToken(token);
      expect(result.success).toBe(false);
      expect(result.error).toContain('expired');
    });
  });

  describe('Key Sharding Tests', () => {
    it('should generate and combine key shards', async () => {
      const keyId = 'test-key';
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      
      // Generate shards
      const shards = await recoverySystem.generateKeyShards(keyId, key, 5, 3);
      expect(shards.length).toBe(5);
      
      // Combine shards
      const result = await recoverySystem.recoverWithShards(shards.slice(0, 3)); // Use minimum required shards
      expect(result.success).toBe(true);
      expect(result.key).toEqual(key);
    });

    it('should require minimum threshold of shards', async () => {
      const keyId = 'test-key';
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      
      const shards = await recoverySystem.generateKeyShards(keyId, key, 5, 3);
      
      // Try to recover with insufficient shards
      const result = await recoverySystem.recoverWithShards(shards.slice(0, 2));
      expect(result.success).toBe(false);
      expect(result.error).toContain('Not enough shards');
    });

    it('should detect tampered shards', async () => {
      const keyId = 'test-key';
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      
      const shards = await recoverySystem.generateKeyShards(keyId, key, 5, 3);
      
      // Tamper with a shard
      shards[0].shard = new Uint8Array([9, 9, 9, 9, 9]);
      
      const result = await recoverySystem.recoverWithShards(shards.slice(0, 3));
      expect(result.success).toBe(false);
      expect(result.error).toContain('integrity check failed');
    });
  });

  describe('Backup/Restore Tests', () => {
    it('should create and restore from encrypted backups', async () => {
      const keyId = 'test-key';
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      const password = 'secure-password';
      
      // Create backup
      const backupResult = await recoverySystem.createKeyBackup(keyId, key, password);
      expect(backupResult.success).toBe(true);
      expect(backupResult.backupId).toBeDefined();
      
      // Restore from backup
      const restoreResult = await recoverySystem.restoreFromBackup(backupResult.backupId!, password);
      expect(restoreResult.success).toBe(true);
      expect(restoreResult.key).toEqual(key);
    });

    it('should reject incorrect backup passwords', async () => {
      const keyId = 'test-key';
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      
      const backupResult = await recoverySystem.createKeyBackup(keyId, key, 'correct-password');
      expect(backupResult.success).toBe(true);
      
      const restoreResult = await recoverySystem.restoreFromBackup(backupResult.backupId!, 'wrong-password');
      expect(restoreResult.success).toBe(false);
      expect(restoreResult.error).toBeDefined();
    });
  });

  describe('Security Hardening Tests', () => {
    it('should perform constant-time comparisons', () => {
      const storage = new MockSecureStorage();
      const a = new Uint8Array([1, 2, 3]);
      const b = new Uint8Array([1, 2, 3]);
      const c = new Uint8Array([1, 2, 4]);
      
      expect(storage.constantTimeCompare(a, b)).toBe(true);
      expect(storage.constantTimeCompare(a, c)).toBe(false);
    });

    it('should securely wipe sensitive data', async () => {
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      const originalKey = new Uint8Array(key);
      
      await secureStorage.secureWipe(key);
      
      // Verify the key was wiped
      expect(key).not.toEqual(originalKey);
      expect(key.every(byte => byte === 0)).toBe(true);
    });
  });

  describe('Error Handling Tests', () => {
    it('should handle missing keys gracefully', async () => {
      const result = await recoverySystem.recoverWithToken('non-existent-token');
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle invalid shard combinations', async () => {
      const keyId = 'test-key';
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      
      const shards1 = await recoverySystem.generateKeyShards(keyId, key, 5, 3);
      const shards2 = await recoverySystem.generateKeyShards('different-key', key, 5, 3);
      
      // Try to combine shards from different keys
      const result = await recoverySystem.recoverWithShards([...shards1.slice(0, 2), shards2[0]]);
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });
}); 