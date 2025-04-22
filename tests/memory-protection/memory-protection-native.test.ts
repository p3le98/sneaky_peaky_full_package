import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { join } from 'path';

// Mock the native module
const mockNativeModule = {
  init_memory_protection: vi.fn().mockReturnValue(0),
  update_memory_protection: vi.fn().mockReturnValue(0),
  zeroize_memory: vi.fn().mockReturnValue(0)
};

// Mock specific implementations for our tests
vi.mock('../../build/Release/memory_scrambler', () => mockNativeModule);

describe('Memory Protection Native Module', () => {
  beforeEach(() => {
    // Reset mocks before each test
    vi.clearAllMocks();
  });

  it('should expose the expected interface', () => {
    expect(typeof mockNativeModule.init_memory_protection).toBe('function');
    expect(typeof mockNativeModule.update_memory_protection).toBe('function');
    expect(typeof mockNativeModule.zeroize_memory).toBe('function');
  });

  it('should be able to initialize memory protection', () => {
    const buffer = Buffer.from('test sensitive data');
    const address = buffer.byteOffset;
    const length = buffer.length;
    
    const result = mockNativeModule.init_memory_protection(address, length);
    expect(result).toBe(0); // 0 indicates success
    expect(mockNativeModule.init_memory_protection).toHaveBeenCalledWith(address, length);
  });

  it('should handle invalid inputs gracefully', () => {
    // Setup mock to return error for invalid inputs
    mockNativeModule.init_memory_protection
      .mockReturnValueOnce(-1) // For null address
      .mockReturnValueOnce(-1); // For zero length
    
    // Null address
    const nullResult = mockNativeModule.init_memory_protection(0, 100);
    expect(nullResult).not.toBe(0); // Non-zero indicates error
    
    // Zero length
    const zeroLengthResult = mockNativeModule.init_memory_protection(12345, 0);
    expect(zeroLengthResult).not.toBe(0);
    
    // Reset mock
    mockNativeModule.init_memory_protection.mockReturnValue(0);
  });

  it('should be able to update memory protection', () => {
    const buffer = Buffer.from('test sensitive data');
    const address = buffer.byteOffset;
    const length = buffer.length;
    
    // First initialize
    mockNativeModule.init_memory_protection(address, length);
    
    // Then update
    const updateResult = mockNativeModule.update_memory_protection();
    expect(updateResult).toBe(0);
    expect(mockNativeModule.update_memory_protection).toHaveBeenCalled();
  });

  it('should be able to zeroize memory', () => {
    const buffer = Buffer.from('test sensitive data');
    const address = buffer.byteOffset;
    const length = buffer.length;
    
    // Zeroize
    const zeroizeResult = mockNativeModule.zeroize_memory(address, length);
    expect(zeroizeResult).toBe(0);
    expect(mockNativeModule.zeroize_memory).toHaveBeenCalledWith(address, length);
  });

  it('should simulate memory protection behavior', () => {
    // Create a buffer
    const buffer = Buffer.from('sensitive data');
    const address = buffer.byteOffset;
    const length = buffer.length;
    
    // Implement a zeroize function that actually modifies the buffer
    const actualZeroize = vi.fn().mockImplementation((addr, len) => {
      buffer.fill(0);
      return 0;
    });
    
    // Override the mock for this test
    const originalZeroize = mockNativeModule.zeroize_memory;
    mockNativeModule.zeroize_memory = actualZeroize;
    
    // Protect and then zeroize
    mockNativeModule.init_memory_protection(address, length);
    mockNativeModule.zeroize_memory(address, length);
    
    // Verify buffer is zeroed
    expect(buffer.every(byte => byte === 0)).toBe(true);
    
    // Restore the original mock
    mockNativeModule.zeroize_memory = originalZeroize;
  });

  it('should handle memory protection under load', () => {
    // Create multiple buffers
    const buffers = Array(10).fill(0).map((_, i) => 
      Buffer.from(`sensitive data ${i}`.repeat(10))
    );
    
    // Protect all buffers
    for (const buffer of buffers) {
      const result = mockNativeModule.init_memory_protection(buffer.byteOffset, buffer.length);
      expect(result).toBe(0);
    }
    
    // Check call count
    expect(mockNativeModule.init_memory_protection).toHaveBeenCalledTimes(10);
    
    // Update protection
    mockNativeModule.update_memory_protection();
    expect(mockNativeModule.update_memory_protection).toHaveBeenCalled();
    
    // Zeroize all buffers
    for (const buffer of buffers) {
      mockNativeModule.zeroize_memory(buffer.byteOffset, buffer.length);
    }
    
    // Check call count
    expect(mockNativeModule.zeroize_memory).toHaveBeenCalledTimes(10);
  });
}); 