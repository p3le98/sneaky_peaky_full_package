/**
 * Key Cache Manager
 * 
 * A performance optimization that caches frequently used cryptographic keys and operations
 * to reduce computational overhead of quantum-resistant cryptography.
 */

export interface KeyCacheEntry<T> {
  value: T;
  expires: number | null; // timestamp when entry expires or null if never expires
  lastAccessed: number;
  accessCount: number;
}

export interface KeyCacheOptions {
  maxSize?: number;
  ttl?: number; // time to live in milliseconds, default is 5 minutes
  cleanupInterval?: number; // milliseconds
}

/**
 * LRU cache for cryptographic keys and derivation results
 * Improves performance by caching expensive cryptographic operations.
 */
export class KeyCacheManager<T = any> {
  private cache: Map<string, KeyCacheEntry<T>>;
  private maxSize: number;
  private ttl: number;
  private cleanupTimer: any;
  private hitCount: number = 0;
  private missCount: number = 0;
  private evictionCount: number = 0;

  /**
   * Create a new key cache manager
   * @param options Cache configuration
   */
  constructor(options: KeyCacheOptions = {}) {
    this.cache = new Map();
    this.maxSize = options.maxSize || 100;
    this.ttl = options.ttl || 5 * 60 * 1000; // 5 minutes by default
    
    // Set up periodic cleanup
    const cleanupInterval = options.cleanupInterval || 60 * 1000; // 1 minute by default
    this.cleanupTimer = setInterval(() => this.cleanup(), cleanupInterval);
  }

  /**
   * Get an item from the cache
   * @param key Cache key
   * @returns The cached value or undefined if not found
   */
  get(key: string): T | undefined {
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.missCount++;
      return undefined;
    }
    
    // Check if entry has expired
    if (entry.expires !== null && entry.expires < Date.now()) {
      this.cache.delete(key);
      this.missCount++;
      return undefined;
    }
    
    // Update access metadata
    entry.lastAccessed = Date.now();
    entry.accessCount++;
    this.hitCount++;
    
    return entry.value;
  }

  /**
   * Store an item in the cache
   * @param key Cache key
   * @param value Value to store
   * @param customTtl Optional custom TTL for this entry
   */
  set(key: string, value: T, customTtl?: number): void {
    // If cache is at capacity, evict least recently used item
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      this.evictLRU();
    }
    
    const expires = customTtl !== undefined 
      ? (customTtl === 0 ? null : Date.now() + customTtl)
      : (this.ttl === 0 ? null : Date.now() + this.ttl);
    
    this.cache.set(key, {
      value,
      expires,
      lastAccessed: Date.now(),
      accessCount: 0
    });
  }

  /**
   * Retrieve and store computed value if not in cache
   * @param key Cache key
   * @param factory Function that computes the value if not cached
   * @param customTtl Optional custom TTL for this entry
   * @returns The cached or computed value
   */
  async getOrCompute(key: string, factory: () => Promise<T>, customTtl?: number): Promise<T> {
    const cachedValue = this.get(key);
    
    if (cachedValue !== undefined) {
      return cachedValue;
    }
    
    // Compute value
    const value = await factory();
    
    // Cache result
    this.set(key, value, customTtl);
    
    return value;
  }

  /**
   * Remove an item from the cache
   * @param key Cache key
   * @returns true if the item was in the cache
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * Remove all items from the cache
   */
  clear(): void {
    this.cache.clear();
    this.hitCount = 0;
    this.missCount = 0;
    this.evictionCount = 0;
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    maxSize: number;
    hitCount: number;
    missCount: number;
    evictionCount: number;
    hitRatio: number;
  } {
    const totalAccesses = this.hitCount + this.missCount;
    const hitRatio = totalAccesses === 0 ? 0 : this.hitCount / totalAccesses;
    
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      hitCount: this.hitCount,
      missCount: this.missCount,
      evictionCount: this.evictionCount,
      hitRatio
    };
  }

  /**
   * Get all keys in the cache
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * Check if a key exists in the cache
   */
  has(key: string): boolean {
    if (!this.cache.has(key)) {
      return false;
    }
    
    const entry = this.cache.get(key)!;
    
    // Check if entry has expired
    if (entry.expires !== null && entry.expires < Date.now()) {
      this.cache.delete(key);
      return false;
    }
    
    return true;
  }

  /**
   * Cleanup expired items
   */
  private cleanup(): void {
    const now = Date.now();
    let expired = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expires !== null && entry.expires < now) {
        this.cache.delete(key);
        expired++;
        this.evictionCount++;
      }
    }
    
    if (expired > 0) {
      console.log(`Key cache cleanup: removed ${expired} expired entries`);
    }
  }

  /**
   * Evict the least recently used item
   */
  private evictLRU(): void {
    if (this.cache.size === 0) return;
    
    let oldest: { key: string; lastAccessed: number } | null = null;
    
    for (const [key, entry] of this.cache.entries()) {
      if (oldest === null || entry.lastAccessed < oldest.lastAccessed) {
        oldest = { key, lastAccessed: entry.lastAccessed };
      }
    }
    
    if (oldest !== null) {
      this.cache.delete(oldest.key);
      this.evictionCount++;
    }
  }

  /**
   * Stop the cleanup timer
   */
  dispose(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }
} 