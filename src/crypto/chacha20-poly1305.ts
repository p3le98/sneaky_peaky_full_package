import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

export class ChaCha20Poly1305 {
  private readonly algorithm = 'chacha20-poly1305';
  private readonly nonceLength = 12; // 96 bits
  private readonly tagLength = 16; // 128 bits

  /**
   * Encrypt data using ChaCha20-Poly1305
   * @param key Encryption key
   * @param plaintext Data to encrypt
   * @returns Encrypted data with nonce and auth tag
   */
  async encrypt(key: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array> {
    // Generate nonce
    const nonce = randomBytes(this.nonceLength);
    
    // Create cipher
    const cipher = createCipheriv(this.algorithm, key, nonce);
    
    // Encrypt
    const encrypted = Buffer.concat([
      cipher.update(plaintext),
      cipher.final()
    ]);
    
    // Get auth tag
    const tag = cipher.getAuthTag();
    
    // Return nonce + encrypted + tag
    return Buffer.concat([nonce, encrypted, tag]);
  }

  /**
   * Decrypt data using ChaCha20-Poly1305
   * @param key Decryption key
   * @param encryptedData Encrypted data with nonce and auth tag
   * @returns Decrypted data
   */
  async decrypt(key: Uint8Array, encryptedData: Uint8Array): Promise<Uint8Array> {
    // Extract nonce, ciphertext, and tag
    const nonce = encryptedData.slice(0, this.nonceLength);
    const tag = encryptedData.slice(-this.tagLength);
    const ciphertext = encryptedData.slice(
      this.nonceLength,
      encryptedData.length - this.tagLength
    );
    
    // Create decipher
    const decipher = createDecipheriv(this.algorithm, key, nonce);
    decipher.setAuthTag(tag);
    
    // Decrypt
    return Buffer.concat([
      decipher.update(ciphertext),
      decipher.final()
    ]);
  }
} 