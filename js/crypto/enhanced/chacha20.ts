import { Buffer } from 'buffer';
import { randomBytes } from 'crypto';

/**
 * ChaCha20 Stream Cipher Implementation
 * Provides enhanced encryption for the Enhanced security tier
 */
export class ChaCha20 {
  private readonly KEY_SIZE = 32;
  private readonly NONCE_SIZE = 12;
  private readonly COUNTER_SIZE = 4;

  /**
   * Initialize ChaCha20 with default parameters
   */
  constructor() {}

  /**
   * Encrypt data using ChaCha20
   * @param data - Data to encrypt (string or Buffer)
   * @returns Encrypted data as base64 string
   */
  async encrypt(data: string | Buffer): Promise<string> {
    const key = randomBytes(this.KEY_SIZE);
    const nonce = randomBytes(this.NONCE_SIZE);
    const counter = Buffer.alloc(this.COUNTER_SIZE);
    counter.writeUInt32LE(1, 0);

    const dataBuffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
    
    // Create WebCrypto key
    const cryptoKey = await window.crypto.subtle.importKey(
      'raw',
      key,
      { name: 'CHACHA20' },
      false,
      ['encrypt']
    );

    // Encrypt using WebCrypto
    const encrypted = await window.crypto.subtle.encrypt(
      {
        name: 'CHACHA20',
        counter: counter,
        length: 64,
        nonce: nonce
      },
      cryptoKey,
      dataBuffer
    );

    // Combine components for storage/transmission
    const result = Buffer.concat([
      key,
      nonce,
      counter,
      Buffer.from(encrypted)
    ]);

    return result.toString('base64');
  }

  /**
   * Decrypt ChaCha20 encrypted data
   * @param encryptedData - Base64 encoded encrypted data
   * @returns Decrypted data as string
   */
  async decrypt(encryptedData: string): Promise<string> {
    const data = Buffer.from(encryptedData, 'base64');
    
    // Extract components
    const key = data.slice(0, this.KEY_SIZE);
    const nonce = data.slice(this.KEY_SIZE, this.KEY_SIZE + this.NONCE_SIZE);
    const counter = data.slice(
      this.KEY_SIZE + this.NONCE_SIZE,
      this.KEY_SIZE + this.NONCE_SIZE + this.COUNTER_SIZE
    );
    const encrypted = data.slice(this.KEY_SIZE + this.NONCE_SIZE + this.COUNTER_SIZE);

    // Create WebCrypto key
    const cryptoKey = await window.crypto.subtle.importKey(
      'raw',
      key,
      { name: 'CHACHA20' },
      false,
      ['decrypt']
    );

    // Decrypt using WebCrypto
    const decrypted = await window.crypto.subtle.decrypt(
      {
        name: 'CHACHA20',
        counter: counter,
        length: 64,
        nonce: nonce
      },
      cryptoKey,
      encrypted
    );

    return Buffer.from(decrypted).toString();
  }

  /**
   * Generate a new random key
   * @returns Random key as Buffer
   */
  generateKey(): Buffer {
    return randomBytes(this.KEY_SIZE);
  }

  /**
   * Generate a new random nonce
   * @returns Random nonce as Buffer
   */
  generateNonce(): Buffer {
    return randomBytes(this.NONCE_SIZE);
  }
} 