import { BloomFilter } from '../crypto/bloom-filter';
import { SecureStorage } from '../crypto/secure-storage';
import { PersistenceManager } from '../crypto/persistence/persistence-manager';

interface CacheEntry {
  messageId: string;
  timestamp: number;
  ttl: number;
  hash: string;
}

export class MessageCache {
  private inMemoryCache: Map<string, CacheEntry>;
  private bloomFilter: BloomFilter;
  private persistenceManager: PersistenceManager;
  private secureStorage: SecureStorage;
  private readonly DEFAULT_TTL = 24 * 60 * 60 * 1000; // 24 hours
  private readonly CLEANUP_INTERVAL = 60 * 60 * 1000; // 1 hour
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(options: {
    persistenceManager: PersistenceManager;
    secureStorage: SecureStorage;
    bloomFilterSize?: number;
    bloomFilterHashCount?: number;
  }) {
    this.inMemoryCache = new Map();
    this.persistenceManager = options.persistenceManager;
    this.secureStorage = options.secureStorage;
    
    // Initialize bloom filter with default or custom size
    this.bloomFilter = new BloomFilter({
      size: options.bloomFilterSize || 1000000, // 1M bits
      hashCount: options.bloomFilterHashCount || 5
    });

    // Start cleanup timer
    this.startCleanupTimer();
  }

  /**
   * Add a message ID to the cache
   * @param messageId The message ID to cache
   * @param options Cache options
   * @returns Promise resolving to true if successful
   */
  async add(messageId: string, options: {
    ttl?: number;
    hash?: string;
  } = {}): Promise<boolean> {
    try {
      const timestamp = Date.now();
      const ttl = options.ttl || this.DEFAULT_TTL;
      const hash = options.hash || await this.generateHash(messageId);

      // Create cache entry
      const entry: CacheEntry = {
        messageId,
        timestamp,
        ttl,
        hash
      };

      // Add to in-memory cache
      this.inMemoryCache.set(messageId, entry);

      // Add to bloom filter
      this.bloomFilter.add(hash);

      // Store in persistent storage
      await this.persistenceManager.storeMessage(messageId, entry, {
        retentionPeriodMs: ttl,
        isEphemeral: false
      });

      return true;
    } catch (error) {
      console.error('Failed to add message to cache:', error);
      return false;
    }
  }

  /**
   * Check if a message ID exists in the cache
   * @param messageId The message ID to check
   * @returns Promise resolving to true if the message exists
   */
  async has(messageId: string): Promise<boolean> {
    try {
      // Check in-memory cache first
      if (this.inMemoryCache.has(messageId)) {
        const entry = this.inMemoryCache.get(messageId)!;
        if (this.isExpired(entry)) {
          this.inMemoryCache.delete(messageId);
          return false;
        }
        return true;
      }

      // Check bloom filter
      const hash = await this.generateHash(messageId);
      if (!this.bloomFilter.mightContain(hash)) {
        return false;
      }

      // Check persistent storage
      const entry = await this.persistenceManager.retrieveMessage(messageId) as CacheEntry | null;
      if (!entry) {
        return false;
      }

      // Check if expired
      if (this.isExpired(entry)) {
        await this.remove(messageId);
        return false;
      }

      // Add to in-memory cache
      this.inMemoryCache.set(messageId, entry);
      return true;
    } catch (error) {
      console.error('Failed to check message in cache:', error);
      return false;
    }
  }

  /**
   * Remove a message ID from the cache
   * @param messageId The message ID to remove
   * @returns Promise resolving to true if successful
   */
  async remove(messageId: string): Promise<boolean> {
    try {
      // Remove from in-memory cache
      this.inMemoryCache.delete(messageId);

      // Remove from persistent storage
      await this.persistenceManager.deleteMessage(messageId);

      return true;
    } catch (error) {
      console.error('Failed to remove message from cache:', error);
      return false;
    }
  }

  /**
   * Clean up expired entries
   */
  private async cleanup(): Promise<void> {
    try {
      const now = Date.now();

      // Clean up in-memory cache
      for (const [messageId, entry] of this.inMemoryCache.entries()) {
        if (this.isExpired(entry)) {
          this.inMemoryCache.delete(messageId);
        }
      }

      // Clean up persistent storage
      await this.persistenceManager.cleanupMessages();
    } catch (error) {
      console.error('Failed to cleanup message cache:', error);
    }
  }

  /**
   * Start the cleanup timer
   */
  private startCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.CLEANUP_INTERVAL);
  }

  /**
   * Stop the cleanup timer
   */
  public stopCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /**
   * Check if a cache entry is expired
   */
  private isExpired(entry: CacheEntry): boolean {
    return Date.now() > entry.timestamp + entry.ttl;
  }

  /**
   * Generate a hash for a message ID
   */
  public async generateHash(messageId: string): Promise<string> {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(messageId));
    return Array.from(new Uint8Array(hash))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }
} 