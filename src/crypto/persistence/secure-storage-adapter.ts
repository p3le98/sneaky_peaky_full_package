/**
 * @fileoverview Secure Storage Adapter
 * Provides a persistence layer with encryption, secure deletion, cache invalidation, and hardware security module support.
 */

import { SecureStorage } from '../secure-storage';
import { SecurityLevel } from '../../core/security-levels';

/**
 * Storage item with metadata
 */
interface StorageItem<T> {
  value: T;
  metadata: StorageItemMetadata;
  encryptionType: EncryptionType;
}

/**
 * Metadata for storage items
 */
interface StorageItemMetadata {
  createdAt: number;
  expiresAt?: number;
  accessCount: number;
  lastAccessed: number;
  sensitivity: SensitivityLevel;
  tags: string[];
}

/**
 * Encryption type for storage items
 */
enum EncryptionType {
  AES_GCM = 'aes-gcm',
  XCHACHA20 = 'xchacha20',
  HARDWARE_BACKED = 'hardware-backed',
  NONE = 'none'
}

/**
 * Sensitivity levels for data
 */
export enum SensitivityLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

/**
 * Cache policies for storage
 */
export enum CachePolicy {
  NEVER_CACHE = 'never-cache',
  CACHE_UNTIL_EXPIRED = 'cache-until-expired',
  CACHE_WITH_REFRESH = 'cache-with-refresh',
  CACHE_ALWAYS = 'cache-always'
}

/**
 * Storage options
 */
export interface StorageOptions {
  expiresIn?: number; // Time in milliseconds before item expires
  sensitivity?: SensitivityLevel;
  cachePolicy?: CachePolicy;
  useHardwareSecurity?: boolean;
  tags?: string[];
}

/**
 * Default options by security level
 */
const DEFAULT_OPTIONS: Record<SecurityLevel, Partial<StorageOptions>> = {
  [SecurityLevel.MAXIMUM]: {
    expiresIn: 24 * 60 * 60 * 1000, // 24 hours
    sensitivity: SensitivityLevel.CRITICAL,
    cachePolicy: CachePolicy.NEVER_CACHE,
    useHardwareSecurity: true
  },
  [SecurityLevel.ENHANCED]: {
    expiresIn: 7 * 24 * 60 * 60 * 1000, // 7 days
    sensitivity: SensitivityLevel.HIGH,
    cachePolicy: CachePolicy.CACHE_UNTIL_EXPIRED,
    useHardwareSecurity: true
  },
  [SecurityLevel.ESSENTIAL]: {
    expiresIn: 30 * 24 * 60 * 60 * 1000, // 30 days
    sensitivity: SensitivityLevel.MEDIUM,
    cachePolicy: CachePolicy.CACHE_WITH_REFRESH,
    useHardwareSecurity: false
  }
};

/**
 * Secure Storage Adapter
 * Provides persistence with encryption, secure deletion, and cache management
 */
export class SecureStorageAdapter {
  private memoryCache: Map<string, StorageItem<any>> = new Map();
  private storage: SecureStorage;
  private securityLevel: SecurityLevel;
  private hardwareSecurityAvailable: boolean = false;
  
  // Cache cleanup interval (check for expired items every 5 minutes)
  private readonly CACHE_CLEANUP_INTERVAL = 5 * 60 * 1000;
  
  // Maximum size of memory cache (items)
  private readonly MAX_CACHE_SIZE = 1000;
  
  constructor(storage: SecureStorage, securityLevel: SecurityLevel = SecurityLevel.ENHANCED) {
    this.storage = storage;
    this.securityLevel = securityLevel;
    
    // Set up cache cleanup interval
    setInterval(() => this.cleanupCache(), this.CACHE_CLEANUP_INTERVAL);
    
    // Check for hardware security
    this.checkHardwareSecurity();
  }

  /**
   * Check if hardware security is available
   */
  private async checkHardwareSecurity(): Promise<void> {
    try {
      // This would use platform-specific checks in a real implementation
      this.hardwareSecurityAvailable = 'crypto' in window && 
        typeof window.crypto.subtle?.exportKey === 'function';
    } catch (error) {
      console.error('Error checking for hardware security:', error);
      this.hardwareSecurityAvailable = false;
    }
  }
  
  /**
   * Get a value from storage
   * @param key The key to retrieve
   * @param options Storage options
   * @returns The value, or null if not found
   */
  async get<T>(key: string, options?: Partial<StorageOptions>): Promise<T | null> {
    try {
      // Check cache first based on policy
      const cachedItem = this.memoryCache.get(key);
      const cachePolicy = options?.cachePolicy || 
        DEFAULT_OPTIONS[this.securityLevel].cachePolicy || 
        CachePolicy.CACHE_UNTIL_EXPIRED;
        
      if (cachedItem && this.isCacheValid(cachedItem, cachePolicy)) {
        // Update access metadata
        cachedItem.metadata.accessCount++;
        cachedItem.metadata.lastAccessed = Date.now();
        this.memoryCache.set(key, cachedItem);
        
        return cachedItem.value;
      }
      
      // Not in cache or invalid cache, get from storage
      const value = await this.storage.getItem<StorageItem<T>>(key);
      
      if (!value) return null;
      
      // Check if item has expired
      if (value.metadata.expiresAt && value.metadata.expiresAt < Date.now()) {
        // Item expired, remove it
        await this.remove(key);
        return null;
      }
      
      // Update access metadata
      value.metadata.accessCount++;
      value.metadata.lastAccessed = Date.now();
      
      // Update storage with new metadata
      await this.storage.setItem(key, value);
      
      // Cache if appropriate
      if (cachePolicy !== CachePolicy.NEVER_CACHE) {
        this.addToCache(key, value);
      }
      
      return value.value;
    } catch (error) {
      console.error(`Error retrieving key ${key}:`, error);
      return null;
    }
  }
  
  /**
   * Set a value in storage
   * @param key The key to set
   * @param value The value to store
   * @param options Storage options
   * @returns Promise resolving to true if successful
   */
  async set<T>(key: string, value: T, options?: Partial<StorageOptions>): Promise<boolean> {
    try {
      const now = Date.now();
      
      // Merge options with defaults based on security level
      const mergedOptions = {
        ...DEFAULT_OPTIONS[this.securityLevel],
        ...options
      };
      
      // Calculate expiration
      const expiresAt = mergedOptions.expiresIn 
        ? now + mergedOptions.expiresIn 
        : undefined;
      
      // Determine encryption type
      const encryptionType = this.determineEncryptionType(mergedOptions);
      
      // Create storage item
      const item: StorageItem<T> = {
        value,
        metadata: {
          createdAt: now,
          expiresAt,
          accessCount: 0,
          lastAccessed: now,
          sensitivity: mergedOptions.sensitivity || SensitivityLevel.MEDIUM,
          tags: mergedOptions.tags || []
        },
        encryptionType
      };
      
      // Store in underlying storage
      await this.storage.setItem(key, item);
      
      // Cache if appropriate
      const cachePolicy = mergedOptions.cachePolicy || 
        DEFAULT_OPTIONS[this.securityLevel].cachePolicy || 
        CachePolicy.CACHE_UNTIL_EXPIRED;
        
      if (cachePolicy !== CachePolicy.NEVER_CACHE) {
        this.addToCache(key, item);
      }
      
      return true;
    } catch (error) {
      console.error(`Error storing key ${key}:`, error);
      return false;
    }
  }
  
  /**
   * Remove a value from storage
   * @param key The key to remove
   * @returns Promise resolving to true if successful
   */
  async remove(key: string): Promise<boolean> {
    try {
      // Remove from cache
      this.memoryCache.delete(key);
      
      // Securely delete from storage
      await this.securelyDelete(key);
      
      return true;
    } catch (error) {
      console.error(`Error removing key ${key}:`, error);
      return false;
    }
  }
  
  /**
   * Store a binary key with lifetime
   * @param key The key to store
   * @param lifetime Optional lifetime in milliseconds
   * @returns Promise resolving to storage ID
   */
  async storeKey(key: Uint8Array, lifetime?: number): Promise<string> {
    const keyId = `key_${crypto.randomUUID()}`;
    
    await this.set(keyId, Array.from(key), {
      expiresIn: lifetime,
      sensitivity: SensitivityLevel.CRITICAL,
      cachePolicy: CachePolicy.NEVER_CACHE,
      useHardwareSecurity: true,
      tags: ['key']
    });
    
    return keyId;
  }
  
  /**
   * Retrieve a binary key
   * @param keyId Key ID from storeKey
   * @returns Promise resolving to key or null if not found
   */
  async retrieveKey(keyId: string): Promise<Uint8Array | null> {
    const keyData = await this.get<number[]>(keyId);
    
    if (!keyData) return null;
    
    return new Uint8Array(keyData);
  }
  
  /**
   * Delete a binary key
   * @param keyId Key ID from storeKey
   * @returns Promise resolving to true if successful
   */
  async deleteKey(keyId: string): Promise<boolean> {
    return this.remove(keyId);
  }
  
  /**
   * Clear all items
   * @returns Promise resolving to true if successful
   */
  async clear(): Promise<boolean> {
    try {
      // Clear cache
      this.memoryCache.clear();
      
      // Clear storage
      await this.storage.clear();
      
      return true;
    } catch (error) {
      console.error('Error clearing storage:', error);
      return false;
    }
  }
  
  /**
   * Get items by tag
   * @param tag The tag to search for
   * @returns Promise resolving to array of keys
   */
  async getItemsByTag(tag: string): Promise<string[]> {
    // This would need a storage implementation that supports querying
    // For now, we'll implement a basic version that works with our current interface
    
    // In a real implementation, this would use a more efficient query mechanism
    const results: string[] = [];
    
    // Scan cache first
    for (const [key, item] of this.memoryCache.entries()) {
      if (item.metadata.tags.includes(tag)) {
        results.push(key);
      }
    }
    
    return results;
  }
  
  /**
   * Set security level for the adapter
   * @param level The security level to set
   */
  setSecurityLevel(level: SecurityLevel): void {
    this.securityLevel = level;
    
    // Clear cache if moving to a higher security level
    if (level === SecurityLevel.MAXIMUM) {
      this.memoryCache.clear();
    }
  }
  
  /**
   * Get the current security level
   * @returns Current security level
   */
  getSecurityLevel(): SecurityLevel {
    return this.securityLevel;
  }
  
  /**
   * Cleanup expired items from cache
   */
  private cleanupCache(): void {
    const now = Date.now();
    
    // Check each cached item
    for (const [key, item] of this.memoryCache.entries()) {
      if (item.metadata.expiresAt && item.metadata.expiresAt < now) {
        this.memoryCache.delete(key);
      }
    }
    
    // If cache is still too large, remove least recently accessed items
    if (this.memoryCache.size > this.MAX_CACHE_SIZE) {
      const sortedEntries = Array.from(this.memoryCache.entries())
        .sort((a, b) => a[1].metadata.lastAccessed - b[1].metadata.lastAccessed);
      
      // Remove oldest items until we're under max size
      const toRemove = sortedEntries.slice(0, this.memoryCache.size - this.MAX_CACHE_SIZE);
      for (const [key] of toRemove) {
        this.memoryCache.delete(key);
      }
    }
  }
  
  /**
   * Add an item to the memory cache
   * @param key The key to cache
   * @param item The item to cache
   */
  private addToCache<T>(key: string, item: StorageItem<T>): void {
    // Check if we need to make room
    if (this.memoryCache.size >= this.MAX_CACHE_SIZE) {
      // Remove the oldest accessed item
      let oldestKey: string | null = null;
      let oldestAccess = Date.now();
      
      for (const [k, i] of this.memoryCache.entries()) {
        if (i.metadata.lastAccessed < oldestAccess) {
          oldestAccess = i.metadata.lastAccessed;
          oldestKey = k;
        }
      }
      
      if (oldestKey) {
        this.memoryCache.delete(oldestKey);
      }
    }
    
    // Add to cache
    this.memoryCache.set(key, item);
  }
  
  /**
   * Check if a cached item is valid based on cache policy
   * @param item The cached item
   * @param policy The cache policy
   * @returns True if the cached item is valid
   */
  private isCacheValid<T>(item: StorageItem<T>, policy: CachePolicy): boolean {
    const now = Date.now();
    
    switch (policy) {
      case CachePolicy.NEVER_CACHE:
        return false;
      
      case CachePolicy.CACHE_UNTIL_EXPIRED:
        return !item.metadata.expiresAt || item.metadata.expiresAt > now;
      
      case CachePolicy.CACHE_WITH_REFRESH:
        // Valid for 5 minutes, then needs refresh
        return item.metadata.lastAccessed + (5 * 60 * 1000) > now;
      
      case CachePolicy.CACHE_ALWAYS:
        return true;
      
      default:
        return true;
    }
  }
  
  /**
   * Determine the encryption type based on storage options
   * @param options Storage options
   * @returns The encryption type to use
   */
  private determineEncryptionType(options: StorageOptions): EncryptionType {
    if (options.useHardwareSecurity && this.hardwareSecurityAvailable) {
      return EncryptionType.HARDWARE_BACKED;
    }
    
    // Choose encryption based on sensitivity
    switch (options.sensitivity) {
      case SensitivityLevel.CRITICAL:
      case SensitivityLevel.HIGH:
        return EncryptionType.XCHACHA20;
      
      case SensitivityLevel.MEDIUM:
        return EncryptionType.AES_GCM;
      
      case SensitivityLevel.LOW:
      default:
        return EncryptionType.AES_GCM;
    }
  }
  
  /**
   * Securely delete data by overwriting
   * @param key The key to delete
   */
  private async securelyDelete(key: string): Promise<void> {
    try {
      // Get the item to determine its size
      const item = await this.storage.getItem<StorageItem<any>>(key);
      
      if (!item) {
        // Item doesn't exist, just remove it
        await this.storage.removeItem(key);
        return;
      }
      
      // For sensitive data, overwrite before deletion
      const sensitivity = item.metadata?.sensitivity;
      
      if (sensitivity === SensitivityLevel.CRITICAL || 
          sensitivity === SensitivityLevel.HIGH) {
        // Overwrite multiple times with random data
        // This is a simplified implementation
        // Real implementation would be more thorough
        const randomData = { value: crypto.getRandomValues(new Uint8Array(100)), metadata: item.metadata };
        
        // Overwrite 3 times for high/critical data
        for (let i = 0; i < 3; i++) {
          await this.storage.setItem(key, randomData);
        }
      }
      
      // Finally remove the item
      await this.storage.removeItem(key);
    } catch (error) {
      console.error(`Error securely deleting ${key}:`, error);
      // Attempt a normal deletion as fallback
      await this.storage.removeItem(key);
    }
  }
} 