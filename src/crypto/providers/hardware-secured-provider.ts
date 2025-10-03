/**
 * @fileoverview Hardware-Secured Crypto Provider 
 * Implementation using hardware security modules when available
 */

import { CryptoProvider, DiffieHellmanKeyPair } from './crypto-provider';
import { X25519 } from '../x25519';
import { SecureStorage, TPMStorage, SecurityLevel } from '../secure-storage';
import { CryptoCore } from '../crypto-core';
import { 
  HardwareSecurityError, 
  EncryptionError, 
  DecryptionError, 
  KeyDerivationError,
  KeyExchangeError
} from '../errors';

/**
 * Hardware-secured crypto provider that uses hardware security modules when available
 */
export class HardwareSecuredProvider implements CryptoProvider {
  readonly name = 'hardware-secured';
  readonly version = '1.0.0';
  
  private readonly x25519: X25519;
  private readonly storage: SecureStorage;
  private readonly tpmStorage: TPMStorage;
  
  // Add initialization state
  private initialized: boolean = false;
  private isHardwareAvailable: boolean = false;
  
  // For fallback handling
  private fallbackAttempts: Map<string, number> = new Map();
  private maxFallbackAttempts: number = 3;
  
  constructor(storage: SecureStorage) {
    this.x25519 = new X25519();
    this.storage = storage;
    this.tpmStorage = new TPMStorage();
    // Don't perform async operations in constructor
  }

  /**
   * Explicit async initialization method
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;
    
    try {
      this.isHardwareAvailable = await this.tpmStorage.isHardwareSecurityAvailable();
      console.log(`Hardware security ${this.isHardwareAvailable ? 'is' : 'is not'} available`);
    } catch (error) {
      console.error('Failed to check hardware security availability:', error);
      this.isHardwareAvailable = false;
    }
    
    this.initialized = true;
  }
  
  /**
   * Check if hardware security is available on this device
   */
  async isHardwareSecurityAvailable(): Promise<boolean> {
    if (!this.initialized) await this.initialize();
    return this.isHardwareAvailable;
  }
  
  /**
   * Tracks fallback attempts for a specific operation
   */
  private trackFallback(operation: string): boolean {
    const attempts = this.fallbackAttempts.get(operation) || 0;
    if (attempts >= this.maxFallbackAttempts) {
      // Reset counter but return false to indicate we should stop trying hardware
      this.fallbackAttempts.set(operation, 0);
      return false;
    }
    
    this.fallbackAttempts.set(operation, attempts + 1);
    return true;
  }
  
  /**
   * Reset fallback counter for an operation that succeeded
   */
  private resetFallback(operation: string): void {
    this.fallbackAttempts.set(operation, 0);
  }
  
  /**
   * Generate a key pair for the Diffie-Hellman ratchet
   */
  async generateKeyPair(): Promise<DiffieHellmanKeyPair> {
    if (!this.initialized) await this.initialize();
    
    const operationId = 'generateKeyPair';
    
    if (this.isHardwareAvailable && this.trackFallback(operationId)) {
      try {
        // Generate a keypair with hardware backing
        const publicKeyHandle = await this.tpmStorage.generateKey('x25519-key');
        
        // Store the handle for later use
        const privateKeyHandle = await this.storage.storeKey(
          new TextEncoder().encode(publicKeyHandle),
          3600000 // 1 hour lifetime
        );
        
        // Reset fallback counter on success
        this.resetFallback(operationId);
        
        // Return keypair with handles
        return {
          // Public key will be the actual key bytes
          publicKey: new TextEncoder().encode(publicKeyHandle),
          // Private key will be a handle reference to the hardware-protected key
          privateKey: new TextEncoder().encode(privateKeyHandle)
        };
      } catch (error) {
        console.error('Hardware key generation failed, falling back to software:', error);
      }
    }
    
    // Fall back to software implementation
    try {
      return this.x25519.generateKeyPair();
    } catch (error) {
      throw new KeyExchangeError('Failed to generate key pair', error as Error);
    }
  }
  
  /**
   * Calculate a shared secret from a private key and a public key
   */
  async calculateSharedSecret(privateKey: Uint8Array, publicKey: Uint8Array): Promise<Uint8Array> {
    if (!this.initialized) await this.initialize();
    
    const operationId = 'calculateSharedSecret';
    
    if (this.isHardwareAvailable && this.trackFallback(operationId)) {
      try {
        // Check if privateKey is a hardware key handle
        const privateKeyStr = new TextDecoder().decode(privateKey);
        if (privateKeyStr.startsWith('tpm:')) {
          // Use hardware to calculate shared secret
          const keyHandle = await this.storage.retrieveKey(privateKeyStr);
          if (keyHandle) {
            // Sign the public key to derive the shared secret
            const result = await this.tpmStorage.sign(
              new TextDecoder().decode(keyHandle),
              publicKey
            );
            
            // Reset fallback counter on success
            this.resetFallback(operationId);
            
            return result;
          }
        }
      } catch (error) {
        console.error('Hardware shared secret calculation failed, falling back to software:', error);
      }
    }
    
    // Fall back to software implementation
    try {
      return this.x25519.getSharedSecret(privateKey, publicKey);
    } catch (error) {
      throw new KeyExchangeError('Failed to calculate shared secret', error as Error);
    }
  }
  
  /**
   * Derive a key from input key material
   */
  async deriveKey(keyMaterial: Uint8Array, salt: Uint8Array, info: string): Promise<Uint8Array> {
    if (!this.initialized) await this.initialize();
    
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
    if (!this.initialized) await this.initialize();
    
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
    if (!this.initialized) await this.initialize();
    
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
    if (!this.initialized) await this.initialize();
    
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
    if (!this.initialized) await this.initialize();
    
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
    const operationId = 'secureWipe';
    
    if (this.isHardwareAvailable && this.trackFallback(operationId)) {
      try {
        this.tpmStorage.secureWipe(data);
        this.resetFallback(operationId);
        return;
      } catch (error) {
        console.error('Hardware secure wipe failed, falling back to software:', error);
      }
    }
    
    CryptoCore.secureWipe(data);
  }
  
  /**
   * Get a random byte array of the specified length
   */
  getRandomBytes(length: number): Uint8Array {
    return CryptoCore.getRandomBytes(length);
  }
  
  /**
   * Implementation of robust fallback pattern for any crypto operation
   */
  async withFallback<T>(
    operation: string,
    primaryImplementation: () => Promise<T>,
    fallbackImplementation: () => Promise<T>
  ): Promise<T> {
    try {
      // Try primary implementation
      const result = await primaryImplementation();
      this.resetFallback(operation);
      return result;
    } catch (error) {
      console.warn(`Primary implementation failed: ${(error as Error).message}`);
      
      // Check if we should still try hardware
      if (!this.trackFallback(operation)) {
        console.warn(`Disabled hardware for ${operation} after multiple failures`);
      }
      
      // Fall back to secondary implementation
      return await fallbackImplementation();
    }
  }
} 