/**
 * Mock implementation of the MemoryProtection class for testing
 */
import { vi } from 'vitest';

export class MemoryProtection {
  private protectedRegions: Map<number, number> = new Map();
  private focusHandler: (() => void) | null = null;
  private mockNativeModule = {
    init_memory_protection: vi.fn().mockReturnValue(0),
    update_memory_protection: vi.fn().mockReturnValue(0),
    zeroize_memory: vi.fn().mockReturnValue(0)
  };

  constructor() {
    // Initialize focus loss detection
    this.initializeFocusDetection();
  }

  /**
   * Protects a memory region from cold-boot attacks
   * @param buffer Buffer to protect
   */
  protect(buffer: Buffer): void {
    // Use the buffer's memory address from a typed array view
    const uint8View = new Uint8Array(buffer);
    const addr = uint8View.byteOffset;
    const len = buffer.length;

    const result = this.mockNativeModule.init_memory_protection(addr, len);
    if (result !== 0) {
      throw new Error('Failed to initialize memory protection');
    }

    this.protectedRegions.set(addr, len);
  }

  /**
   * Updates memory protection with new poison values
   */
  updateProtection(): void {
    for (const [addr, len] of this.protectedRegions) {
      if (this.mockNativeModule.update_memory_protection() !== 0) {
        console.error(`Failed to update protection for region at ${addr}`);
      }
    }
  }

  /**
   * Zeroizes all protected memory regions
   */
  zeroize(): void {
    for (const [addr, len] of this.protectedRegions) {
      if (this.mockNativeModule.zeroize_memory(addr, len) !== 0) {
        console.error(`Failed to zeroize region at ${addr}`);
      }
    }
    this.protectedRegions.clear();
  }

  /**
   * Initializes focus loss detection
   */
  private initializeFocusDetection(): void {
    if (typeof window !== 'undefined') {
      this.focusHandler = () => {
        if (!document.hasFocus()) {
          this.zeroize();
        }
      };

      window.addEventListener('blur', this.focusHandler);
      window.addEventListener('visibilitychange', this.focusHandler);
    }
  }

  /**
   * Cleans up resources
   */
  cleanup(): void {
    this.zeroize();
    
    if (this.focusHandler && typeof window !== 'undefined') {
      window.removeEventListener('blur', this.focusHandler);
      window.removeEventListener('visibilitychange', this.focusHandler);
      this.focusHandler = null;
    }
  }

  // For testing purposes, expose the mock
  getMockNativeModule() {
    return this.mockNativeModule;
  }
} 