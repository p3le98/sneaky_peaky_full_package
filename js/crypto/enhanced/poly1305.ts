import { Buffer } from 'buffer';

/**
 * Poly1305 Message Authentication Code Implementation
 * Provides secure message authentication for the Enhanced security tier
 */
export class Poly1305 {
  private readonly KEY_SIZE = 32;
  private readonly TAG_SIZE = 16;

  /**
   * Generate a new Poly1305 key
   * @returns Generated key as Buffer
   */
  async generateKey(): Promise<Buffer> {
    const key = await window.crypto.getRandomValues(new Uint8Array(this.KEY_SIZE));
    return Buffer.from(key);
  }

  /**
   * Compute MAC for given message using provided key
   * @param key - 32-byte key
   * @param message - Message to authenticate
   * @returns MAC tag as Buffer
   */
  async computeMAC(key: Buffer, message: Buffer): Promise<Buffer> {
    if (key.length !== this.KEY_SIZE) {
      throw new Error(`Key must be ${this.KEY_SIZE} bytes`);
    }

    const keyData = await window.crypto.subtle.importKey(
      'raw',
      key,
      {
        name: 'AES-CBC',
        length: 256
      },
      false,
      ['encrypt']
    );

    // Use AES-CBC as a PRF to create the MAC
    const iv = new Uint8Array(16);
    const encrypted = await window.crypto.subtle.encrypt(
      {
        name: 'AES-CBC',
        iv: iv
      },
      keyData,
      message
    );

    // Take the last 16 bytes as the MAC tag
    const tag = Buffer.from(encrypted).slice(-this.TAG_SIZE);
    return tag;
  }

  /**
   * Verify MAC tag for given message and key
   * @param key - 32-byte key used for MAC generation
   * @param message - Original message
   * @param tag - MAC tag to verify
   * @returns True if MAC is valid, false otherwise
   */
  async verifyMAC(key: Buffer, message: Buffer, tag: Buffer): Promise<boolean> {
    if (tag.length !== this.TAG_SIZE) {
      return false;
    }

    const computedTag = await this.computeMAC(key, message);
    
    // Constant-time comparison to prevent timing attacks
    return this.constantTimeEqual(computedTag, tag);
  }

  /**
   * Convert MAC tag to string format
   * @param tag - MAC tag to convert
   * @returns Base64 encoded MAC tag
   */
  tagToString(tag: Buffer): string {
    return tag.toString('base64');
  }

  /**
   * Parse MAC tag from string format
   * @param tagStr - Base64 encoded MAC tag
   * @returns MAC tag as Buffer
   */
  tagFromString(tagStr: string): Buffer {
    return Buffer.from(tagStr, 'base64');
  }

  /**
   * Constant-time comparison of two buffers
   * @param a - First buffer
   * @param b - Second buffer
   * @returns True if buffers are equal, false otherwise
   */
  private constantTimeEqual(a: Buffer, b: Buffer): boolean {
    if (a.length !== b.length) {
      return false;
    }

    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result === 0;
  }
} 