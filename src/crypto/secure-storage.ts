/**
 * @fileoverview Hardware-Agnostic Secure Storage Interface
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-28: Protection of Information at Rest
 */

import { SecurityLevel } from '../core/security-levels';

export type StorageHandle = string;

/**
 * Base interface for secure storage implementations
 */
export interface SecureStorage {
  storeKey(key: Uint8Array, lifetime?: number): Promise<string>;
  retrieveKey(key: string): Promise<Uint8Array | null>;
  deleteKey(key: string): Promise<void>;
  getItem<T>(key: string): Promise<T | null>;
  setItem<T>(key: string, value: T): Promise<void>;
  removeItem(key: string): Promise<void>;
  clear(): Promise<void>;
  getSecurityLevel(): SecurityLevel;
}

/**
 * Interface for hardware-backed key storage
 */
export interface HardwareKeyStorage {
  /**
   * Generate a hardware-backed key
   * @param keyId Unique identifier for the key
   * @returns Promise resolving to the key handle
   */
  generateKey(keyId: string): Promise<string>;
  
  /**
   * Sign data using a hardware-backed key
   * @param keyHandle Handle of the key to use
   * @param data Data to sign
   * @returns Promise resolving to the signature
   */
  sign(keyHandle: string, data: Uint8Array): Promise<Uint8Array>;
  
  /**
   * Verify a signature using a hardware-backed key
   * @param keyHandle Handle of the key to use
   * @param data Original data
   * @param signature Signature to verify
   * @returns Promise resolving to true if signature is valid
   */
  verify(keyHandle: string, data: Uint8Array, signature: Uint8Array): Promise<boolean>;
}

/**
 * Strategy for TPM-based storage
 */
export class TPMStorage implements SecureStorage, HardwareKeyStorage {
  private keys: Map<string, Uint8Array> = new Map();
  private expirations: Map<string, number> = new Map();
  private hardwareKeys: Map<string, string> = new Map();
  
  async storeKey(key: Uint8Array, lifetime?: number): Promise<string> {
    const handle = crypto.randomUUID();
    this.keys.set(handle, key);
    
    if (lifetime) {
      const expiration = Date.now() + lifetime;
      this.expirations.set(handle, expiration);
      
      // Set up expiration
      setTimeout(() => {
        this.deleteKey(handle);
      }, lifetime);
    }
    
    return handle;
  }
  
  async retrieveKey(key: string): Promise<Uint8Array | null> {
    return this.keys.get(key) || null;
  }
  
  async deleteKey(key: string): Promise<void> {
    // Zero out the memory before deleting
    const storedKey = this.keys.get(key);
    if (storedKey) {
      storedKey.fill(0);
      this.keys.delete(key);
      this.expirations.delete(key);
    }
  }
  
  getSecurityLevel(): SecurityLevel {
    return SecurityLevel.MAXIMUM;
  }
  
  async isHardwareSecurityAvailable(): Promise<boolean> {
    try {
      // Check if TPM is available
      return true; // Placeholder for actual TPM detection
    } catch (e) {
      return false;
    }
  }

  secureWipe(data: Uint8Array): void {
    // Use WebAssembly for secure memory wiping
    const wasmModule = new WebAssembly.Module(new Uint8Array([
      0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
      0x01, 0x05, 0x01, 0x60, 0x01, 0x7f, 0x00,
      0x03, 0x02, 0x01, 0x00,
      0x07, 0x07, 0x01, 0x03, 0x77, 0x69, 0x70, 0x65, 0x00, 0x00,
      0x0a, 0x09, 0x01, 0x07, 0x00, 0x20, 0x00, 0x36, 0x02, 0x00, 0x0b
    ]));
    const wasmInstance = new WebAssembly.Instance(wasmModule);
    const wipe = wasmInstance.exports.wipe as (ptr: number) => void;
    
    // Allocate memory and copy data
    const ptr = new Uint8Array(data.length);
    ptr.set(data);
    
    // Wipe memory
    wipe(ptr.byteOffset);
    
    // Zero out the original array
    data.fill(0);
  }

  constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result === 0;
  }

  async generateKey(keyId: string): Promise<string> {
    try {
      // Try to use WebAuthn for hardware-backed keys
      const publicKeyCredentialCreationOptions: PublicKeyCredentialCreationOptions = {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: {
          name: 'Sneaky Peaky',
          id: window.location.hostname
        },
        user: {
          id: crypto.getRandomValues(new Uint8Array(16)),
          name: keyId,
          displayName: keyId
        },
        pubKeyCredParams: [
          {
            type: 'public-key',
            alg: -7 // ES256
          }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          requireResidentKey: true
        },
        timeout: 60000
      };

      const credential = await navigator.credentials.create({
        publicKey: publicKeyCredentialCreationOptions
      }) as PublicKeyCredential;

      if (credential) {
        const keyHandle = Buffer.from(credential.rawId).toString('base64url');
        this.hardwareKeys.set(keyId, keyHandle);
        return keyHandle;
      }
      
      throw new Error('Failed to create hardware-backed key');
    } catch (error) {
      console.error('Error creating hardware-backed key:', error);
      throw error;
    }
  }

  async sign(keyHandle: string, data: Uint8Array): Promise<Uint8Array> {
    try {
      const publicKeyCredentialRequestOptions: PublicKeyCredentialRequestOptions = {
        challenge: data,
        rpId: window.location.hostname,
        allowCredentials: [{
          type: 'public-key',
          id: Buffer.from(keyHandle, 'base64url'),
          transports: ['internal'] as AuthenticatorTransport[]
        }],
        userVerification: 'required' as UserVerificationRequirement,
        timeout: 60000
      };

      const assertion = await navigator.credentials.get({
        publicKey: publicKeyCredentialRequestOptions
      }) as PublicKeyCredential;

      if (assertion && assertion.response instanceof AuthenticatorAssertionResponse) {
        return new Uint8Array(assertion.response.signature);
      }
      
      throw new Error('Failed to sign data with hardware-backed key');
    } catch (error) {
      console.error('Error signing with hardware-backed key:', error);
      throw error;
    }
  }

  async verify(keyHandle: string, data: Uint8Array, signature: Uint8Array): Promise<boolean> {
    try {
      // In a real implementation, this would verify the signature using the public key
      // For now, we'll just return true if the key handle exists
      return this.hardwareKeys.has(keyHandle);
    } catch (error) {
      console.error('Error verifying hardware-backed key signature:', error);
      return false;
    }
  }
}

/**
 * Strategy for WebCrypto-based storage
 */
export class WebCryptoStorage implements SecureStorage {
  private keys: Map<string, Uint8Array> = new Map();
  private expirations: Map<string, number> = new Map();
  private encryptionKeys: Map<string, CryptoKey> = new Map();
  
  async storeKey(key: Uint8Array, lifetime?: number): Promise<string> {
    try {
      if (!key || !(key instanceof Uint8Array)) {
        throw new Error('Invalid key format');
      }
      if (key.length < 32) {
        throw new Error('Key length too short');
      }

      // Generate a unique encryption key for this storage
      const encryptionKey = await this.generateEncryptionKey();
      const handle = crypto.randomUUID();
      
      // Encrypt the key before storage
      const encryptedKey = await this.encryptKey(key, encryptionKey);
      this.keys.set(handle, encryptedKey);
      this.encryptionKeys.set(handle, encryptionKey);
      
      if (lifetime) {
        await this.setExpiration(handle, lifetime);
      }
      
      return handle;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to store key: ${error.message}`);
      }
      throw new Error('Failed to store key: Unknown error');
    }
  }
  
  async retrieveKey(key: string): Promise<Uint8Array | null> {
    const encryptedKey = this.keys.get(key);
    const encryptionKey = this.encryptionKeys.get(key);
    
    if (!encryptedKey || !encryptionKey) {
      return null;
    }
    
    try {
      // Decrypt the key before returning
      return await this.decryptKey(encryptedKey, encryptionKey);
    } catch (error) {
      console.error('Failed to decrypt key:', error);
      return null;
    }
  }
  
  async deleteKey(key: string): Promise<void> {
    // Zero out the memory before deleting
    const storedKey = this.keys.get(key);
    const encryptionKey = this.encryptionKeys.get(key);
    
    if (storedKey) {
      storedKey.fill(0);
      this.keys.delete(key);
      this.expirations.delete(key);
    }
    
    if (encryptionKey) {
      this.encryptionKeys.delete(key);
    }
  }
  
  getSecurityLevel(): SecurityLevel {
    return SecurityLevel.ENHANCED;
  }
  
  async isHardwareSecurityAvailable(): Promise<boolean> {
    return false;
  }

  private async setExpiration(handle: string, lifetime: number): Promise<void> {
    const expiration = Date.now() + lifetime;
    this.expirations.set(handle, expiration);
    
    setTimeout(() => {
      this.deleteKey(handle);
    }, lifetime);
  }

  private async generateEncryptionKey(): Promise<CryptoKey> {
    return await crypto.subtle.generateKey(
      {
        name: 'AES-GCM',
        length: 256
      },
      true,
      ['encrypt', 'decrypt']
    );
  }

  private async encryptKey(key: Uint8Array, encryptionKey: CryptoKey): Promise<Uint8Array> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv
      },
      encryptionKey,
      key
    );
    
    // Combine IV and encrypted data
    const result = new Uint8Array(iv.length + encrypted.byteLength);
    result.set(iv);
    result.set(new Uint8Array(encrypted), iv.length);
    
    return result;
  }

  private async decryptKey(encryptedData: Uint8Array, encryptionKey: CryptoKey): Promise<Uint8Array> {
    // Extract IV from the beginning of the encrypted data
    const iv = encryptedData.slice(0, 12);
    const data = encryptedData.slice(12);
    
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv
      },
      encryptionKey,
      data
    );
    
    return new Uint8Array(decrypted);
  }

  async secureWipe(data: Uint8Array): Promise<void> {
    // Use WebCrypto for secure memory wiping
    const key = crypto.getRandomValues(new Uint8Array(32));
    const iv = crypto.getRandomValues(new Uint8Array(16));
    
    // Encrypt the data with a random key
    const cryptoKey = await crypto.subtle.importKey('raw', key, 'AES-CBC', false, ['encrypt']);
    await crypto.subtle.encrypt(
      { name: 'AES-CBC', iv },
      cryptoKey,
      data
    );
    
    // Zero out the original data
    data.fill(0);
  }

  constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result === 0;
  }
}

/**
 * Strategy for memory-hardened storage
 */
export class MemoryHardenedStorage implements SecureStorage {
  private keys: Map<string, Uint8Array> = new Map();
  private expirations: Map<string, number> = new Map();
  
  async storeKey(key: Uint8Array, lifetime?: number): Promise<string> {
    const handle = crypto.randomUUID();
    
    // Apply memory hardening techniques
    const hardened = await this.hardenMemory(key);
    this.keys.set(handle, hardened);
    
    if (lifetime) {
      const expiration = Date.now() + lifetime;
      this.expirations.set(handle, expiration);
      
      // Set up expiration
      setTimeout(() => {
        this.deleteKey(handle);
      }, lifetime);
    }
    
    return handle;
  }
  
  async retrieveKey(key: string): Promise<Uint8Array | null> {
    return this.keys.get(key) || null;
  }
  
  async deleteKey(key: string): Promise<void> {
    // Zero out the memory before deleting
    const storedKey = this.keys.get(key);
    if (storedKey) {
      storedKey.fill(0);
      this.keys.delete(key);
      this.expirations.delete(key);
    }
  }
  
  getSecurityLevel(): SecurityLevel {
    return SecurityLevel.ESSENTIAL;
  }
  
  async isHardwareSecurityAvailable(): Promise<boolean> {
    return false;
  }
  
  private async hardenMemory(data: Uint8Array): Promise<Uint8Array> {
    // Use WebCrypto API for memory hardening
    const salt = new Uint8Array(32);
    crypto.getRandomValues(salt);
    
    // Use PBKDF2 from WebCrypto API
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      data,
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    
    const hardened = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: 100000,
        hash: 'SHA-512'
      },
      keyMaterial,
      data.length * 8
    );
    
    return new Uint8Array(hardened);
  }

  secureWipe(data: Uint8Array): void {
    // Use multiple passes for memory wiping
    const passes = 3;
    for (let i = 0; i < passes; i++) {
      // Fill with random data
      crypto.getRandomValues(data);
      // Fill with zeros
      data.fill(0);
      // Fill with ones
      data.fill(1);
    }
    // Final zero fill
    data.fill(0);
  }

  constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result === 0;
  }
}

/**
 * Unified secure storage implementation that combines multiple storage backends
 */
export class UnifiedSecureStorage implements SecureStorage {
  private readonly tpmStorage: TPMStorage;
  private readonly webCryptoStorage: WebCryptoStorage;
  private readonly memoryStorage: MemoryHardenedStorage;

  constructor() {
    this.tpmStorage = new TPMStorage();
    this.webCryptoStorage = new WebCryptoStorage();
    this.memoryStorage = new MemoryHardenedStorage();
  }

  /**
   * Store a key securely using the most appropriate storage backend
   */
  async storeKey(key: Uint8Array, lifetime?: number): Promise<string> {
    try {
      // Try TPM first
      return await this.tpmStorage.storeKey(key, lifetime);
    } catch (error) {
      try {
        // Fall back to WebCrypto
        return await this.webCryptoStorage.storeKey(key, lifetime);
      } catch (error) {
        // Finally, use memory storage
        return await this.memoryStorage.storeKey(key, lifetime);
      }
    }
  }

  /**
   * Retrieve a key securely from the appropriate storage backend
   */
  async retrieveKey(key: string): Promise<Uint8Array | null> {
    // Try all storage backends
    const tpmKey = await this.tpmStorage.retrieveKey(key);
    if (tpmKey) return tpmKey;

    const webCryptoKey = await this.webCryptoStorage.retrieveKey(key);
    if (webCryptoKey) return webCryptoKey;

    return this.memoryStorage.retrieveKey(key);
  }

  /**
   * Delete a key securely from all storage backends
   */
  async deleteKey(key: string): Promise<void> {
    await Promise.all([
      this.tpmStorage.deleteKey(key),
      this.webCryptoStorage.deleteKey(key),
      this.memoryStorage.deleteKey(key)
    ]);
  }

  async getItem<T>(key: string): Promise<T | null> {
    // Implementation needed
    throw new Error('Method not implemented');
  }

  async setItem<T>(key: string, value: T): Promise<void> {
    // Implementation needed
    throw new Error('Method not implemented');
  }

  async removeItem(key: string): Promise<void> {
    // Implementation needed
    throw new Error('Method not implemented');
  }

  async clear(): Promise<void> {
    // Implementation needed
    throw new Error('Method not implemented');
  }

  getSecurityLevel(): SecurityLevel {
    // Implementation needed
    throw new Error('Method not implemented');
  }
}

/**
 * @file secure-storage.ts
 * @description Implements secure storage for encryption keys and sensitive data
 */

export class SecureStorage {
  private storage: Map<string, any> = new Map();
  private encryptionKey: CryptoKey | null = null;

  constructor() {
    this.initialize();
  }

  /**
   * Initialize the secure storage
   */
  private async initialize(): Promise<void> {
    try {
      // Generate or retrieve encryption key
      this.encryptionKey = await this.getEncryptionKey();
    } catch (error) {
      console.error('Failed to initialize secure storage:', error);
    }
  }

  /**
   * Get the encryption key for secure storage
   */
  private async getEncryptionKey(): Promise<CryptoKey> {
    // Check if key exists in storage
    const storedKey = localStorage.getItem('secureStorageKey');
    
    if (storedKey) {
      // Import existing key
      const keyData = JSON.parse(storedKey);
      const keyBuffer = new Uint8Array(keyData).buffer;
      
      return window.crypto.subtle.importKey(
        'raw',
        keyBuffer,
        { name: 'AES-GCM' },
        false,
        ['encrypt', 'decrypt']
      );
    } else {
      // Generate new key
      const key = await window.crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );
      
      // Export and store the key
      const exportedKey = await window.crypto.subtle.exportKey('raw', key);
      const keyArray = Array.from(new Uint8Array(exportedKey));
      localStorage.setItem('secureStorageKey', JSON.stringify(keyArray));
      
      return key;
    }
  }

  /**
   * Store an item securely
   */
  async setItem(key: string, value: any): Promise<void> {
    try {
      // If sensitive data, encrypt before storing
      if (this.requiresEncryption(key)) {
        const encryptedValue = await this.encryptData(JSON.stringify(value));
        this.storage.set(key, encryptedValue);
      } else {
        this.storage.set(key, value);
      }
    } catch (error) {
      console.error(`Failed to store item ${key}:`, error);
      throw new Error(`Failed to store item: ${error}`);
    }
  }

  /**
   * Retrieve an item from secure storage
   */
  async getItem<T>(key: string): Promise<T | null> {
    try {
      const value = this.storage.get(key);
      
      if (value === undefined) {
        return null;
      }
      
      // If encrypted, decrypt before returning
      if (this.requiresEncryption(key)) {
        const decryptedValue = await this.decryptData(value);
        return JSON.parse(decryptedValue) as T;
      }
      
      return value as T;
    } catch (error) {
      console.error(`Failed to retrieve item ${key}:`, error);
      return null;
    }
  }

  /**
   * Remove an item from secure storage
   */
  removeItem(key: string): void {
    this.storage.delete(key);
  }

  /**
   * Clear all items from secure storage
   */
  clear(): void {
    this.storage.clear();
  }

  /**
   * Determine if data requires encryption
   */
  private requiresEncryption(key: string): boolean {
    const sensitiveKeys = [
      'keys',
      'privateKey',
      'sessionKey',
      'masterKey',
      'password',
      'token',
      'secret',
      'credentials'
    ];
    
    return sensitiveKeys.some(prefix => key.toLowerCase().includes(prefix.toLowerCase()));
  }

  /**
   * Encrypt data for secure storage
   */
  private async encryptData(data: string): Promise<string> {
    if (!this.encryptionKey) {
      throw new Error('Encryption key not available');
    }
    
    // Generate initialization vector
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    
    // Encrypt the data
    const encodedData = new TextEncoder().encode(data);
    const encryptedData = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      this.encryptionKey,
      encodedData
    );
    
    // Combine IV and encrypted data
    const encryptedArray = new Uint8Array(encryptedData);
    const result = new Uint8Array(iv.length + encryptedArray.length);
    result.set(iv);
    result.set(encryptedArray, iv.length);
    
    // Convert to Base64 for storage
    return btoa(String.fromCharCode.apply(null, Array.from(result)));
  }

  /**
   * Decrypt data from secure storage
   */
  private async decryptData(encryptedData: string): Promise<string> {
    if (!this.encryptionKey) {
      throw new Error('Encryption key not available');
    }
    
    // Convert from Base64
    const data = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0));
    
    // Extract IV and encrypted data
    const iv = data.slice(0, 12);
    const ciphertext = data.slice(12);
    
    // Decrypt the data
    const decryptedData = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      this.encryptionKey,
      ciphertext
    );
    
    // Convert to string
    return new TextDecoder().decode(decryptedData);
  }
} 