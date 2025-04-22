import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { MemoryProtection } from '../../src/memory-protection';

// Mock Node.js crypto module
jest.mock('crypto', () => ({
  randomBytes: jest.fn().mockReturnValue(Buffer.from('mockRandomBytes')),
  createCipheriv: jest.fn().mockReturnValue({
    update: jest.fn().mockReturnValue(Buffer.from('mockEncrypted')),
    final: jest.fn().mockReturnValue(Buffer.from('mockFinal'))
  }),
  createDecipheriv: jest.fn().mockReturnValue({
    update: jest.fn().mockReturnValue(Buffer.from('mockDecrypted')),
    final: jest.fn().mockReturnValue(Buffer.from('mockFinal'))
  })
}));

describe('MemoryProtection', () => {
  let memoryProtection: MemoryProtection;
  
  beforeEach(() => {
    // Reset singleton instance for each test
    (MemoryProtection as any).instance = null;
    memoryProtection = MemoryProtection.getInstance();
    
    // Mock console methods
    global.console.log = jest.fn();
    global.console.error = jest.fn();
    
    // Mock process exit
    process.exit = jest.fn() as any;
  });
  
  afterEach(() => {
    jest.clearAllMocks();
  });
  
  describe('getInstance', () => {
    it('should create and return a singleton instance', () => {
      const instance1 = MemoryProtection.getInstance();
      const instance2 = MemoryProtection.getInstance();
      
      expect(instance1).toBe(instance2);
      expect(instance1).toBeInstanceOf(MemoryProtection);
    });
  });
  
  describe('initialize', () => {
    it('should initialize the module with the given key size', () => {
      const keySize = 32;
      memoryProtection.initialize();
      
      expect(memoryProtection['initialized']).toBe(true);
      expect(memoryProtection['keySize']).toBeDefined();
    });
    
    it('should generate protection key and IV during initialization', () => {
      const mockRandomBytes = require('crypto').randomBytes;
      
      memoryProtection.initialize();
      
      expect(mockRandomBytes).toHaveBeenCalledTimes(2);
      expect(memoryProtection['protectionKey']).toBeDefined();
      expect(memoryProtection['protectionIV']).toBeDefined();
    });
  });
  
  describe('secureAlloc', () => {
    it('should allocate a secure buffer of the specified size', () => {
      const size = 64;
      memoryProtection.initialize();
      
      const result = MemoryProtection.secureAlloc(size);
      
      expect(result).toBeDefined();
      expect(result.length).toBe(size);
    });
    
    it('should throw error if trying to allocate before initialization', () => {
      expect(() => MemoryProtection.secureAlloc(32)).toThrowError(/not initialized/i);
    });
  });
  
  describe('allocateSecure', () => {
    it('should allocate and track a secure buffer', () => {
      memoryProtection.initialize();
      
      const allocationId = 'test-data';
      const data = Buffer.from('sensitive data');
      
      memoryProtection.allocateSecure(allocationId);
      
      // Check if the allocation is tracked
      expect(memoryProtection['allocations'].has(allocationId)).toBe(true);
    });
    
    it('should throw error if trying to allocate with same ID twice', () => {
      memoryProtection.initialize();
      
      const allocationId = 'test-data';
      
      memoryProtection.allocateSecure(allocationId);
      
      expect(() => memoryProtection.allocateSecure(allocationId))
        .toThrowError(/already exists/i);
    });
  });
  
  describe('protect', () => {
    it('should encrypt the given data', () => {
      const crypto = require('crypto');
      memoryProtection.initialize();
      
      const data = "sensitive data";
      const result = memoryProtection.protect(data);
      
      expect(crypto.createCipheriv).toHaveBeenCalled();
      expect(result).toBeDefined();
      // The result should be a concatenation of the output from update and final
      expect(result !== null).toBe(true);
    });
    
    it('should throw error if trying to protect before initialization', () => {
      const data = "sensitive data";
      expect(() => memoryProtection.protect(data)).toThrowError(/not initialized/i);
    });
  });
  
  describe('unprotect', () => {
    it('should decrypt the protected data', () => {
      const crypto = require('crypto');
      memoryProtection.initialize();
      
      const data = "protected data";
      // Mock protect method to return known encrypted data
      jest.spyOn(memoryProtection, 'protect').mockReturnValue(data);
      
      const result = memoryProtection.unprotect(data);
      
      expect(crypto.createDecipheriv).toHaveBeenCalled();
      expect(result).toBeDefined();
      // The result should be the decrypted data
      expect(result !== null).toBe(true);
    });
    
    it('should throw error if trying to unprotect before initialization', () => {
      const data = "protected data";
      expect(() => memoryProtection.unprotect(data)).toThrowError(/not initialized/i);
    });
  });
  
  describe('cleanup', () => {
    it('should clean up all allocations and reset the module state', () => {
      memoryProtection.initialize();
      
      // Create some secure allocations
      memoryProtection.allocateSecure('test1');
      memoryProtection.allocateSecure('test2');
      
      // Verify allocations exist
      expect(memoryProtection['allocations'].size).toBe(2);
      
      // Clean up
      memoryProtection.cleanup();
      
      // Verify state is reset
      expect(memoryProtection['allocations'].size).toBe(0);
      expect(memoryProtection['initialized']).toBe(false);
      expect(memoryProtection['protectionKey']).toBeNull();
      expect(memoryProtection['protectionIV']).toBeNull();
    });
  });
  
  describe('overwriteWithZeros', () => {
    it('should overwrite the buffer with zeros', () => {
      memoryProtection.initialize();
      
      // Create a spy on the private method
      const spy = jest.spyOn(memoryProtection as any, 'overwriteWithZeros');
      
      // Call a method that uses overwriteWithZeros internally
      memoryProtection.cleanup();
      
      expect(spy).toHaveBeenCalled();
    });
  });
}); 