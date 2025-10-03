import { createHash, createHmac } from 'crypto';

/**
 * HKDF implementation for key derivation
 */
export class HKDF {
  private readonly hash: string = 'sha256';
  private readonly hashLength: number = 32; // 256 bits

  /**
   * Derive a key using HKDF
   */
  async deriveKey(
    key: Uint8Array,
    salt: Uint8Array,
    info: string
  ): Promise<Uint8Array> {
    // Import the key material
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      key,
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
      false,
      ['encrypt', 'decrypt']
    );
    
    // Export the raw key material
    return new Uint8Array(await crypto.subtle.exportKey('raw', derivedKey));
  }

  /**
   * Derive multiple keys using HKDF
   */
  async deriveKeys(
    key: Uint8Array,
    salt: Uint8Array,
    info: string,
    count: number
  ): Promise<Uint8Array[]> {
    const keys: Uint8Array[] = [];
    
    for (let i = 0; i < count; i++) {
      const keyInfo = `${info}_${i}`;
      const derivedKey = await this.deriveKey(key, salt, keyInfo);
      keys.push(derivedKey);
    }
    
    return keys;
  }

  /**
   * Derive key material using HKDF
   * @param ikm Input keying material
   * @param info Additional information
   * @param length Desired output length in bytes
   * @returns Array of derived keys
   */
  async derive(ikm: Uint8Array, info: string, length: number): Promise<Uint8Array[]> {
    // Extract
    const prk = this.extract(ikm);
    
    // Expand
    return this.expand(prk, new TextEncoder().encode(info), length);
  }

  /**
   * HKDF-Extract operation
   */
  private extract(ikm: Uint8Array): Uint8Array {
    const salt = new Uint8Array(this.hashLength).fill(0);
    const hmac = createHmac(this.hash, salt);
    hmac.update(ikm);
    return hmac.digest();
  }

  /**
   * HKDF-Expand operation
   */
  private expand(prk: Uint8Array, info: Uint8Array, length: number): Uint8Array[] {
    const n = Math.ceil(length / this.hashLength);
    const result: Uint8Array[] = [];
    
    let t = new Uint8Array(0);
    let tPrev = new Uint8Array(0);
    
    for (let i = 0; i < n; i++) {
      const hmac = createHmac(this.hash, prk);
      hmac.update(tPrev);
      hmac.update(info);
      hmac.update(new Uint8Array([i + 1]));
      
      t = hmac.digest();
      tPrev = t;
      
      result.push(t);
    }
    
    return result;
  }
} 