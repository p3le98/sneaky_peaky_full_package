import { SecureStorage, TPMStorage, WebCryptoStorage, MemoryHardenedStorage, UnifiedSecureStorage, SecurityLevel } from './secure-storage';
import { SecureStorageInterface } from './secure-storage-interface';

describe('Secure Storage Tests', () => {
  let storage: SecureStorage;
  
  beforeEach(() => {
    // Use WebCryptoStorage for testing as it's most widely available
    storage = new WebCryptoStorage();
  });

  describe('Basic Storage Operations', () => {
    it('should store and retrieve a key', async () => {
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      const handle = await storage.storeKey(key);
      const retrieved = await storage.retrieveKey(handle);
      expect(retrieved).toEqual(key);
    });

    it('should delete a key', async () => {
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      const handle = await storage.storeKey(key);
      await storage.deleteKey(handle);
      const retrieved = await storage.retrieveKey(handle);
      expect(retrieved).toBeNull();
    });

    it('should handle key expiration', async () => {
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      const handle = await storage.storeKey(key, 100); // 100ms lifetime
      await new Promise(resolve => setTimeout(resolve, 150));
      const retrieved = await storage.retrieveKey(handle);
      expect(retrieved).toBeNull();
    });
  });

  describe('Security Hardening Tests', () => {
    it('should perform constant-time comparison', () => {
      const a = new Uint8Array([1, 2, 3, 4, 5]);
      const b = new Uint8Array([1, 2, 3, 4, 5]);
      const c = new Uint8Array([1, 2, 3, 4, 6]);
      
      expect(storage.constantTimeCompare(a, b)).toBe(true);
      expect(storage.constantTimeCompare(a, c)).toBe(false);
      
      // Test timing independence
      const start1 = performance.now();
      storage.constantTimeCompare(a, b);
      const time1 = performance.now() - start1;
      
      const start2 = performance.now();
      storage.constantTimeCompare(a, c);
      const time2 = performance.now() - start2;
      
      // Times should be similar regardless of result
      expect(Math.abs(time1 - time2)).toBeLessThan(1);
    });

    it('should securely wipe memory', async () => {
      const data = new Uint8Array([1, 2, 3, 4, 5]);
      const original = new Uint8Array(data);
      
      await storage.secureWipe(data);
      
      // Data should be zeroed out
      expect(data.every(byte => byte === 0)).toBe(true);
      
      // Original data should not be accessible
      expect(data).not.toEqual(original);
    });

    it('should handle hardware-backed key storage', async () => {
      const tpmStorage = new TPMStorage();
      if (await tpmStorage.isHardwareSecurityAvailable()) {
        const keyId = 'test-key';
        const keyHandle = await tpmStorage.generateKey(keyId);
        expect(keyHandle).toBeDefined();
        
        const data = new Uint8Array([1, 2, 3, 4, 5]);
        const signature = await tpmStorage.sign(keyHandle, data);
        expect(signature).toBeDefined();
        
        const isValid = await tpmStorage.verify(keyHandle, data, signature);
        expect(isValid).toBe(true);
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid handles gracefully', async () => {
      const retrieved = await storage.retrieveKey('invalid-handle');
      expect(retrieved).toBeNull();
    });

    it('should handle invalid key data', async () => {
      await expect(storage.storeKey(null as any)).rejects.toThrow();
    });

    it('should handle concurrent access', async () => {
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      const handle = await storage.storeKey(key);
      
      const promises = Array(10).fill(null).map(async () => {
        return storage.retrieveKey(handle);
      });
      
      const results = await Promise.all(promises);
      expect(results.every(result => result !== null)).toBe(true);
    });
  });

  describe('Storage Strategy Tests', () => {
    it('should use appropriate security level', () => {
      const tpmStorage = new TPMStorage();
      const webCryptoStorage = new WebCryptoStorage();
      const memoryStorage = new MemoryHardenedStorage();
      
      expect(tpmStorage.getSecurityLevel()).toBe(SecurityLevel.HIGH);
      expect(webCryptoStorage.getSecurityLevel()).toBe(SecurityLevel.MEDIUM);
      expect(memoryStorage.getSecurityLevel()).toBe(SecurityLevel.LOW);
    });

    it('should detect hardware security availability', async () => {
      const tpmStorage = new TPMStorage();
      const isAvailable = await tpmStorage.isHardwareSecurityAvailable();
      expect(typeof isAvailable).toBe('boolean');
    });
  });

  describe('Unified Storage Tests', () => {
    it('should select appropriate storage strategy', () => {
      const unified = new UnifiedSecureStorage();
      expect(unified.getSecurityLevel()).toBeDefined();
    });

    it('should handle strategy fallback', async () => {
      const unified = new UnifiedSecureStorage(SecurityLevel.HIGH);
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      const handle = await unified.storeKey(key);
      const retrieved = await unified.retrieveKey(handle);
      expect(retrieved).toEqual(key);
    });
  });
});

describe('SecureStorageInterface', () => {
  let storage: SecureStorageInterface;

  beforeEach(() => {
    storage = new MockSecureStorage();
  });

  describe('Basic Storage Operations', () => {
    it('should store and retrieve keys', async () => {
      const keyId = 'test-key';
      const keyData = new Uint8Array([1, 2, 3, 4, 5]);

      await storage.storeKey(keyId, keyData);
      const retrieved = await storage.retrieveKey(keyId);

      expect(retrieved).toBeDefined();
      expect(retrieved).toEqual(keyData);
    });

    it('should handle non-existent keys', async () => {
      const retrieved = await storage.retrieveKey('non-existent-key');
      expect(retrieved).toBeUndefined();
    });

    it('should delete keys', async () => {
      const keyId = 'test-key';
      const keyData = new Uint8Array([1, 2, 3, 4, 5]);

      await storage.storeKey(keyId, keyData);
      await storage.deleteKey(keyId);

      const retrieved = await storage.retrieveKey(keyId);
      expect(retrieved).toBeUndefined();
    });

    it('should check key existence', async () => {
      const keyId = 'test-key';
      const keyData = new Uint8Array([1, 2, 3, 4, 5]);

      expect(await storage.hasKey(keyId)).toBe(false);
      await storage.storeKey(keyId, keyData);
      expect(await storage.hasKey(keyId)).toBe(true);
    });

    it('should list stored keys', async () => {
      const keyIds = ['key1', 'key2', 'key3'];
      const keyData = new Uint8Array([1, 2, 3, 4, 5]);

      for (const keyId of keyIds) {
        await storage.storeKey(keyId, keyData);
      }

      const listedKeys = await storage.listKeys();
      expect(listedKeys).toHaveLength(3);
      expect(listedKeys).toEqual(expect.arrayContaining(keyIds));
    });

    it('should clear all keys', async () => {
      const keyIds = ['key1', 'key2', 'key3'];
      const keyData = new Uint8Array([1, 2, 3, 4, 5]);

      for (const keyId of keyIds) {
        await storage.storeKey(keyId, keyData);
      }

      await storage.clear();
      expect(await storage.size()).toBe(0);
      expect(await storage.listKeys()).toHaveLength(0);
    });
  });

  describe('Metadata Operations', () => {
    it('should store and retrieve key metadata', async () => {
      const keyId = 'test-key';
      const keyData = new Uint8Array([1, 2, 3, 4, 5]);
      const metadata = { created: new Date(), version: '1.0' };

      await storage.storeKey(keyId, keyData);
      await storage.updateKeyMetadata(keyId, metadata);

      const retrievedMetadata = await storage.getKeyMetadata(keyId);
      expect(retrievedMetadata).toEqual(metadata);
    });

    it('should handle non-existent metadata', async () => {
      const metadata = await storage.getKeyMetadata('non-existent-key');
      expect(metadata).toBeUndefined();
    });

    it('should update existing metadata', async () => {
      const keyId = 'test-key';
      const keyData = new Uint8Array([1, 2, 3, 4, 5]);
      const initialMetadata = { version: '1.0' };
      const updatedMetadata = { version: '2.0' };

      await storage.storeKey(keyId, keyData);
      await storage.updateKeyMetadata(keyId, initialMetadata);
      await storage.updateKeyMetadata(keyId, updatedMetadata);

      const retrievedMetadata = await storage.getKeyMetadata(keyId);
      expect(retrievedMetadata).toEqual(updatedMetadata);
    });
  });

  describe('Security Features', () => {
    it('should perform constant-time comparisons', () => {
      const a = new Uint8Array([1, 2, 3]);
      const b = new Uint8Array([1, 2, 3]);
      const c = new Uint8Array([1, 2, 4]);

      expect(storage.constantTimeCompare(a, b)).toBe(true);
      expect(storage.constantTimeCompare(a, c)).toBe(false);
      expect(storage.constantTimeCompare(a, new Uint8Array([1, 2]))).toBe(false);
    });

    it('should securely wipe data', async () => {
      const data = new Uint8Array([1, 2, 3, 4, 5]);
      const originalData = new Uint8Array(data);

      await storage.secureWipe(data);

      expect(data).not.toEqual(originalData);
      expect(data.every(byte => byte === 0)).toBe(true);
    });

    it('should report correct security level', () => {
      expect(storage.getSecurityLevel()).toBe(SecurityLevel.HIGH);
    });

    it('should report encryption status', () => {
      expect(storage.isEncrypted()).toBe(true);
      expect(storage.getEncryptionAlgorithm()).toBe('AES-GCM');
      expect(storage.getKeyDerivationFunction()).toBe('PBKDF2');
    });
  });

  describe('Storage Management', () => {
    it('should report storage capacity', async () => {
      const capacity = await storage.getCapacity();
      expect(capacity).toBe(1024 * 1024); // 1MB
    });

    it('should report available space', async () => {
      const availableSpace = await storage.getAvailableSpace();
      expect(availableSpace).toBe(1024 * 1024); // 1MB
    });

    it('should report storage type', () => {
      expect(storage.getStorageType()).toBe('mock');
    });
  });
});

// Mock implementation for testing
class MockSecureStorage implements SecureStorageInterface {
  private storage: Map<string, Uint8Array> = new Map();
  private metadata: Map<string, Record<string, any>> = new Map();

  async storeKey(keyId: string, keyData: Uint8Array): Promise<void> {
    this.storage.set(keyId, keyData);
  }

  async retrieveKey(keyId: string): Promise<Uint8Array | undefined> {
    return this.storage.get(keyId);
  }

  async deleteKey(keyId: string): Promise<void> {
    this.storage.delete(keyId);
    this.metadata.delete(keyId);
  }

  async hasKey(keyId: string): Promise<boolean> {
    return this.storage.has(keyId);
  }

  async listKeys(): Promise<string[]> {
    return Array.from(this.storage.keys());
  }

  async clear(): Promise<void> {
    this.storage.clear();
    this.metadata.clear();
  }

  async size(): Promise<number> {
    return this.storage.size;
  }

  async getKeyMetadata(keyId: string): Promise<Record<string, any> | undefined> {
    return this.metadata.get(keyId);
  }

  async updateKeyMetadata(keyId: string, metadata: Record<string, any>): Promise<void> {
    this.metadata.set(keyId, metadata);
  }

  async secureWipe(data: Uint8Array): Promise<void> {
    for (let i = 0; i < data.length; i++) {
      data[i] = 0;
    }
  }

  constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result === 0;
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