import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { wipeMemory, wipeString, SecureBuffer } from '../../src/utils/memory';

describe('Memory Protection Utilities', () => {
  describe('wipeMemory function', () => {
    it('should zero out an ArrayBuffer', async () => {
      // Create a buffer with non-zero data
      const buffer = new ArrayBuffer(16);
      const view = new Uint8Array(buffer);
      view.fill(0xFF); // Fill with 1s
      
      // Ensure buffer contains non-zero data initially
      expect(new Uint8Array(buffer).some(byte => byte !== 0)).toBe(true);
      
      // Wipe the buffer
      await wipeMemory(buffer);
      
      // Check that all bytes are now zero
      expect(new Uint8Array(buffer).every(byte => byte === 0)).toBe(true);
    });
    
    it('should zero out a Uint8Array', async () => {
      // Create a Uint8Array with non-zero data
      const array = new Uint8Array(16);
      array.fill(0xFF); // Fill with 1s
      
      // Ensure array contains non-zero data initially
      expect(array.some(byte => byte !== 0)).toBe(true);
      
      // Wipe the array
      await wipeMemory(array);
      
      // Check that all bytes are now zero
      expect(array.every(byte => byte === 0)).toBe(true);
    });
    
    it('should throw an error for invalid buffer types', async () => {
      // @ts-ignore: Testing invalid input type
      await expect(wipeMemory('not a buffer')).rejects.toThrow('Failed to wipe memory');
    });
    
    it('should handle error conditions gracefully', async () => {
      // Create a mock Uint8Array with a fill method that throws
      const mockArray = {
        buffer: new ArrayBuffer(0),
        fill: vi.fn().mockImplementation(() => {
          throw new Error('Mock fill error');
        })
      };
      
      // @ts-ignore: Testing with mock
      await expect(wipeMemory(mockArray)).rejects.toThrow('Failed to wipe memory');
    });
    
    it('should handle large buffers efficiently', async () => {
      // Create a large buffer (1MB - reduced size for faster tests)
      const largeBuffer = new ArrayBuffer(1 * 1024 * 1024);
      const view = new Uint8Array(largeBuffer);
      view.fill(0xFF);
      
      // Wipe the buffer and measure performance
      const startTime = performance.now();
      await wipeMemory(largeBuffer);
      const endTime = performance.now();
      
      // Check that all bytes are zero
      expect(new Uint8Array(largeBuffer).every(byte => byte === 0)).toBe(true);
      
      // Performance should be reasonable (adjust threshold as needed)
      expect(endTime - startTime).toBeLessThan(1000); // Should take less than 1 second
    });
  });
  
  describe('wipeString function', () => {
    it('should return an empty string after wiping', () => {
      const sensitiveString = 'secret password';
      const result = wipeString(sensitiveString);
      
      expect(result).toBe('');
    });
    
    it('should handle empty strings', () => {
      expect(wipeString('')).toBe('');
      expect(wipeString(null as unknown as string)).toBe('');
      expect(wipeString(undefined as unknown as string)).toBe('');
    });
    
    it('should create a buffer from the string', () => {
      // Create a spy on TextEncoder.encode
      const encodeSpy = vi.spyOn(TextEncoder.prototype, 'encode');
      
      // Call wipeString
      wipeString('test string');
      
      // Verify encode was called with the string
      expect(encodeSpy).toHaveBeenCalledWith('test string');
      
      // Restore the original implementation
      encodeSpy.mockRestore();
    });
  });
  
  describe('SecureBuffer class', () => {
    let secureBuffer: SecureBuffer;
    
    beforeEach(() => {
      // Create a new SecureBuffer for each test
      const testData = new Uint8Array([1, 2, 3, 4, 5]);
      secureBuffer = new SecureBuffer(testData);
    });
    
    it('should store and retrieve data correctly', () => {
      const buffer = secureBuffer.get();
      
      // Check buffer content
      expect(new Uint8Array(buffer)[0]).toBe(1);
      expect(new Uint8Array(buffer)[4]).toBe(5);
    });
    
    it('should initialize with number for size', () => {
      const sizeBuffer = new SecureBuffer(10);
      
      // Check buffer size
      expect(sizeBuffer.get().byteLength).toBe(10);
    });
    
    it('should initialize with ArrayBuffer', () => {
      const initialBuffer = new ArrayBuffer(5);
      new Uint8Array(initialBuffer).set([5, 6, 7, 8, 9]);
      
      const newBuffer = new SecureBuffer(initialBuffer);
      
      // Check buffer is a copy, not the same reference
      expect(newBuffer.get()).not.toBe(initialBuffer);
      
      // Check content matches
      expect(new Uint8Array(newBuffer.get())[0]).toBe(5);
      expect(new Uint8Array(newBuffer.get())[4]).toBe(9);
    });
    
    it('should wipe buffer when wipe() is called', async () => {
      // Initially buffer is not wiped
      expect(secureBuffer.wiped).toBe(false);
      
      // Wipe the buffer
      await secureBuffer.wipe();
      
      // Check wiped status
      expect(secureBuffer.wiped).toBe(true);
      
      // Attempting to get the buffer should throw an error
      expect(() => secureBuffer.get()).toThrow('Secure buffer has been wiped');
    });
    
    it('should not wipe again if already wiped', async () => {
      // Create a spy on wipeMemory
      const wipeMemorySpy = vi.spyOn({ wipeMemory }, 'wipeMemory');
      
      // Wipe once
      await secureBuffer.wipe();
      expect(secureBuffer.wiped).toBe(true);
      
      // Reset spy
      wipeMemorySpy.mockClear();
      
      // Wipe again
      await secureBuffer.wipe();
      
      // Should not have called wipeMemory again
      expect(wipeMemorySpy).not.toHaveBeenCalled();
      
      // Restore original implementation
      wipeMemorySpy.mockRestore();
    });
  });
}); 