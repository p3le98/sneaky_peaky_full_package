import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import mockEnv from '../setup';

// Mock for Date to control time
const RealDate = global.Date;

// Mock for IndexedDB key storage
const keyStore = new Map<string, any>();
const mockIDBObjectStore = {
  get: vi.fn().mockImplementation((key) => {
    const request = {
      result: keyStore.get(key),
      error: null
    };
    
    setTimeout(() => {
      if (request.onsuccess) {
        request.onsuccess({ target: request });
      }
    }, 0);
    
    return request;
  }),
  put: vi.fn().mockImplementation((value, key) => {
    keyStore.set(key ?? value.id, value);
    
    const request = {
      result: key,
      error: null
    };
    
    setTimeout(() => {
      if (request.onsuccess) {
        request.onsuccess({ target: request });
      }
    }, 0);
    
    return request;
  }),
  delete: vi.fn().mockImplementation((key) => {
    keyStore.delete(key);
    
    const request = {
      result: undefined,
      error: null
    };
    
    setTimeout(() => {
      if (request.onsuccess) {
        request.onsuccess({ target: request });
      }
    }, 0);
    
    return request;
  })
};

const mockIDBTransaction = {
  objectStore: vi.fn().mockReturnValue(mockIDBObjectStore)
};

const mockIDBDatabase = {
  transaction: vi.fn().mockReturnValue(mockIDBTransaction)
};

const mockIDBRequest = {
  result: mockIDBDatabase,
  error: null
};

// Mock IndexedDB
global.indexedDB = {
  open: vi.fn().mockImplementation(() => {
    setTimeout(() => {
      if (mockIDBRequest.onsuccess) {
        mockIDBRequest.onsuccess({ target: mockIDBRequest });
      }
    }, 0);
    
    return mockIDBRequest;
  })
} as any;

describe('Key Rotation and Expiration Tests', () => {
  beforeEach(() => {
    // Clear all stored keys
    keyStore.clear();
    
    // Reset mocks
    vi.clearAllMocks();
    
    // Set up a fixed timestamp for predictable testing
    const testDate = new Date(2023, 0, 1).getTime(); // January 1, 2023
    global.Date = class extends RealDate {
      constructor() {
        super();
        return new RealDate(testDate);
      }
      
      static now() {
        return testDate;
      }
    } as any;
  });
  
  afterEach(() => {
    // Restore the original Date
    global.Date = RealDate;
  });
  
  describe('Key Generation', () => {
    it('should generate keys with proper expiration', async () => {
      // Import the module
      const { KeyManager } = await import('../../src/utils/key-manager');
      
      // Create a new KeyManager instance
      const keyManager = new KeyManager();
      
      // Generate a key with 30-day expiration
      const key = await keyManager.generateKey('test-key', { expirationDays: 30 });
      
      // Verify the key has the expected expiration date
      const expectedExpiration = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      expect(key.expiresAt.getTime()).toBe(expectedExpiration.getTime());
      
      // Verify the key was stored
      expect(keyStore.has('test-key')).toBe(true);
    });
    
    it('should generate keys with default expiration when not specified', async () => {
      // Import the module
      const { KeyManager } = await import('../../src/utils/key-manager');
      
      // Create a new KeyManager instance
      const keyManager = new KeyManager();
      
      // Generate a key without specifying expiration
      const key = await keyManager.generateKey('default-expiration');
      
      // Verify the key has the default expiration (90 days)
      const expectedExpiration = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
      expect(key.expiresAt.getTime()).toBe(expectedExpiration.getTime());
    });
  });
  
  describe('Key Rotation', () => {
    it('should rotate keys when they are about to expire', async () => {
      // Import the module
      const { KeyManager } = await import('../../src/utils/key-manager');
      
      // Create a new KeyManager instance
      const keyManager = new KeyManager();
      
      // Create a key that's about to expire
      const expiringKey = {
        id: 'expiring-key',
        key: new Uint8Array(32).fill(1), // Mock key material
        createdAt: new Date(Date.now() - 89 * 24 * 60 * 60 * 1000), // 89 days ago
        expiresAt: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000), // Expires in 1 day
        version: 1,
        algorithm: 'AES-GCM'
      };
      
      // Store the expiring key
      keyStore.set('expiring-key', expiringKey);
      
      // Check if rotation is needed and rotate
      const needsRotation = await keyManager.checkKeyRotation('expiring-key');
      expect(needsRotation).toBe(true);
      
      // Rotate the key
      const newKey = await keyManager.rotateKey('expiring-key');
      
      // Verify the new key has a new version and extended expiration
      expect(newKey.version).toBe(2);
      expect(newKey.expiresAt.getTime()).toBeGreaterThan(expiringKey.expiresAt.getTime());
      
      // Verify both keys exist in the store (for transition period)
      expect(keyStore.has('expiring-key')).toBe(true);
      expect(keyStore.has('expiring-key-v1')).toBe(true);
    });
    
    it('should handle key rotation for multiple clients', async () => {
      // Import the module
      const { KeyManager } = await import('../../src/utils/key-manager');
      
      // Create two KeyManager instances (simulating two clients)
      const keyManagerA = new KeyManager();
      const keyManagerB = new KeyManager();
      
      // Client A generates a key
      const keyA = await keyManagerA.generateKey('shared-key');
      
      // Advance time by 80 days
      const newTime = Date.now() + 80 * 24 * 60 * 60 * 1000;
      global.Date = class extends RealDate {
        constructor() {
          super();
          return new RealDate(newTime);
        }
        
        static now() {
          return newTime;
        }
      } as any;
      
      // Client B checks for rotation
      const needsRotation = await keyManagerB.checkKeyRotation('shared-key');
      expect(needsRotation).toBe(true);
      
      // Client B rotates the key
      const keyB = await keyManagerB.rotateKey('shared-key');
      
      // Verify the new key has a new version
      expect(keyB.version).toBe(2);
      
      // Client A should still be able to use the old key during transition
      const oldKey = await keyManagerA.getKey('shared-key-v1');
      expect(oldKey).toBeDefined();
      expect(oldKey.version).toBe(1);
    });
  });
  
  describe('Key Expiration', () => {
    it('should detect expired keys', async () => {
      // Import the module
      const { KeyManager } = await import('../../src/utils/key-manager');
      
      // Create a new KeyManager instance
      const keyManager = new KeyManager();
      
      // Create an expired key
      const expiredKey = {
        id: 'expired-key',
        key: new Uint8Array(32).fill(1),
        createdAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000), // 100 days ago
        expiresAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // Expired 10 days ago
        version: 1,
        algorithm: 'AES-GCM'
      };
      
      // Store the expired key
      keyStore.set('expired-key', expiredKey);
      
      // Check if the key is expired
      const isExpired = await keyManager.isKeyExpired('expired-key');
      expect(isExpired).toBe(true);
      
      // Try to get the expired key
      await expect(keyManager.getKey('expired-key'))
        .rejects
        .toThrow('Key has expired');
    });
    
    it('should automatically clean up expired keys', async () => {
      // Import the module
      const { KeyManager } = await import('../../src/utils/key-manager');
      
      // Create a new KeyManager instance
      const keyManager = new KeyManager();
      
      // Create some expired keys
      const expiredKeys = [
        {
          id: 'expired-1',
          key: new Uint8Array(32).fill(1),
          createdAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000),
          expiresAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
          version: 1,
          algorithm: 'AES-GCM'
        },
        {
          id: 'expired-2',
          key: new Uint8Array(32).fill(2),
          createdAt: new Date(Date.now() - 95 * 24 * 60 * 60 * 1000),
          expiresAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
          version: 1,
          algorithm: 'AES-GCM'
        }
      ];
      
      // Store the expired keys
      for (const key of expiredKeys) {
        keyStore.set(key.id, key);
      }
      
      // Run cleanup
      await keyManager.cleanupExpiredKeys();
      
      // Verify expired keys were removed
      for (const key of expiredKeys) {
        expect(keyStore.has(key.id)).toBe(false);
      }
    });
  });
  
  describe('Key Versioning', () => {
    it('should maintain key version history', async () => {
      // Import the module
      const { KeyManager } = await import('../../src/utils/key-manager');
      
      // Create a new KeyManager instance
      const keyManager = new KeyManager();
      
      // Generate initial key
      const key1 = await keyManager.generateKey('versioned-key');
      expect(key1.version).toBe(1);
      
      // Rotate the key
      const key2 = await keyManager.rotateKey('versioned-key');
      expect(key2.version).toBe(2);
      
      // Rotate again
      const key3 = await keyManager.rotateKey('versioned-key');
      expect(key3.version).toBe(3);
      
      // Verify all versions are stored
      expect(keyStore.has('versioned-key-v1')).toBe(true);
      expect(keyStore.has('versioned-key-v2')).toBe(true);
      expect(keyStore.has('versioned-key')).toBe(true); // Current version
    });
    
    it('should support key rollback', async () => {
      // Import the module
      const { KeyManager } = await import('../../src/utils/key-manager');
      
      // Create a new KeyManager instance
      const keyManager = new KeyManager();
      
      // Generate initial key
      const key1 = await keyManager.generateKey('rollback-key');
      
      // Rotate the key
      const key2 = await keyManager.rotateKey('rollback-key');
      
      // Rollback to version 1
      const rolledBackKey = await keyManager.rollbackKey('rollback-key', 1);
      
      // Verify the rolled back key matches the original
      expect(rolledBackKey.version).toBe(1);
      expect(rolledBackKey.key).toEqual(key1.key);
      
      // Verify the current key is now version 1
      const currentKey = await keyManager.getKey('rollback-key');
      expect(currentKey.version).toBe(1);
    });
  });
});