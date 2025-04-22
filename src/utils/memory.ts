/**
 * Memory Security Utilities
 * 
 * This module provides functions for secure memory handling,
 * specifically focused on wiping sensitive data from memory.
 */

/**
 * Securely wipes a buffer by zeroing its contents
 * 
 * @param buffer - The buffer to wipe
 * @returns A promise that resolves when the buffer is wiped
 */
export async function wipeMemory(buffer: ArrayBuffer | Uint8Array): Promise<void> {
  try {
    if (buffer instanceof ArrayBuffer) {
      const view = new Uint8Array(buffer);
      view.fill(0);
    } else if (buffer instanceof Uint8Array) {
      buffer.fill(0);
    } else {
      throw new Error('Invalid buffer type');
    }
  } catch (error) {
    console.error('Error wiping memory:', error);
    throw new Error('Failed to wipe memory');
  }
}

/**
 * Wipes sensitive data from a string by overwriting the memory
 * Note: Due to JavaScript string immutability, this is best-effort
 * and not guaranteed to fully remove the data from memory
 * 
 * @param str - The string containing sensitive data
 * @returns An empty string
 */
export function wipeString(str: string): string {
  if (!str) return '';
  
  // Create a mutable buffer from the string
  const encoder = new TextEncoder();
  const buffer = encoder.encode(str);
  
  // Wipe the buffer
  wipeMemory(buffer.buffer);
  
  // Return empty string
  return '';
}

/**
 * Creates a secure container for sensitive data that can be wiped when no longer needed
 */
export class SecureBuffer {
  private buffer: ArrayBuffer;
  private isWiped: boolean = false;
  
  /**
   * Creates a new secure buffer
   * 
   * @param data - Initial data or size for the buffer
   */
  constructor(data: ArrayBuffer | Uint8Array | number) {
    if (typeof data === 'number') {
      this.buffer = new ArrayBuffer(data);
    } else if (data instanceof ArrayBuffer) {
      this.buffer = data.slice(0);
    } else {
      this.buffer = data.buffer.slice(0);
    }
  }
  
  /**
   * Gets the buffer (if not wiped)
   */
  get(): ArrayBuffer {
    if (this.isWiped) {
      throw new Error('Secure buffer has been wiped');
    }
    return this.buffer;
  }
  
  /**
   * Wipes the buffer securely
   */
  async wipe(): Promise<void> {
    if (!this.isWiped) {
      await wipeMemory(this.buffer);
      this.isWiped = true;
    }
  }
  
  /**
   * Whether the buffer has been wiped
   */
  get wiped(): boolean {
    return this.isWiped;
  }
} 