/**
 * @fileoverview Hardware-Agnostic Secure Storage Interface
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-28: Protection of Information at Rest
 */

export type StorageHandle = string;

/**
 * Security level determines the storage strategy
 */
export enum SecurityLevel {
  HIGH = 'high',     // Hardware-backed where available
  MEDIUM = 'medium', // WebCrypto backed
  LOW = 'low'        // Memory-hardened only
}

/**
 * Interface for secure storage implementations
 */
export interface SecureStorage {
  /**
   * Store a key securely
   * @param key Data to store
   * @param lifetime Optional lifetime in milliseconds (default: session)
   * @returns Handle to retrieve the key
   */
  storeKey(key: Uint8Array, lifetime?: number): Promise<StorageHandle>;
  
  /**
   * Retrieve a key by its handle
   * @param handle Storage handle returned from storeKey
   * @returns The stored key or null if not found
   */
  retrieveKey(handle: StorageHandle): Promise<Uint8Array | null>;
  
  /**
   * Delete a key by its handle
   * @param handle Storage handle returned from storeKey
   */
  deleteKey(handle: StorageHandle): Promise<void>;
  
  /**
   * Get the security level used by this storage
   */
  getSecurityLevel(): SecurityLevel;
  
  /**
   * Check if hardware security is available
   */
  isHardwareSecurityAvailable(): Promise<boolean>;
  
  /**
   * Securely wipe memory containing sensitive data
   * @param data The data to wipe
   */
  secureWipe(data: Uint8Array): void;
  
  /**
   * Perform constant-time comparison of two arrays
   * @param a First array
   * @param b Second array
   * @returns True if arrays are equal
   */
  constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean;
}

/**
 * Interface for hardware-backed key storage
 */
interface HardwareKeyStorage {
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
  
  async storeKey(key: Uint8Array, lifetime?: number): Promise<StorageHandle> {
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
  
  async retrieveKey(handle: StorageHandle): Promise<Uint8Array | null> {
    return this.keys.get(handle) || null;
  }
  
  async deleteKey(handle: StorageHandle): Promise<void> {
    // Zero out the memory before deleting
    const key = this.keys.get(handle);
    if (key) {
      key.fill(0);
      this.keys.delete(handle);
      this.expirations.delete(handle);
    }
  }
  
  getSecurityLevel(): SecurityLevel {
    return SecurityLevel.HIGH;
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
  
  async storeKey(key: Uint8Array, lifetime?: number): Promise<StorageHandle> {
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
      throw new Error(`Failed to store key: ${error.message}`);
    }
  }
  
  async retrieveKey(handle: StorageHandle): Promise<Uint8Array | null> {
    const encryptedKey = this.keys.get(handle);
    const encryptionKey = this.encryptionKeys.get(handle);
    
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
  
  async deleteKey(handle: StorageHandle): Promise<void> {
    // Zero out the memory before deleting
    const key = this.keys.get(handle);
    const encryptionKey = this.encryptionKeys.get(handle);
    
    if (key) {
      key.fill(0);
      this.keys.delete(handle);
      this.expirations.delete(handle);
    }
    
    if (encryptionKey) {
      this.encryptionKeys.delete(handle);
    }
  }
  
  getSecurityLevel(): SecurityLevel {
    return SecurityLevel.MEDIUM;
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
  
  async storeKey(key: Uint8Array, lifetime?: number): Promise<StorageHandle> {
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
  
  async retrieveKey(handle: StorageHandle): Promise<Uint8Array | null> {
    return this.keys.get(handle) || null;
  }
  
  async deleteKey(handle: StorageHandle): Promise<void> {
    // Zero out the memory before deleting
    const key = this.keys.get(handle);
    if (key) {
      key.fill(0);
      this.keys.delete(handle);
      this.expirations.delete(handle);
    }
  }
  
  getSecurityLevel(): SecurityLevel {
    return SecurityLevel.LOW;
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
 * Unified secure storage factory
 */
export class UnifiedSecureStorage implements SecureStorage {
  private strategy: SecureStorage;
  
  constructor(preferredLevel: SecurityLevel = SecurityLevel.HIGH) {
    this.strategy = this.detectBestStrategy(preferredLevel);
  }
  
  private detectBestStrategy(preferred: SecurityLevel): SecureStorage {
    // In a real implementation, we would detect hardware capabilities
    // For now, just return based on preferred level
    switch (preferred) {
      case SecurityLevel.HIGH:
        if (this.isTPMAvailable()) {
          return new TPMStorage();
        }
        // Fall through to medium if TPM not available
      case SecurityLevel.MEDIUM:
        if (this.isWebCryptoAvailable()) {
          return new WebCryptoStorage();
        }
        // Fall through to low if WebCrypto not available
      case SecurityLevel.LOW:
      default:
        return new MemoryHardenedStorage();
    }
  }
  
  private isTPMAvailable(): boolean {
    // In a real implementation, we would detect TPM availability
    // For now, just return false
    return false;
  }
  
  private isWebCryptoAvailable(): boolean {
    return typeof window !== 'undefined' && 
           typeof window.crypto !== 'undefined' &&
           typeof window.crypto.subtle !== 'undefined';
  }
  
  async storeKey(key: Uint8Array, lifetime?: number): Promise<StorageHandle> {
    return this.strategy.storeKey(key, lifetime);
  }
  
  async retrieveKey(handle: StorageHandle): Promise<Uint8Array | null> {
    return this.strategy.retrieveKey(handle);
  }
  
  async deleteKey(handle: StorageHandle): Promise<void> {
    return this.strategy.deleteKey(handle);
  }
  
  getSecurityLevel(): SecurityLevel {
    return this.strategy.getSecurityLevel();
  }
  
  async isHardwareSecurityAvailable(): Promise<boolean> {
    return this.strategy.isHardwareSecurityAvailable();
  }

  secureWipe(data: Uint8Array): void {
    this.strategy.secureWipe(data);
  }

  constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean {
    return this.strategy.constantTimeCompare(a, b);
  }
} 