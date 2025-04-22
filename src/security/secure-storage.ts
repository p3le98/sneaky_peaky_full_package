/**
 * @fileoverview Secure Storage Module
 * 
 * Implements secure storage for sensitive data with encryption
 * following the tiered security approach.
 * 
 * Security Controls:
 * - NIST 800-53 SC-28: Protection of Information at Rest
 * - NIST 800-53 SC-12: Cryptographic Key Establishment and Management
 */

import { Crypto } from '@peculiar/webcrypto'; // Reuse existing library from package.json
import { TPMKeyStorage } from '../crypto/secure-key-storage';

// Create a crypto instance
const crypto = new Crypto();

// Chrome API type definition
declare const chrome: {
  storage: {
    local: {
      get: (keys: string | string[] | null) => Promise<Record<string, any>>;
      set: (items: Record<string, any>) => Promise<void>;
      remove: (keys: string | string[]) => Promise<void>;
    }
  }
};

/**
 * Encryption options for different security tiers
 */
export type StorageTier = 'essential' | 'enhanced' | 'maximum';

export interface StorageOptions {
  algorithm: string;
  keyLength: number;
  iterations: number;
  requireAuth: boolean;
  autoExpire: boolean;
  expireTime?: number; // milliseconds
}

/**
 * Tier-specific storage options
 */
const STORAGE_TIER_OPTIONS: Record<StorageTier, StorageOptions> = {
  essential: {
    algorithm: 'AES-GCM',
    keyLength: 128,
    iterations: 100000,
    requireAuth: false,
    autoExpire: false
  },
  enhanced: {
    algorithm: 'AES-GCM',
    keyLength: 256,
    iterations: 200000,
    requireAuth: false,
    autoExpire: true,
    expireTime: 60 * 60 * 1000 // 1 hour
  },
  maximum: {
    algorithm: 'AES-GCM',
    keyLength: 256,
    iterations: 600000,
    requireAuth: true,
    autoExpire: true,
    expireTime: 30 * 60 * 1000 // 30 minutes
  }
};

/**
 * Storage data with metadata
 */
interface StoredData<T> {
  data: T;
  created: number;
  expires?: number;
  iv: string; // Initialization vector as base64
}

/**
 * Secure Storage Implementation
 */
export class SecureStorage {
  private tier: StorageTier;
  private options: StorageOptions;
  private keyStorage: TPMKeyStorage;
  private encryptionKey: CryptoKey | null = null;
  private memoryCache: Map<string, StoredData<any>> = new Map();
  private masterKeyId = 'secure_storage_master_key';

  /**
   * Create a new secure storage instance
   * @param tier - Security tier
   */
  constructor(tier: StorageTier = 'essential') {
    this.tier = tier;
    this.options = STORAGE_TIER_OPTIONS[tier];
    this.keyStorage = new TPMKeyStorage();
  }

  /**
   * Initialize the secure storage
   * This generates or retrieves the encryption key
   */
  async initialize(): Promise<void> {
    await this.keyStorage.initialize();
    
    try {
      // Try to retrieve existing key
      const keyData = await this.keyStorage.retrieveKey(this.masterKeyId);
      
      if (keyData) {
        // Import existing key
        this.encryptionKey = await crypto.subtle.importKey(
          'raw',
          new Uint8Array(keyData as ArrayBuffer),
          {
            name: this.options.algorithm,
            length: this.options.keyLength
          },
          false,
          ['encrypt', 'decrypt']
        );
      } else {
        // Generate new key
        await this.generateEncryptionKey();
      }
    } catch (error) {
      console.error('Failed to initialize secure storage:', error);
      throw new Error('Secure storage initialization failed');
    }
  }

  /**
   * Generate a new encryption key and store it
   */
  private async generateEncryptionKey(): Promise<void> {
    try {
      this.encryptionKey = await crypto.subtle.generateKey(
        {
          name: this.options.algorithm,
          length: this.options.keyLength
        },
        true,
        ['encrypt', 'decrypt']
      );

      // Export and store the key
      const keyData = await crypto.subtle.exportKey('raw', this.encryptionKey);
      await this.keyStorage.storeKey(this.masterKeyId, new Uint8Array(keyData));
    } catch (error) {
      console.error('Failed to generate encryption key:', error);
      throw new Error('Encryption key generation failed');
    }
  }

  /**
   * Set the security tier
   * @param tier - Security tier
   */
  setTier(tier: StorageTier): void {
    this.tier = tier;
    this.options = STORAGE_TIER_OPTIONS[tier];
    // Clear memory cache when changing tiers
    this.memoryCache.clear();
  }

  /**
   * Store data securely
   * @param key - Storage key
   * @param data - Data to store
   */
  async store<T>(key: string, data: T): Promise<void> {
    if (!this.encryptionKey) {
      await this.initialize();
    }

    // Generate random IV for this encryption
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    // Prepare the data with metadata
    const storageData: StoredData<T> = {
      data,
      created: Date.now(),
      iv: Buffer.from(iv).toString('base64')
    };
    
    // Add expiry if enabled
    if (this.options.autoExpire && this.options.expireTime) {
      storageData.expires = storageData.created + this.options.expireTime;
    }
    
    // Convert to string for encryption
    const dataString = JSON.stringify(storageData);
    
    try {
      // Encrypt the data
      const encryptedData = await crypto.subtle.encrypt(
        {
          name: this.options.algorithm,
          iv
        },
        this.encryptionKey!,
        new TextEncoder().encode(dataString)
      );
      
      // Store encrypted data
      const encryptedString = Buffer.from(encryptedData).toString('base64');
      
      // Store in memory cache
      this.memoryCache.set(key, storageData);
      
      // Store in browser storage
      await chrome.storage.local.set({ [key]: encryptedString });
    } catch (error) {
      console.error('Encryption failed:', error);
      throw new Error('Failed to securely store data');
    }
  }

  /**
   * Retrieve data securely
   * @param key - Storage key
   * @returns The stored data or null if not found or expired
   */
  async retrieve<T>(key: string): Promise<T | null> {
    if (!this.encryptionKey) {
      await this.initialize();
    }
    
    // Check memory cache first
    if (this.memoryCache.has(key)) {
      const cachedData = this.memoryCache.get(key) as StoredData<T>;
      
      // Check if expired
      if (cachedData.expires && cachedData.expires < Date.now()) {
        this.memoryCache.delete(key);
        await this.remove(key);
        return null;
      }
      
      return cachedData.data;
    }
    
    // Retrieve from browser storage
    const storageData = await chrome.storage.local.get(key);
    if (!storageData[key]) {
      return null;
    }
    
    try {
      // Decrypt the data
      const encryptedData = Buffer.from(storageData[key], 'base64');
      
      // Retrieve stored data with metadata
      const result = await chrome.storage.local.get(key);
      if (!result[key]) {
        return null;
      }
      
      // Decrypt the data
      const encryptedBytes = Uint8Array.from(atob(result[key]), c => c.charCodeAt(0));
      
      // First need to parse JSON to get the IV
      // This is a safe parsing since we're just retrieving the IV
      let partialData: Partial<StoredData<T>>;
      try {
        const base64Data = result[key];
        const jsonData = atob(base64Data.split('.')[0]); // get metadata part
        partialData = JSON.parse(jsonData);
        
        if (!partialData.iv) {
          throw new Error('Invalid data format - missing IV');
        }
      } catch (err) {
        console.error('Failed to parse storage metadata:', err);
        return null;
      }
      
      const iv = Uint8Array.from(atob(partialData.iv!), c => c.charCodeAt(0));
      
      const decryptedData = await crypto.subtle.decrypt(
        {
          name: this.options.algorithm,
          iv
        },
        this.encryptionKey!,
        encryptedBytes
      );
      
      // Parse the decrypted data
      const decodedString = new TextDecoder().decode(decryptedData);
      const storedData = JSON.parse(decodedString) as StoredData<T>;
      
      // Check if expired
      if (storedData.expires && storedData.expires < Date.now()) {
        await this.remove(key);
        return null;
      }
      
      // Cache in memory
      this.memoryCache.set(key, storedData);
      
      return storedData.data;
    } catch (error) {
      console.error('Decryption failed:', error);
      return null;
    }
  }

  /**
   * Remove data from storage
   * @param key - Storage key
   */
  async remove(key: string): Promise<void> {
    // Remove from memory cache
    this.memoryCache.delete(key);
    
    // Remove from browser storage
    await chrome.storage.local.remove(key);
  }

  /**
   * Clear all stored data
   */
  async clear(): Promise<void> {
    // Clear memory cache
    this.memoryCache.clear();
    
    // Clear browser storage (we should only clear our data)
    const allData = await chrome.storage.local.get(null);
    const keysToRemove = Object.keys(allData).filter(k => 
      k !== this.masterKeyId && !k.startsWith('system_')
    );
    
    if (keysToRemove.length > 0) {
      await chrome.storage.local.remove(keysToRemove);
    }
  }
} 