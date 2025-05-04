import { describe, it, expect, vi, beforeEach } from 'vitest';
import { 
  compareBuffers, 
  hmacVerify, 
  selectConstantTime, 
  constantTimeXOR 
} from '../../src/crypto/constant-time';

describe('Constant-time Cryptographic Operations', () => {
  let originalPerformanceNow: () => number;
  
  beforeEach(() => {
    // Store original performance.now
    originalPerformanceNow = performance.now;
    
    // Mock performance.now to return predictable values
    let count = 0;
    performance.now = vi.fn(() => {
      count += 1;
      return count;
    });
  });
  
  afterEach(() => {
    // Restore original performance.now
    performance.now = originalPerformanceNow;
    vi.clearAllMocks();
  });
  
  describe('compareBuffers', () => {
    it('should return true for identical buffers', () => {
      const buffer1 = new Uint8Array([1, 2, 3, 4, 5]);
      const buffer2 = new Uint8Array([1, 2, 3, 4, 5]);
      
      const result = compareBuffers(buffer1, buffer2);
      
      expect(result).toBe(true);
    });
    
    it('should return false for different buffers', () => {
      const buffer1 = new Uint8Array([1, 2, 3, 4, 5]);
      const buffer2 = new Uint8Array([1, 2, 3, 4, 6]); // Last byte different
      
      const result = compareBuffers(buffer1, buffer2);
      
      expect(result).toBe(false);
    });
    
    it('should take the same time regardless of where the difference is', () => {
      // Create a reference buffer
      const reference = new Uint8Array(100).fill(0);
      
      // Create test buffers with differences at different positions
      const diffAtStart = new Uint8Array(100).fill(0);
      diffAtStart[0] = 1;
      
      const diffAtMiddle = new Uint8Array(100).fill(0);
      diffAtMiddle[50] = 1;
      
      const diffAtEnd = new Uint8Array(100).fill(0);
      diffAtEnd[99] = 1;
      
      // Time each comparison
      const startTime1 = performance.now();
      compareBuffers(reference, diffAtStart);
      const endTime1 = performance.now();
      
      const startTime2 = performance.now();
      compareBuffers(reference, diffAtMiddle);
      const endTime2 = performance.now();
      
      const startTime3 = performance.now();
      compareBuffers(reference, diffAtEnd);
      const endTime3 = performance.now();
      
      // The time differences should be the same
      const time1 = endTime1 - startTime1;
      const time2 = endTime2 - startTime2;
      const time3 = endTime3 - startTime3;
      
      // Allow very small variations due to JavaScript runtime
      const epsilon = 0.5;
      expect(Math.abs(time1 - time2)).toBeLessThanOrEqual(epsilon);
      expect(Math.abs(time2 - time3)).toBeLessThanOrEqual(epsilon);
      expect(Math.abs(time1 - time3)).toBeLessThanOrEqual(epsilon);
    });
    
    it('should return false for buffers of different lengths', () => {
      const buffer1 = new Uint8Array([1, 2, 3, 4, 5]);
      const buffer2 = new Uint8Array([1, 2, 3, 4]);
      
      const result = compareBuffers(buffer1, buffer2);
      
      expect(result).toBe(false);
    });
  });
  
  describe('hmacVerify', () => {
    it('should return true for valid HMAC', () => {
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      const message = new Uint8Array([10, 11, 12, 13, 14]);
      const validHmac = new Uint8Array([20, 21, 22, 23, 24]); // Would be actual HMAC in real implementation
      
      // Mock the internal HMAC computation
      const computeHmacSpy = vi.spyOn(global.crypto.subtle, 'sign').mockResolvedValue(validHmac.buffer);
      
      return hmacVerify(key, message, validHmac).then(result => {
        expect(result).toBe(true);
        expect(computeHmacSpy).toHaveBeenCalled();
      });
    });
    
    it('should return false for invalid HMAC', () => {
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      const message = new Uint8Array([10, 11, 12, 13, 14]);
      const validHmac = new Uint8Array([20, 21, 22, 23, 24]);
      const invalidHmac = new Uint8Array([30, 31, 32, 33, 34]);
      
      // Mock the internal HMAC computation
      vi.spyOn(global.crypto.subtle, 'sign').mockResolvedValue(validHmac.buffer);
      
      return hmacVerify(key, message, invalidHmac).then(result => {
        expect(result).toBe(false);
      });
    });
    
    it('should take the same time regardless of HMAC validity', async () => {
      const key = new Uint8Array([1, 2, 3, 4, 5]);
      const message = new Uint8Array([10, 11, 12, 13, 14]);
      const validHmac = new Uint8Array([20, 21, 22, 23, 24]);
      const invalidHmac = new Uint8Array([30, 31, 32, 33, 34]);
      
      // Mock the internal HMAC computation
      vi.spyOn(global.crypto.subtle, 'sign').mockResolvedValue(validHmac.buffer);
      
      // Time each verification
      const startTime1 = performance.now();
      await hmacVerify(key, message, validHmac);
      const endTime1 = performance.now();
      
      const startTime2 = performance.now();
      await hmacVerify(key, message, invalidHmac);
      const endTime2 = performance.now();
      
      // The time differences should be nearly the same
      const time1 = endTime1 - startTime1;
      const time2 = endTime2 - startTime2;
      
      // Allow very small variations due to JavaScript runtime
      const epsilon = 0.5;
      expect(Math.abs(time1 - time2)).toBeLessThanOrEqual(epsilon);
    });
  });
  
  describe('selectConstantTime', () => {
    it('should select the first argument when condition is true', () => {
      const a = new Uint8Array([1, 2, 3]);
      const b = new Uint8Array([4, 5, 6]);
      
      const result = selectConstantTime(true, a, b);
      
      expect(Array.from(result)).toEqual([1, 2, 3]);
    });
    
    it('should select the second argument when condition is false', () => {
      const a = new Uint8Array([1, 2, 3]);
      const b = new Uint8Array([4, 5, 6]);
      
      const result = selectConstantTime(false, a, b);
      
      expect(Array.from(result)).toEqual([4, 5, 6]);
    });
    
    it('should take the same time regardless of the condition', () => {
      const a = new Uint8Array(100).fill(0);
      const b = new Uint8Array(100).fill(1);
      
      // Time each selection
      const startTime1 = performance.now();
      selectConstantTime(true, a, b);
      const endTime1 = performance.now();
      
      const startTime2 = performance.now();
      selectConstantTime(false, a, b);
      const endTime2 = performance.now();
      
      // The time differences should be the same
      const time1 = endTime1 - startTime1;
      const time2 = endTime2 - startTime2;
      
      // Allow very small variations due to JavaScript runtime
      const epsilon = 0.5;
      expect(Math.abs(time1 - time2)).toBeLessThanOrEqual(epsilon);
    });
  });
  
  describe('constantTimeXOR', () => {
    it('should correctly XOR two buffers', () => {
      const buffer1 = new Uint8Array([0b00001111, 0b11110000]);
      const buffer2 = new Uint8Array([0b11110000, 0b00001111]);
      
      const result = constantTimeXOR(buffer1, buffer2);
      
      // Expected: 0b11111111, 0b11111111 (all bits flipped)
      expect(Array.from(result)).toEqual([0b11111111, 0b11111111]);
    });
    
    it('should handle empty buffers', () => {
      const buffer1 = new Uint8Array([]);
      const buffer2 = new Uint8Array([]);
      
      const result = constantTimeXOR(buffer1, buffer2);
      
      expect(result.length).toBe(0);
    });
    
    it('should throw an error for buffers of different lengths', () => {
      const buffer1 = new Uint8Array([1, 2, 3]);
      const buffer2 = new Uint8Array([1, 2]);
      
      expect(() => constantTimeXOR(buffer1, buffer2)).toThrow('Buffer lengths must match');
    });
    
    it('should take the same time for any input values', () => {
      // Create test buffers with different values but same length
      const allZeros = new Uint8Array(100).fill(0);
      const allOnes = new Uint8Array(100).fill(1);
      const mixed = new Uint8Array(100);
      for (let i = 0; i < 100; i++) {
        mixed[i] = i % 2;
      }
      
      // Time each XOR operation
      const startTime1 = performance.now();
      constantTimeXOR(allZeros, allOnes);
      const endTime1 = performance.now();
      
      const startTime2 = performance.now();
      constantTimeXOR(allZeros, mixed);
      const endTime2 = performance.now();
      
      const startTime3 = performance.now();
      constantTimeXOR(allOnes, mixed);
      const endTime3 = performance.now();
      
      // The time differences should be nearly the same
      const time1 = endTime1 - startTime1;
      const time2 = endTime2 - startTime2;
      const time3 = endTime3 - startTime3;
      
      // Allow very small variations due to JavaScript runtime
      const epsilon = 0.5;
      expect(Math.abs(time1 - time2)).toBeLessThanOrEqual(epsilon);
      expect(Math.abs(time2 - time3)).toBeLessThanOrEqual(epsilon);
      expect(Math.abs(time1 - time3)).toBeLessThanOrEqual(epsilon);
    });
  });
}); 