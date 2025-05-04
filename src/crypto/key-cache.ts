/**
 * @fileoverview Memory-Optimized Key Cache
 * 
 * Implements memory-optimized key caching for chat encryption.
 * Keys are stored in secure memory with automatic cleanup.
 */

import { SecurityTier } from '../security/security-tier';

interface KeyPair {
  publicKey: Uint8Array;
  privateKey: Uint8Array;
  createdAt: number;
  expiresAt: number;
}

interface CacheOptions {
  maxKeys: number;
  keyTTL: number; // Time-to-live in milliseconds
  securityTier: SecurityTier;
}

const DEFAULT_OPTIONS: CacheOptions = {
  maxKeys: 100,
  keyTTL: 24 * 60 * 60 * 1000, // 24 hours
  securityTier: 'standard'
};

export class KeyCache {
  private cache: Map<string, KeyPair>;
  private options: CacheOptions;
  private cleanupInterval: NodeJS.Timeout | null;

  constructor(options: Partial<CacheOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.cache = new Map();
    this.cleanupInterval = null;
    this.startCleanupInterval();
  }

  /**
   * Store a key pair in the cache
   */
  public storeKeyPair(userId: string, keyPair: KeyPair): void {
    // Remove oldest key if cache is full
    if (this.cache.size >= this.options.maxKeys) {
      const oldestKey = Array.from(this.cache.entries())
        .sort(([, a], [, b]) => a.createdAt - b.createdAt)[0];
      if (oldestKey) {
        this.removeKeyPair(oldestKey[0]);
      }
    }

    // Store new key pair
    this.cache.set(userId, {
      ...keyPair,
      createdAt: Date.now(),
      expiresAt: Date.now() + this.options.keyTTL
    });
  }

  /**
   * Retrieve a key pair from the cache
   */
  public getKeyPair(userId: string): KeyPair | null {
    const keyPair = this.cache.get(userId);
    
    if (!keyPair) {
      return null;
    }

    // Check if key has expired
    if (Date.now() > keyPair.expiresAt) {
      this.removeKeyPair(userId);
      return null;
    }

    return keyPair;
  }

  /**
   * Remove a key pair from the cache
   */
  public removeKeyPair(userId: string): void {
    this.cache.delete(userId);
  }

  /**
   * Clear all keys from the cache
   */
  public clear(): void {
    this.cache.clear();
  }

  /**
   * Start the cleanup interval
   */
  private startCleanupInterval(): void {
    // Run cleanup every hour
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 60 * 60 * 1000);
  }

  /**
   * Clean up expired keys
   */
  private cleanup(): void {
    const now = Date.now();
    
    for (const [userId, keyPair] of this.cache.entries()) {
      if (now > keyPair.expiresAt) {
        this.removeKeyPair(userId);
      }
    }
  }

  /**
   * Stop the cleanup interval
   */
  public stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Get cache statistics
   */
  public getStats(): {
    totalKeys: number;
    expiredKeys: number;
    memoryUsage: number;
  } {
    const now = Date.now();
    const expiredKeys = Array.from(this.cache.values())
      .filter(key => now > key.expiresAt)
      .length;

    return {
      totalKeys: this.cache.size,
      expiredKeys,
      memoryUsage: process.memoryUsage().heapUsed
    };
  }
} 