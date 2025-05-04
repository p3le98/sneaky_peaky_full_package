import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SecureMemory } from '../../src/crypto/secure-memory';

describe('SecureMemory', () => {
  let secureMemory: SecureMemory;
  
  beforeEach(() => {
    // Create a fresh SecureMemory instance for each test
    secureMemory = new SecureMemory();
    
    // Mock the crypto.getRandomValues function
    globalThis.crypto = {
      ...globalThis.crypto,
      getRandomValues: vi.fn((buffer) => {
        for (let i = 0; i < buffer.length; i++) {
          buffer[i] = i % 256;
        }
        return buffer;
      })
    };
  });
  
  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });
  
  describe('allocate', () => {
    it('should allocate a secure buffer of the specified size', () => {
      const size = 32;
      const buffer = secureMemory.allocate(size);
      
      expect(buffer).toBeInstanceOf(Uint8Array);
      expect(buffer.byteLength).toBe(size);
      
      // Should have been initialized with random data
      expect(crypto.getRandomValues).toHaveBeenCalled();
    });
    
    it('should track allocated memory', () => {
      const size1 = 32;
      const size2 = 64;
      
      secureMemory.allocate(size1);
      secureMemory.allocate(size2);
      
      // @ts-ignore - Accessing private property for testing
      expect(secureMemory.allocatedBytes).toBe(size1 + size2);
    });
    
    it('should throw an error when exceeding memory limit', () => {
      // @ts-ignore - Setting private property for testing
      secureMemory.maxAllocationBytes = 100;
      
      // Allocate up to the limit
      secureMemory.allocate(50);
      secureMemory.allocate(50);
      
      // Next allocation should fail
      expect(() => secureMemory.allocate(1)).toThrow('Memory allocation limit exceeded');
    });
  });
  
  describe('store', () => {
    it('should store sensitive data securely', () => {
      const key = 'password';
      const data = new TextEncoder().encode('secret-data');
      
      const reference = secureMemory.store(key, data);
      
      expect(reference).toBeInstanceOf(Object);
      expect(reference).toHaveProperty('id');
      
      // @ts-ignore - Accessing private property for testing
      const secureData = secureMemory.secureStore.get(reference.id);
      expect(secureData).toBeDefined();
      
      // Data should be encrypted/obfuscated, not stored as plaintext
      if (secureData) {
        const origData = Array.from(data);
        const storedData = Array.from(secureData.data);
        expect(storedData).not.toEqual(origData);
      }
    });
    
    it('should prevent duplicate keys', () => {
      const key = 'api-key';
      const data1 = new TextEncoder().encode('data1');
      const data2 = new TextEncoder().encode('data2');
      
      secureMemory.store(key, data1);
      
      // Storing with the same key should throw an error
      expect(() => secureMemory.store(key, data2)).toThrow('Key already exists');
    });
  });
  
  describe('retrieve', () => {
    it('should retrieve stored data using the reference', () => {
      const key = 'encryption-key';
      const data = new TextEncoder().encode('top-secret');
      
      const reference = secureMemory.store(key, data);
      const retrieved = secureMemory.retrieve(reference);
      
      expect(retrieved).toBeInstanceOf(Uint8Array);
      expect(Array.from(retrieved)).toEqual(Array.from(data));
    });
    
    it('should throw an error for invalid references', () => {
      const invalidRef = { id: 'non-existent-id' };
      
      expect(() => secureMemory.retrieve(invalidRef)).toThrow('Invalid memory reference');
    });
    
    it('should track access to sensitive data', () => {
      const key = 'auth-token';
      const data = new TextEncoder().encode('token123');
      
      const reference = secureMemory.store(key, data);
      
      // @ts-ignore - Accessing private property for testing
      const secureData = secureMemory.secureStore.get(reference.id);
      expect(secureData?.accessCount).toBe(0);
      
      secureMemory.retrieve(reference);
      
      // Access count should be incremented
      expect(secureData?.accessCount).toBe(1);
    });
  });
  
  describe('release', () => {
    it('should securely wipe and release allocated memory', () => {
      const key = 'private-key';
      const data = new TextEncoder().encode('sensitive-key-material');
      
      const reference = secureMemory.store(key, data);
      secureMemory.release(reference);
      
      // Reference should be invalidated
      expect(() => secureMemory.retrieve(reference)).toThrow('Invalid memory reference');
      
      // @ts-ignore - Accessing private property for testing
      expect(secureMemory.secureStore.has(reference.id)).toBe(false);
    });
    
    it('should update allocated memory tracking', () => {
      const data = new TextEncoder().encode('test-data');
      const reference = secureMemory.store('test', data);
      
      // @ts-ignore - Accessing private property for testing
      const initialAllocated = secureMemory.allocatedBytes;
      
      secureMemory.release(reference);
      
      // @ts-ignore - Accessing private property for testing
      expect(secureMemory.allocatedBytes).toBeLessThan(initialAllocated);
    });
  });
  
  describe('lock', () => {
    it('should prevent access to memory when locked', () => {
      const key = 'database-password';
      const data = new TextEncoder().encode('db-password');
      
      const reference = secureMemory.store(key, data);
      
      // Lock the memory
      secureMemory.lock();
      
      // Retrieval should be blocked
      expect(() => secureMemory.retrieve(reference)).toThrow('Memory access locked');
      
      // Unlock to access again
      secureMemory.unlock();
      
      // Now retrieval should work
      const retrieved = secureMemory.retrieve(reference);
      expect(retrieved).toBeDefined();
    });
  });
  
  describe('clearAll', () => {
    it('should securely clear all sensitive data', () => {
      // Store multiple pieces of data
      const key1 = 'key1';
      const key2 = 'key2';
      const data1 = new TextEncoder().encode('data1');
      const data2 = new TextEncoder().encode('data2');
      
      const ref1 = secureMemory.store(key1, data1);
      const ref2 = secureMemory.store(key2, data2);
      
      secureMemory.clearAll();
      
      // All references should be invalidated
      expect(() => secureMemory.retrieve(ref1)).toThrow('Invalid memory reference');
      expect(() => secureMemory.retrieve(ref2)).toThrow('Invalid memory reference');
      
      // @ts-ignore - Accessing private property for testing
      expect(secureMemory.secureStore.size).toBe(0);
      // @ts-ignore - Accessing private property for testing
      expect(secureMemory.allocatedBytes).toBe(0);
    });
  });
}); 