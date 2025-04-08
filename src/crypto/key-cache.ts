/**
 * @fileoverview Memory-Optimized PGP Key Cache
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-28: Protection of Information at Rest
 */

interface CachedKey {
  key: CryptoKey;
  lastUsed: number;
  size: number;
}

/**
 * @class KeyCache
 * @description Implements memory-optimized PGP key caching
 */
export class KeyCache {
  private cache: Map<string, CachedKey>;
  private maxSize: number;
  private currentSize: number;
  private ttl: number;

  constructor(maxSize: number = 1024 * 1024, ttl: number = 3600000) { // 1MB, 1 hour
    this.cache = new Map();
    this.maxSize = maxSize;
    this.currentSize = 0;
    this.ttl = ttl;
  }

  /**
   * Store key in cache
   */
  async store(keyId: string, key: CryptoKey): Promise<void> {
    // Calculate key size
    const keySize = await this.calculateKeySize(key);
    
    // Check if we need to evict keys
    while (this.currentSize + keySize > this.maxSize) {
      this.evictOldest();
    }

    // Store key
    this.cache.set(keyId, {
      key,
      lastUsed: Date.now(),
      size: keySize
    });
    
    this.currentSize += keySize;
  }

  /**
   * Get key from cache
   */
  get(keyId: string): CryptoKey | null {
    const cached = this.cache.get(keyId);
    if (!cached) return null;

    // Check TTL
    if (Date.now() - cached.lastUsed > this.ttl) {
      this.remove(keyId);
      return null;
    }

    // Update last used
    cached.lastUsed = Date.now();
    return cached.key;
  }

  /**
   * Remove key from cache
   */
  remove(keyId: string): void {
    const cached = this.cache.get(keyId);
    if (cached) {
      this.currentSize -= cached.size;
      this.cache.delete(keyId);
    }
  }

  /**
   * Calculate key size
   */
  private async calculateKeySize(key: CryptoKey): Promise<number> {
    const exported = await crypto.subtle.exportKey('raw', key);
    return exported.byteLength;
  }

  /**
   * Evict oldest key from cache
   */
  private evictOldest(): void {
    let oldestKey: string | null = null;
    let oldestTime = Date.now();

    for (const [keyId, cached] of this.cache.entries()) {
      if (cached.lastUsed < oldestTime) {
        oldestTime = cached.lastUsed;
        oldestKey = keyId;
      }
    }

    if (oldestKey) {
      this.remove(oldestKey);
    }
  }

  /**
   * Clear cache
   */
  clear(): void {
    this.cache.clear();
    this.currentSize = 0;
  }
} 