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
  usageCount?: number; // Track how many times this key is used
  lastUsed?: number;   // Timestamp of last use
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
  private masterKey: CryptoKey | null = null; // Used for key wrapping
  private auditLog: { event: string, keyId: string, version: number, timestamp: number, info?: any }[] = [];
  private defaultPolicy: RotationPolicy = {
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days (privacy-friendly default)
    allowExpiredForDecryption: false,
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
    // Use 'any' for the callback to satisfy the linter
    return navigator.locks.request(this.rotationLockName, callback as any) as Promise<T>;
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
      // Generate real key material
      const keyMaterial = window.crypto.getRandomValues(new Uint8Array(32)).buffer;
      const wrappedKey = await this.wrapKeyMaterial(keyMaterial);
      const newKey: RotatableKey = {
        id: keyId,
        version: 1,
        key: wrappedKey,
        algorithm,
        created: Date.now(),
        usageCount: 0,
        lastUsed: 0
      };
      this.storeKey(newKey);
      this.logAudit('create', keyId, 1);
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
      const keyVersions = this.keyStore.get(keyId) || [];
      if (keyVersions.length === 0) throw new Error(`Key ${keyId} not found`);
      const latestKey = keyVersions[0];
      const keyMaterial = window.crypto.getRandomValues(new Uint8Array(32)).buffer;
      const wrappedKey = await this.wrapKeyMaterial(keyMaterial);
      const newKey: RotatableKey = {
        id: keyId,
        version: latestKey.version + 1,
        key: wrappedKey,
        algorithm: latestKey.algorithm,
        created: Date.now(),
        usageCount: 0,
        lastUsed: 0
      };
      latestKey.rotationDate = newKey.created;
      keyVersions.unshift(newKey);
      this.keyStore.set(keyId, keyVersions);
      this.logAudit('rotate', keyId, newKey.version);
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
      if (keyVersions.length === 0) throw new Error(`Key ${keyId} not found`);
      const currentKey = keyVersions[0];
      if (this.defaultPolicy.autoRotate && this.isKeyExpired(currentKey)) {
        return this.rotateKey(keyId);
      }
      // Update usage tracking
      currentKey.usageCount = (currentKey.usageCount || 0) + 1;
      currentKey.lastUsed = Date.now();
      this.logAudit('use', keyId, currentKey.version);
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
      if (keyVersions.length === 0) throw new Error(`Key ${keyId} not found`);
      // Update usage tracking for all keys (for decryption)
      keyVersions.forEach(k => {
        k.usageCount = (k.usageCount || 0) + 1;
        k.lastUsed = Date.now();
        this.logAudit('use', keyId, k.version);
      });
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
  
  async setMasterKeyFromPassword(password: string): Promise<void> {
    // Derive a master key from the user's password using PBKDF2
    const encoder = new TextEncoder();
    const salt = encoder.encode('key-rotation-master-salt');
    const baseKey = await window.crypto.subtle.importKey(
      'raw', encoder.encode(password), { name: 'PBKDF2' }, false, ['deriveKey']
    );
    this.masterKey = await window.crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['wrapKey', 'unwrapKey', 'encrypt', 'decrypt']
    );
  }
  
  private async wrapKeyMaterial(keyMaterial: ArrayBuffer): Promise<ArrayBuffer> {
    if (!this.masterKey) throw new Error('Master key not set');
    // Import the key material as a CryptoKey
    const keyToWrap = await window.crypto.subtle.importKey(
      'raw', keyMaterial, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']
    );
    // Generate a random IV
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    // Wrap the key
    const wrapped = await window.crypto.subtle.wrapKey(
      'raw', keyToWrap, this.masterKey, { name: 'AES-GCM', iv }
    );
    // Prepend IV to wrapped key
    const result = new Uint8Array(iv.length + wrapped.byteLength);
    result.set(iv, 0);
    result.set(new Uint8Array(wrapped), iv.length);
    return result.buffer;
  }
  
  private async unwrapKeyMaterial(wrapped: ArrayBuffer): Promise<ArrayBuffer> {
    if (!this.masterKey) throw new Error('Master key not set');
    const iv = new Uint8Array(wrapped).slice(0, 12);
    const wrappedKey = new Uint8Array(wrapped).slice(12);
    const cryptoKey = await window.crypto.subtle.unwrapKey(
      'raw', wrappedKey, this.masterKey, { name: 'AES-GCM', iv },
      { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']
    );
    return await window.crypto.subtle.exportKey('raw', cryptoKey);
  }
  
  async backupKey(keyId: string): Promise<string> {
    // Export the wrapped key as base64 for backup
    const keyVersions = this.keyStore.get(keyId) || [];
    if (keyVersions.length === 0) throw new Error(`Key ${keyId} not found`);
    const wrapped = keyVersions[0].key;
    this.logAudit('backup', keyId, keyVersions[0].version);
    return btoa(String.fromCharCode(...new Uint8Array(wrapped)));
  }
  
  async restoreKey(keyId: string, base64: string, algorithm: string = 'AES-GCM'): Promise<RotatableKey> {
    // Restore a key from a base64 backup
    const wrapped = Uint8Array.from(atob(base64), c => c.charCodeAt(0)).buffer;
    // Unwrap to verify (privacy-by-design: never store unverified material)
    await this.unwrapKeyMaterial(wrapped);
    const newKey: RotatableKey = {
      id: keyId,
      version: 1,
      key: wrapped,
      algorithm,
      created: Date.now(),
      usageCount: 0,
      lastUsed: 0
    };
    this.storeKey(newKey);
    this.logAudit('restore', keyId, 1);
    return newKey;
  }
  
  async deleteKey(keyId: string): Promise<void> {
    return this.withRotationLock(async () => {
      const keyVersions = this.keyStore.get(keyId) || [];
      if (keyVersions.length === 0) throw new Error(`Key ${keyId} not found`);
      // Securely erase all key material
      keyVersions.forEach(k => {
        if (k.key) {
          const arr = new Uint8Array(k.key);
          arr.fill(0);
        }
      });
      this.keyStore.delete(keyId);
      this.logAudit('delete', keyId, keyVersions[0]?.version || 0);
    });
  }
  
  private logAudit(event: string, keyId: string, version: number, info?: any) {
    // Privacy-preserving: only log hashed keyId, version, timestamp, and event type
    const hashedId = this.hashKeyId(keyId);
    this.auditLog.push({ event, keyId: hashedId, version, timestamp: Date.now(), info });
  }
  
  private hashKeyId(keyId: string): string {
    // Simple hash for privacy (not cryptographically strong, but avoids plaintext)
    let hash = 0;
    for (let i = 0; i < keyId.length; i++) {
      hash = ((hash << 5) - hash) + keyId.charCodeAt(i);
      hash |= 0;
    }
    return hash.toString(16);
  }
  
  getAuditLog() {
    return [...this.auditLog];
  }
} 