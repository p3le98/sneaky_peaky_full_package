import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryProtection } from '../mocks/memory-protection';

describe('MemoryProtection', () => {
  let memoryProtection: MemoryProtection;
  let windowEventListeners: Record<string, Function[]> = {};
  let originalWindow: typeof window;
  let testBuffer: Buffer;

  beforeEach(() => {
    // Mock window event listeners
    windowEventListeners = {
      blur: [],
      visibilitychange: []
    };

    // Save original window and create mock
    originalWindow = global.window;
    global.window = {
      addEventListener: vi.fn((event, callback) => {
        if (!windowEventListeners[event]) {
          windowEventListeners[event] = [];
        }
        windowEventListeners[event].push(callback as Function);
      }),
      removeEventListener: vi.fn((event, callback) => {
        if (windowEventListeners[event]) {
          const index = windowEventListeners[event].indexOf(callback as Function);
          if (index !== -1) {
            windowEventListeners[event].splice(index, 1);
          }
        }
      })
    } as any;

    // Mock document.hasFocus
    global.document = {
      hasFocus: vi.fn().mockReturnValue(true)
    } as any;

    // Create a test buffer
    testBuffer = Buffer.from('sensitive data');

    // Create memory protection instance
    memoryProtection = new MemoryProtection();
  });

  afterEach(() => {
    vi.clearAllMocks();
    global.window = originalWindow;
  });

  it('should initialize focus detection on construction', () => {
    expect(window.addEventListener).toHaveBeenCalledWith('blur', expect.any(Function));
    expect(window.addEventListener).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  });

  it('should protect a memory region', () => {
    const mockNativeModule = memoryProtection.getMockNativeModule();
    
    memoryProtection.protect(testBuffer);
    
    expect(mockNativeModule.init_memory_protection).toHaveBeenCalledWith(
      expect.any(Number), // buffer address
      testBuffer.length
    );
  });

  it('should update protection for all protected regions', () => {
    const mockNativeModule = memoryProtection.getMockNativeModule();
    
    memoryProtection.protect(testBuffer);
    memoryProtection.updateProtection();
    
    expect(mockNativeModule.update_memory_protection).toHaveBeenCalled();
  });

  it('should zeroize memory when focus is lost', () => {
    const mockNativeModule = memoryProtection.getMockNativeModule();
    
    memoryProtection.protect(testBuffer);
    
    // Simulate focus loss
    (document.hasFocus as any).mockReturnValue(false);
    windowEventListeners.blur.forEach(listener => listener());
    
    expect(mockNativeModule.zeroize_memory).toHaveBeenCalled();
  });

  it('should zeroize all protected regions on cleanup', () => {
    const mockNativeModule = memoryProtection.getMockNativeModule();
    
    memoryProtection.protect(testBuffer);
    memoryProtection.cleanup();
    
    expect(mockNativeModule.zeroize_memory).toHaveBeenCalled();
    expect(window.removeEventListener).toHaveBeenCalledWith('blur', expect.any(Function));
    expect(window.removeEventListener).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  });

  it('should handle errors gracefully when protection fails', () => {
    const mockNativeModule = memoryProtection.getMockNativeModule();
    mockNativeModule.init_memory_protection.mockReturnValueOnce(-1);
    
    expect(() => {
      memoryProtection.protect(testBuffer);
    }).toThrow('Failed to initialize memory protection');
  });

  it('should log errors when update protection fails', () => {
    const mockNativeModule = memoryProtection.getMockNativeModule();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    
    // First protect successfully
    memoryProtection.protect(testBuffer);
    
    // Then fail the update
    mockNativeModule.update_memory_protection.mockReturnValueOnce(-1);
    memoryProtection.updateProtection();
    
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
}); 