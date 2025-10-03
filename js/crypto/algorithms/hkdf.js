/**
 * HKDF implementation for key derivation
 */
export class HKDF {
  constructor() {
    this.hashLength = 32; // 256 bits
  }

  /**
   * Derive a key using HKDF
   */
  async deriveKey(key, salt, info) {
    try {
      // Import the key material
      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        key,
        { name: 'HKDF' },
        false,
        ['deriveKey', 'deriveBits']
      );
      
      // Convert info to Uint8Array if it's a string
      const infoBytes = typeof info === 'string' 
        ? new TextEncoder().encode(info) 
        : info;
      
      // Derive key bits
      const derivedBits = await crypto.subtle.deriveBits(
        {
          name: 'HKDF',
          hash: 'SHA-256',
          salt: salt,
          info: infoBytes
        },
        cryptoKey,
        256 // 256 bits
      );
      
      return new Uint8Array(derivedBits);
    } catch (error) {
      console.error('Error deriving key with HKDF:', error);
      throw error;
    }
  }

  /**
   * Derive multiple keys using HKDF
   */
  async deriveKeys(key, salt, info, count) {
    try {
      const keys = [];
      
      for (let i = 0; i < count; i++) {
        const keyInfo = `${info}_${i}`;
        const derivedKey = await this.deriveKey(key, salt, keyInfo);
        keys.push(derivedKey);
      }
      
      return keys;
    } catch (error) {
      console.error('Error deriving multiple keys with HKDF:', error);
      throw error;
    }
  }
} 