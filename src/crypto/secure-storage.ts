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
}

/**
 * Strategy for TPM-based storage
 */
class TPMStorage implements SecureStorage {
  private keys: Map<string, Uint8Array> = new Map();
  private expirations: Map<string, number> = new Map();
  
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
}

/**
 * Strategy for WebCrypto-based storage
 */
class WebCryptoStorage implements SecureStorage {
  private keys: Map<string, Uint8Array> = new Map();
  private expirations: Map<string, number> = new Map();
  
  async storeKey(key: Uint8Array, lifetime?: number): Promise<StorageHandle> {
    const handle = crypto.randomUUID();
    
    // In real implementation, we would use WebCrypto to encrypt the key
    // For now, just store it in memory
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
    return SecurityLevel.MEDIUM;
  }
  
  async isHardwareSecurityAvailable(): Promise<boolean> {
    return false;
  }
}

/**
 * Strategy for memory-hardened storage
 */
class MemoryHardenedStorage implements SecureStorage {
  private keys: Map<string, Uint8Array> = new Map();
  private expirations: Map<string, number> = new Map();
  
  async storeKey(key: Uint8Array, lifetime?: number): Promise<StorageHandle> {
    const handle = crypto.randomUUID();
    
    // Apply memory hardening techniques
    const hardened = this.hardenMemory(key);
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
  
  private hardenMemory(data: Uint8Array): Uint8Array {
    // Simulate memory hardening (e.g., XORing with random data)
    return data;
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
} 