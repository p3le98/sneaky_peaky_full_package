/**
 * @fileoverview Standard Crypto Provider 
 * Implementation using WebCrypto API and X25519 for Diffie-Hellman
 */

import { CryptoProvider, DiffieHellmanKeyPair } from './crypto-provider';
import { X25519 } from '../x25519';
import { CryptoCore } from '../crypto-core';
import { 
  EncryptionError, 
  DecryptionError, 
  KeyDerivationError,
  KeyExchangeError
} from '../errors';

/**
 * Standard crypto provider using WebCrypto API with X25519
 */
export class StandardCryptoProvider implements CryptoProvider {
  readonly name = 'standard';
  readonly version = '1.0.0';
  
  private readonly x25519: X25519;
  
  constructor() {
    this.x25519 = new X25519();
  }
  
  /**
   * Generate a key pair for the Diffie-Hellman ratchet
   */
  async generateKeyPair(): Promise<DiffieHellmanKeyPair> {
    try {
      return await this.x25519.generateKeyPair();
    } catch (error) {
      throw new KeyExchangeError('Failed to generate key pair', error as Error);
    }
  }
  
  /**
   * Calculate a shared secret from a private key and a public key
   */
  async calculateSharedSecret(privateKey: Uint8Array, publicKey: Uint8Array): Promise<Uint8Array> {
    try {
      return await this.x25519.getSharedSecret(privateKey, publicKey);
    } catch (error) {
      throw new KeyExchangeError('Failed to calculate shared secret', error as Error);
    }
  }
  
  /**
   * Derive a key from input key material
   */
  async deriveKey(keyMaterial: Uint8Array, salt: Uint8Array, info: string): Promise<Uint8Array> {
    try {
      return await CryptoCore.deriveKey(keyMaterial, salt, info);
    } catch (error) {
      throw new KeyDerivationError('Failed to derive key', error as Error);
    }
  }
  
  /**
   * Encrypt a message using a key
   */
  async encrypt(key: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array> {
    try {
      // Generate IV
      const iv = crypto.getRandomValues(new Uint8Array(12));
      
      // Import key
      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        key,
        { name: 'AES-GCM' },
        false,
        ['encrypt']
      );
      
      // Encrypt
      const ciphertext = await crypto.subtle.encrypt(
        {
          name: 'AES-GCM',
          iv,
          tagLength: 128
        },
        cryptoKey,
        plaintext
      );
      
      // Combine IV and ciphertext
      const result = new Uint8Array(iv.length + ciphertext.byteLength);
      result.set(iv, 0);
      result.set(new Uint8Array(ciphertext), iv.length);
      
      return result;
    } catch (error) {
      throw new EncryptionError('Failed to encrypt data', error as Error);
    }
  }
  
  /**
   * Decrypt a message using a key
   */
  async decrypt(key: Uint8Array, ciphertext: Uint8Array): Promise<Uint8Array> {
    try {
      // Extract IV
      const iv = ciphertext.slice(0, 12);
      const encrypted = ciphertext.slice(12);
      
      // Import key
      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        key,
        { name: 'AES-GCM' },
        false,
        ['decrypt']
      );
      
      // Decrypt
      const plaintext = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv,
          tagLength: 128
        },
        cryptoKey,
        encrypted
      );
      
      return new Uint8Array(plaintext);
    } catch (error) {
      throw new DecryptionError('Failed to decrypt data', error as Error);
    }
  }
  
  /**
   * Calculate a message authentication code
   */
  async calculateMAC(key: Uint8Array, message: Uint8Array): Promise<Uint8Array> {
    try {
      return await CryptoCore.calculateMAC(key, message);
    } catch (error) {
      throw new EncryptionError('Failed to calculate MAC', error as Error);
    }
  }
  
  /**
   * Verify a message authentication code
   */
  async verifyMAC(key: Uint8Array, message: Uint8Array, mac: Uint8Array): Promise<boolean> {
    try {
      return await CryptoCore.verifyMAC(key, message, mac);
    } catch (error) {
      // Don't throw on verification failure, just return false
      console.warn('MAC verification failed:', error);
      return false;
    }
  }
  
  /**
   * Securely compare two byte arrays in constant time
   */
  constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
    return CryptoCore.constantTimeEqual(a, b);
  }
  
  /**
   * Securely wipe a byte array
   */
  secureWipe(data: Uint8Array): void {
    CryptoCore.secureWipe(data);
  }
  
  /**
   * Get a random byte array of the specified length
   */
  getRandomBytes(length: number): Uint8Array {
    return CryptoCore.getRandomBytes(length);
  }
} 