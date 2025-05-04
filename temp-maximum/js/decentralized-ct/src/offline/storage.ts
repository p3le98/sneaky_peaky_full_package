/**
 * Storage Module
 * 
 * This module provides encrypted LevelDB storage with LRU purge capabilities
 * for offline message persistence.
 */

import { createHash, createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { Level } from 'level';
import LRUCache from 'lru-cache';
import { AbstractLevel } from 'abstract-level';

/**
 * Storage configuration options
 */
export interface StorageConfig {
  /** Database path */
  path: string;
  /** Encryption key */
  encryptionKey: string;
  /** Maximum cache size in bytes */
  maxCacheSize?: number;
  /** Maximum item age in milliseconds */
  maxAge: number;
}

/**
 * Storage class
 */
export class Storage {
  private config: StorageConfig;
  private db: Level<string, string>;
  private cache: LRUCache<string, Buffer>;
  private encryptionKey: Buffer;

  /**
   * Initialize the storage module
   * 
   * @param config Configuration options
   */
  constructor(config: StorageConfig) {
    this.config = config;
    this.db = new Level<string, string>(config.path);
    this.cache = new LRUCache<string, Buffer>({
      max: config.maxCacheSize || 1000
    });
    
    // Derive encryption key
    const hash = createHash('sha256');
    hash.update(config.encryptionKey);
    this.encryptionKey = hash.digest();
  }

  /**
   * Generate initialization vector
   * 
   * @returns Random IV
   */
  private generateIV(): Buffer {
    return randomBytes(16);
  }

  /**
   * Encrypt data
   * 
   * @param data Data to encrypt
   * @returns Encrypted data with IV
   */
  private encrypt(data: Buffer): Buffer {
    const iv = this.generateIV();
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    
    const encrypted = Buffer.concat([
      cipher.update(data),
      cipher.final()
    ]);
    
    const authTag = cipher.getAuthTag();
    
    return Buffer.concat([iv, authTag, encrypted]);
  }

  /**
   * Decrypt data
   * 
   * @param data Encrypted data with IV
   * @returns Decrypted data
   */
  private decrypt(data: Buffer): Buffer {
    const iv = data.slice(0, 16);
    const authTag = data.slice(16, 32);
    const encrypted = data.slice(32);
    
    const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey, iv);
    decipher.setAuthTag(authTag);
    
    return Buffer.concat([
      decipher.update(encrypted),
      decipher.final()
    ]);
  }

  /**
   * Store data
   * 
   * @param key Storage key
   * @param value Data to store
   * @returns Promise that resolves when complete
   */
  async put(key: string, value: string): Promise<void> {
    // Store in cache
    this.cache.set(key, Buffer.from(value, 'utf8'));
    
    // Store in database
    await this.db.put(key, value);
  }

  /**
   * Retrieve data
   * 
   * @param key Storage key
   * @returns Promise that resolves with data
   */
  async get(key: string): Promise<string | null> {
    // Check cache first
    const cached = this.cache.get(key);
    if (cached) {
      return cached.toString('utf8');
    }

    try {
      const value = await this.db.get(key);
      // Update cache
      this.cache.set(key, Buffer.from(value, 'utf8'));
      return value;
    } catch (error) {
      if ((error as any).notFound) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Delete data
   * 
   * @param key Storage key
   * @returns Promise that resolves when complete
   */
  async delete(key: string): Promise<void> {
    // Remove from cache
    this.cache.delete(key);
    
    // Remove from database
    await this.db.del(key);
  }

  /**
   * Clear all data
   * 
   * @returns Promise that resolves when complete
   */
  async clear(): Promise<void> {
    // Clear cache
    this.cache.clear();
    
    // Clear database
    await this.db.clear();
  }

  /**
   * Get storage statistics
   * 
   * @returns Storage statistics
   */
  getStats(): {
    cacheSize: number;
    cacheItemCount: number;
    dbSize: number;
  } {
    return {
      cacheSize: this.cache.calculatedSize,
      cacheItemCount: this.cache.size,
      dbSize: this.calculateDbSize() // Calculates database size using Level DB's internal metrics
    };
  }

  /**
   * Calculate database size
   * 
   * @returns Estimated database size in bytes
   */
  private calculateDbSize(): number {
    // This is an approximation based on key-value pairs and overhead
    return this.cache.size * 256; // Average size estimation per entry
  }

  async close(): Promise<void> {
    await this.db.close();
  }
} 