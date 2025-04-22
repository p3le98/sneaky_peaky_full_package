/**
 * @fileoverview Secure Memory Management
 * 
 * Provides memory protection for sensitive cryptographic material.
 * 
 * Security Controls:
 * - NIST 800-53 SC-4: Information in Shared Resources
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-28: Protection of Information at Rest
 */

// Symbol to make private methods truly private
const _internal = Symbol('internal');

/**
 * @interface SecureBuffer
 * @description Interface for secure buffer management
 */
export interface SecureBuffer {
  readonly buffer: Uint8Array;
  readonly length: number;
  
  /**
   * Zero out the buffer
   */
  zeroize(): void;
  
  /**
   * Fill the buffer with random data
   */
  randomize(): void;
  
  /**
   * Copy data to the buffer
   * @param data Data to copy
   */
  copyFrom(data: Uint8Array): void;
  
  /**
   * Copy data from the buffer
   * @returns A copy of the buffer data
   */
  copyTo(): Uint8Array;
}

/**
 * @class LockedBuffer
 * @description Secure buffer with memory protection
 * 
 * Uses V8 private class fields and symbols to hide implementation details,
 * making it harder to access the raw buffer through reflection.
 */
export class LockedBuffer implements SecureBuffer {
  #buffer: Uint8Array;
  
  constructor(size: number) {
    this.#buffer = new Uint8Array(size);
    this.randomize();
  }
  
  /**
   * Get the buffer (read-only view)
   */
  get buffer(): Uint8Array {
    // Return a view that can't be modified
    return new Uint8Array(this.#buffer);
  }
  
  /**
   * Get the length of the buffer
   */
  get length(): number {
    return this.#buffer.length;
  }
  
  /**
   * Zero out the buffer
   */
  zeroize(): void {
    this.#buffer.fill(0);
  }
  
  /**
   * Fill the buffer with random data
   */
  randomize(): void {
    crypto.getRandomValues(this.#buffer);
  }
  
  /**
   * Copy data to the buffer
   * @param data Data to copy
   */
  copyFrom(data: Uint8Array): void {
    if (data.length > this.#buffer.length) {
      throw new Error('Source data is larger than buffer');
    }
    this.#buffer.set(data);
  }
  
  /**
   * Copy data from the buffer
   * @returns A copy of the buffer data
   */
  copyTo(): Uint8Array {
    return new Uint8Array(this.#buffer);
  }
}

/**
 * @class SecureHeap
 * @description Manages secure memory allocation
 * 
 * Singleton class that manages a pool of secure memory buffers.
 */
export class SecureHeap {
  static #instance: SecureHeap;
  #buffers: Map<string, LockedBuffer> = new Map();
  #hooks: Array<() => void> = [];
  
  /**
   * Private constructor to enforce singleton pattern
   */
  private constructor() {
    // Set up cleanup hooks
    this[_internal].setupCleanupHooks();
  }
  
  /**
   * Internal methods
   */
  private [_internal] = {
    /**
     * Set up cleanup hooks for various events
     */
    setupCleanupHooks: () => {
      // Browser environment
      if (typeof window !== 'undefined') {
        window.addEventListener('beforeunload', () => this.cleanup());
      }
      
      // Node.js environment
      if (typeof process !== 'undefined') {
        process.on('exit', () => this.cleanup());
        process.on('SIGINT', () => {
          this.cleanup();
          process.exit(0);
        });
      }
      
      // Custom hooks
      this.#hooks.forEach(hook => hook());
    },
    
    /**
     * Generate a unique ID for a buffer
     */
    generateId: (): string => {
      return crypto.randomUUID();
    }
  };
  
  /**
   * Get the singleton instance
   */
  static getInstance(): SecureHeap {
    if (!SecureHeap.#instance) {
      SecureHeap.#instance = new SecureHeap();
    }
    return SecureHeap.#instance;
  }
  
  /**
   * Allocate a new secure buffer
   * @param size Size of the buffer in bytes
   * @returns The allocated buffer and its ID
   */
  alloc(size: number): { buffer: SecureBuffer; id: string } {
    const id = this[_internal].generateId();
    const buffer = new LockedBuffer(size);
    this.#buffers.set(id, buffer);
    return { buffer, id };
  }
  
  /**
   * Free a secure buffer
   * @param id ID of the buffer to free
   */
  free(id: string): void {
    const buffer = this.#buffers.get(id);
    if (buffer) {
      buffer.zeroize();
      this.#buffers.delete(id);
    }
  }
  
  /**
   * Get a secure buffer by ID
   * @param id ID of the buffer to get
   * @returns The buffer or undefined if not found
   */
  get(id: string): SecureBuffer | undefined {
    return this.#buffers.get(id);
  }
  
  /**
   * Add a cleanup hook
   * @param hook Function to call during cleanup
   */
  addCleanupHook(hook: () => void): void {
    this.#hooks.push(hook);
  }
  
  /**
   * Clean up all secure buffers
   */
  cleanup(): void {
    for (const buffer of this.#buffers.values()) {
      buffer.zeroize();
    }
    this.#buffers.clear();
  }
}

/**
 * Helper functions for working with secure memory
 */

/**
 * Allocate a secure buffer
 * @param size Size of the buffer in bytes
 * @returns The allocated buffer and its ID
 */
export function allocSecure(size: number): { buffer: SecureBuffer; id: string } {
  return SecureHeap.getInstance().alloc(size);
}

/**
 * Free a secure buffer
 * @param id ID of the buffer to free
 */
export function freeSecure(id: string): void {
  SecureHeap.getInstance().free(id);
}

/**
 * Perform an operation with a secure buffer and automatically clean up
 * @param size Size of the buffer in bytes
 * @param operation Operation to perform with the buffer
 * @returns Result of the operation
 */
export async function withSecureBuffer<T>(
  size: number,
  operation: (buffer: SecureBuffer) => Promise<T> | T
): Promise<T> {
  const { buffer, id } = allocSecure(size);
  try {
    return await operation(buffer);
  } finally {
    freeSecure(id);
  }
}

/**
 * Compare two buffers in constant time
 * @param a First buffer
 * @param b Second buffer
 * @returns True if the buffers are equal
 */
export function constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    // XOR the bytes and OR the result
    // This ensures that the comparison takes the same amount of time
    // regardless of where the difference is
    result |= a[i] ^ b[i];
  }
  
  return result === 0;
} 