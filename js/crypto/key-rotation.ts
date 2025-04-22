/**
 * Key Rotation Management
 * 
 * This module handles the secure rotation of cryptographic keys,
 * ensuring both forward secrecy and backward compatibility.
 */

/**
 * Interface for key data
 */
export interface RotatableKey {
  id: string;
  version: number;
  key: ArrayBuffer;
  algorithm: string;
  created: number;
  expires?: number;
  rotationDate?: number;
  metadata?: Record<string, any>;
}

/**
 * Policy for key rotation
 */
export interface RotationPolicy {
  // Maximum key age in milliseconds
  maxAge: number;
  // Whether to allow use of expired keys for decryption
  allowExpiredForDecryption: boolean;
  // Whether to automatically rotate keys when they expire
  autoRotate: boolean;
}

/**
 * Manages key rotation with safely synchronized operations
 */
export class KeyRotationManager {
  private rotationLockName: string = 'key-rotation-lock';
  private keyStore: Map<string, RotatableKey[]> = new Map();
  private defaultPolicy: RotationPolicy = {
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    allowExpiredForDecryption: true,
    autoRotate: true
  };
  
  /**
   * Creates a new key rotation manager
   * 
   * @param lockPrefix - Optional prefix for lock names
   */
  constructor(lockPrefix: string = '') {
    if (lockPrefix) {
      this.rotationLockName = `${lockPrefix}-${this.rotationLockName}`;
    }
  }
  
  /**
   * Executes a callback while holding the rotation lock
   * 
   * @param callback - Function to execute with the lock
   * @returns Promise resolving to the callback result
   */
  async withRotationLock<T>(callback: () => Promise<T> | T): Promise<T> {
    return navigator.locks.request(this.rotationLockName, async () => {
      return await callback();
    });
  }
  
  /**
   * Generates a new key
   * 
   * @param keyId - ID to assign to the key
   * @param algorithm - Algorithm to use for key generation
   * @returns Promise resolving to the generated key
   */
  async generateKey(keyId: string, algorithm: string = 'AES-GCM'): Promise<RotatableKey> {
    return this.withRotationLock(async () => {
      // In a real implementation, this would use Web Crypto API
      // For testing, we'll simulate key generation
      
      // Create a new key
      const newKey: RotatableKey = {
        id: keyId,
        version: 1,
        key: new Uint8Array(32).buffer, // Simulated key material
        algorithm,
        created: Date.now()
      };
      
      // Store the key
      this.storeKey(newKey);
      
      return newKey;
    });
  }
  
  /**
   * Rotates a key, generating a new version
   * 
   * @param keyId - ID of the key to rotate
   * @returns Promise resolving to the new key version
   */
  async rotateKey(keyId: string): Promise<RotatableKey> {
    return this.withRotationLock(async () => {
      // Get current key versions
      const keyVersions = this.keyStore.get(keyId) || [];
      
      if (keyVersions.length === 0) {
        throw new Error(`Key ${keyId} not found`);
      }
      
      // Get the latest version
      const latestKey = keyVersions[0];
      
      // Create a new version
      const newKey: RotatableKey = {
        id: keyId,
        version: latestKey.version + 1,
        key: new Uint8Array(32).buffer, // Simulated key material
        algorithm: latestKey.algorithm,
        created: Date.now()
      };
      
      // Mark the rotation date on the old key
      latestKey.rotationDate = newKey.created;
      
      // Store the new key as the most recent version
      keyVersions.unshift(newKey);
      this.keyStore.set(keyId, keyVersions);
      
      return newKey;
    });
  }
  
  /**
   * Gets the current active key for encryption
   * 
   * @param keyId - ID of the key to retrieve
   * @returns Promise resolving to the current key, rotating if needed
   */
  async getCurrentKey(keyId: string): Promise<RotatableKey> {
    return this.withRotationLock(async () => {
      const keyVersions = this.keyStore.get(keyId) || [];
      
      if (keyVersions.length === 0) {
        throw new Error(`Key ${keyId} not found`);
      }
      
      const currentKey = keyVersions[0];
      
      // Check if the key needs rotation based on age
      if (this.defaultPolicy.autoRotate && this.isKeyExpired(currentKey)) {
        return this.rotateKey(keyId);
      }
      
      return currentKey;
    });
  }
  
  /**
   * Gets all versions of a key for decryption
   * 
   * @param keyId - ID of the key to retrieve
   * @returns Promise resolving to all key versions
   */
  async getAllKeyVersions(keyId: string): Promise<RotatableKey[]> {
    return this.withRotationLock(async () => {
      const keyVersions = this.keyStore.get(keyId) || [];
      
      if (keyVersions.length === 0) {
        throw new Error(`Key ${keyId} not found`);
      }
      
      return [...keyVersions];
    });
  }
  
  /**
   * Stores a key in the key store
   * 
   * @param key - The key to store
   */
  private storeKey(key: RotatableKey): void {
    // Get existing versions or create new array
    const keyVersions = this.keyStore.get(key.id) || [];
    
    // Add the new key at the beginning (most recent)
    keyVersions.unshift(key);
    
    // Update the store
    this.keyStore.set(key.id, keyVersions);
  }
  
  /**
   * Checks if a key is expired
   * 
   * @param key - The key to check
   * @returns True if the key is expired
   */
  private isKeyExpired(key: RotatableKey): boolean {
    const now = Date.now();
    
    // If the key has an explicit expiration, use that
    if (key.expires && now > key.expires) {
      return true;
    }
    
    // Otherwise check against the default policy
    const keyAge = now - key.created;
    return keyAge > this.defaultPolicy.maxAge;
  }
  
  /**
   * Sets a custom rotation policy
   * 
   * @param policy - The policy to set
   */
  setRotationPolicy(policy: Partial<RotationPolicy>): void {
    this.defaultPolicy = {
      ...this.defaultPolicy,
      ...policy
    };
  }
} 