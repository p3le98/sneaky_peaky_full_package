/**
 * @fileoverview Consolidated Cryptographic Primitives
 * Provides canonical implementations of core cryptographic operations
 */

export class CryptoCore {
  /**
   * HKDF (HMAC-based Key Derivation Function)
   * Derives one or more keys from input key material
   * 
   * @param keyMaterial Input key material
   * @param salt Salt value (can be null, but fixed salt is recommended)
   * @param info Context-specific info string
   * @returns Derived key
   */
  static async deriveKey(keyMaterial: Uint8Array, salt: Uint8Array, info: string): Promise<Uint8Array> {
    // Import the key material
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyMaterial,
      { name: 'HKDF' },
      false,
      ['deriveKey', 'deriveBits']
    );
    
    // Derive the key
    const derivedKey = await crypto.subtle.deriveKey(
      {
        name: 'HKDF',
        salt,
        info: new TextEncoder().encode(info),
        hash: 'SHA-256'
      },
      cryptoKey,
      { name: 'AES-GCM', length: 256 },
      true, // Exportable
      ['encrypt', 'decrypt']
    );
    
    // Export the raw key material
    return new Uint8Array(await crypto.subtle.exportKey('raw', derivedKey));
  }

  /**
   * HMAC (Hash-based Message Authentication Code)
   * Calculates a MAC for a message using a key
   * 
   * @param key The key for the HMAC
   * @param message The message to authenticate
   * @returns The resulting HMAC
   */
  static async calculateMAC(key: Uint8Array, message: Uint8Array): Promise<Uint8Array> {
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      key,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    
    const signature = await crypto.subtle.sign(
      'HMAC',
      cryptoKey,
      message
    );
    
    return new Uint8Array(signature);
  }

  /**
   * Verify an HMAC for a message
   * 
   * @param key The key used for the HMAC
   * @param message The original message
   * @param mac The MAC to verify
   * @returns True if the MAC is valid
   */
  static async verifyMAC(key: Uint8Array, message: Uint8Array, mac: Uint8Array): Promise<boolean> {
    const calculatedMAC = await this.calculateMAC(key, message);
    return this.constantTimeEqual(calculatedMAC, mac);
  }

  /**
   * Constant-time comparison of two byte arrays
   * Prevents timing attacks by ensuring the execution time is independent of the data
   * 
   * @param a First byte array
   * @param b Second byte array
   * @returns True if arrays are equal
   */
  static constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    
    return result === 0;
  }

  /**
   * Securely wipe a byte array
   * Overwrites the memory with random data before zeroing
   * 
   * @param data The data to wipe
   */
  static secureWipe(data: Uint8Array): void {
    // Overwrite with random values
    crypto.getRandomValues(data);
    // Overwrite with zeros
    data.fill(0);
  }

  /**
   * Generate cryptographically secure random bytes
   * 
   * @param length Number of bytes to generate
   * @returns Random byte array
   */
  static getRandomBytes(length: number): Uint8Array {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return bytes;
  }
} 