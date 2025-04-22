import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import mockEnv from '../setup';

// Enhanced mock for navigator.locks
const heldLocks = new Set<string>();
const lockRequests = new Map<string, Array<() => void>>();

const mockLockManager = {
  request: vi.fn(async (name: string, options: any, callback?: () => Promise<any> | any) => {
    // Handle overloaded function signatures
    if (typeof options === 'function') {
      callback = options;
      options = {};
    }
    
    // If lock is held, queue the request
    if (heldLocks.has(name)) {
      return new Promise<any>((resolve) => {
        if (!lockRequests.has(name)) {
          lockRequests.set(name, []);
        }
        
        lockRequests.get(name)?.push(async () => {
          // Acquire the lock
          heldLocks.add(name);
          
          try {
            // Execute callback
            const result = await callback?.();
            resolve(result);
          } finally {
            // Release the lock and process next request
            heldLocks.delete(name);
            const nextRequest = lockRequests.get(name)?.shift();
            if (nextRequest) {
              nextRequest();
            }
          }
        });
      });
    }
    
    // Acquire lock and execute callback
    heldLocks.add(name);
    
    try {
      const result = await callback?.();
      return result;
    } finally {
      // Release the lock and process next request
      heldLocks.delete(name);
      const nextRequest = lockRequests.get(name)?.shift();
      if (nextRequest) {
        nextRequest();
      }
    }
  }),
  query: vi.fn().mockResolvedValue([])
};

// Mock navigator
global.navigator = {
  ...global.navigator,
  locks: mockLockManager
} as any;

describe('WebLocks Concurrency and Race Condition Tests', () => {
  beforeEach(() => {
    // Clear locks and requests
    heldLocks.clear();
    lockRequests.clear();
    
    // Reset mocks
    vi.clearAllMocks();
  });
  
  describe('Mutual Exclusion', () => {
    it('should ensure only one process can access a resource at a time', async () => {
      // Import the module
      const { KeyStore } = await import('../../js/key-exchange/key-store');
      
      // Create a new KeyStore instance
      const keyStore = new KeyStore();
      
      // Create a counter to track concurrent access
      let concurrentAccessCount = 0;
      const maxConcurrentAccess = { value: 0 };
      
      // Create an array of promises that will try to access the same resource
      const promises = Array.from({ length: 10 }, async (_, i) => {
        return keyStore.withLock('test-resource', async () => {
          // Increment the counter to indicate we've accessed the resource
          concurrentAccessCount++;
          
          // Record the maximum number of concurrent accesses
          maxConcurrentAccess.value = Math.max(maxConcurrentAccess.value, concurrentAccessCount);
          
          // Simulate some async work
          await new Promise(resolve => setTimeout(resolve, 10));
          
          // Decrement the counter to indicate we're done with the resource
          concurrentAccessCount--;
          
          return `Result ${i}`;
        });
      });
      
      // Wait for all promises to resolve
      const results = await Promise.all(promises);
      
      // Verify we got the correct number of results
      expect(results.length).toBe(10);
      
      // Verify that the maximum concurrent access was 1 (mutual exclusion)
      expect(maxConcurrentAccess.value).toBe(1);
      
      // Verify the lock was requested the correct number of times
      expect(mockLockManager.request).toHaveBeenCalledTimes(10);
    });
  });
  
  describe('Race Conditions', () => {
    it('should protect shared resources from race conditions', async () => {
      // Import the module
      const { SharedCounter } = await import('../../js/utils/shared-counter');
      
      // Create a new SharedCounter instance
      const counter = new SharedCounter('test-counter');
      
      // Create promises that increment and decrement the counter concurrently
      const incrementPromises = Array.from({ length: 100 }, async () => {
        return counter.increment();
      });
      
      const decrementPromises = Array.from({ length: 50 }, async () => {
        return counter.decrement();
      });
      
      // Wait for all operations to complete
      await Promise.all([...incrementPromises, ...decrementPromises]);
      
      // Verify the final count (100 increments - 50 decrements = 50)
      const finalCount = await counter.getValue();
      expect(finalCount).toBe(50);
    });
    
    it('should handle lock contention correctly', async () => {
      // Import the module
      const { KeyRotationManager } = await import('../../js/crypto/key-rotation');
      
      // Create a new KeyRotationManager instance
      const keyManager = new KeyRotationManager();
      
      // Create an array to record the order of execution
      const executionOrder: number[] = [];
      
      // Create promises that will contend for the same lock
      const promises = Array.from({ length: 5 }, async (_, i) => {
        return keyManager.withRotationLock(async () => {
          // Record the order this function was executed
          executionOrder.push(i);
          
          // Simulate work
          await new Promise(resolve => setTimeout(resolve, 10));
          
          return i;
        });
      });
      
      // Wait for all promises to resolve
      const results = await Promise.all(promises);
      
      // Verify all operations completed
      expect(results).toEqual([0, 1, 2, 3, 4]);
      
      // Verify execution was serialized (order of requests matches order of execution)
      expect(executionOrder).toEqual([0, 1, 2, 3, 4]);
    });
  });
  
  describe('Deadlock Prevention', () => {
    it('should prevent deadlocks by timing out lock requests', async () => {
      // Import the module
      const { DatabaseManager } = await import('../../js/storage/database-manager');
      
      // Create a new DatabaseManager instance
      const dbManager = new DatabaseManager();
      
      // Hold a lock indefinitely
      const longLockPromise = dbManager.withDatabaseLock('test-db', async () => {
        await new Promise(resolve => setTimeout(resolve, 1000)); // Hold lock for a long time
        return 'long lock completed';
      });
      
      // Try to acquire the same lock with a timeout
      const timeoutLockPromise = dbManager.withDatabaseLock('test-db', async () => {
        return 'this should not execute';
      }, { timeout: 100 }); // 100ms timeout
      
      // The second lock request should reject with a timeout error
      await expect(timeoutLockPromise).rejects.toThrow('timeout');
      
      // The first lock should still complete successfully
      const longLockResult = await longLockPromise;
      expect(longLockResult).toBe('long lock completed');
    });
  });
  
  describe('Error Handling', () => {
    it('should release locks even when errors occur', async () => {
      // Import the module
      const { KeyStore } = await import('../../js/key-exchange/key-store');
      
      // Create a new KeyStore instance
      const keyStore = new KeyStore();
      
      // Try to access a resource, but throw an error
      try {
        await keyStore.withLock('error-test', async () => {
          throw new Error('Simulated error');
        });
      } catch (error) {
        // Expected error
      }
      
      // Verify the lock was released (we can acquire it again)
      let lockAcquired = false;
      await keyStore.withLock('error-test', async () => {
        lockAcquired = true;
      });
      
      expect(lockAcquired).toBe(true);
    });
  });
}); 