import { Message, MessageDeliveryStatus } from './message-types';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { SecureStorage } from '../crypto/secure-storage';

/**
 * Storage strategy for different message types
 */
interface StorageStrategy {
  // How long to persist messages in storage (in ms)
  persistenceDuration: number;
  // Whether to allow local backup
  allowLocalBackup: boolean;
  // Whether to compress messages
  compressMessages: boolean;
  // Whether to allow message recovery
  allowRecovery: boolean;
}

/**
 * Storage strategies by security level
 */
const STORAGE_STRATEGIES: Record<SecurityLevel, StorageStrategy> = {
  [SecurityLevel.MAXIMUM]: {
    persistenceDuration: 24 * 60 * 60 * 1000, // 24 hours
    allowLocalBackup: false,
    compressMessages: true,
    allowRecovery: false
  },
  [SecurityLevel.HIGH]: {
    persistenceDuration: 7 * 24 * 60 * 60 * 1000, // 7 days
    allowLocalBackup: true,
    compressMessages: true,
    allowRecovery: true
  },
  [SecurityLevel.STANDARD]: {
    persistenceDuration: 30 * 24 * 60 * 60 * 1000, // 30 days
    allowLocalBackup: true,
    compressMessages: true,
    allowRecovery: true
  },
  [SecurityLevel.BASIC]: {
    persistenceDuration: 90 * 24 * 60 * 60 * 1000, // 90 days
    allowLocalBackup: true,
    compressMessages: false,
    allowRecovery: true
  }
};

/**
 * Message with storage metadata
 */
interface StoredMessage {
  message: Message;
  storedAt: number;
  expiresAt: number;
  storageVersion: number;
  compressionType?: string;
}

/**
 * Message recovery options
 */
interface RecoveryOptions {
  maxMessageAge?: number;
  includeExpired?: boolean;
  securityLevels?: SecurityLevel[];
}

/**
 * Ensures message persistence with security-based storage policies
 */
export class DurabilityLayer {
  private readonly storageVersion = 1;
  
  constructor(private secureStorage: SecureStorage) {}
  
  /**
   * Persists a message according to its security level
   * @param message The message to persist
   * @returns Promise resolving to true if successful
   */
  async persistMessage(message: Message): Promise<boolean> {
    try {
      const strategy = STORAGE_STRATEGIES[message.securityLevel];
      
      // Check if storage is allowed for this security level
      if (strategy.persistenceDuration <= 0) {
        return false;
      }
      
      // Calculate expiration time
      const now = Date.now();
      const expiresAt = now + strategy.persistenceDuration;
      
      // Prepare message for storage
      let messageToStore: StoredMessage = {
        message,
        storedAt: now,
        expiresAt,
        storageVersion: this.storageVersion
      };
      
      // Compress message if configured
      if (strategy.compressMessages) {
        messageToStore = await this.compressMessage(messageToStore);
      }
      
      // Store message
      const storageKey = this.getStorageKey(message.id);
      await this.secureStorage.setItem(storageKey, JSON.stringify(messageToStore));
      
      // Create index entry
      await this.updateMessageIndex(message.id, message.securityLevel, expiresAt);
      
      return true;
    } catch (error) {
      console.error('Failed to persist message:', error);
      return false;
    }
  }
  
  /**
   * Retrieves a message by ID
   * @param messageId The ID of the message to retrieve
   * @returns The retrieved message or null if not found
   */
  async retrieveMessage(messageId: string): Promise<Message | null> {
    try {
      const storageKey = this.getStorageKey(messageId);
      const storedData = await this.secureStorage.getItem(storageKey);
      
      if (!storedData) {
        return null;
      }
      
      // Parse the stored message
      const storedMessage: StoredMessage = JSON.parse(storedData);
      
      // Check if message has expired
      if (storedMessage.expiresAt < Date.now()) {
        // Delete expired message
        await this.deleteMessage(messageId);
        return null;
      }
      
      // Decompress if needed
      if (storedMessage.compressionType) {
        return (await this.decompressMessage(storedMessage)).message;
      }
      
      return storedMessage.message;
    } catch (error) {
      console.error('Failed to retrieve message:', error);
      return null;
    }
  }
  
  /**
   * Deletes a message by ID
   * @param messageId The ID of the message to delete
   * @returns Promise resolving to true if successful
   */
  async deleteMessage(messageId: string): Promise<boolean> {
    try {
      const storageKey = this.getStorageKey(messageId);
      await this.secureStorage.removeItem(storageKey);
      
      // Remove from index
      await this.removeFromMessageIndex(messageId);
      
      return true;
    } catch (error) {
      console.error('Failed to delete message:', error);
      return false;
    }
  }
  
  /**
   * Cleans up expired messages
   * @returns Number of messages cleaned up
   */
  async cleanupExpiredMessages(): Promise<number> {
    try {
      const now = Date.now();
      const messageIndex = await this.getMessageIndex();
      let cleanedCount = 0;
      
      for (const [messageId, metadata] of Object.entries(messageIndex)) {
        if (metadata.expiresAt < now) {
          await this.deleteMessage(messageId);
          cleanedCount++;
        }
      }
      
      return cleanedCount;
    } catch (error) {
      console.error('Failed to clean up expired messages:', error);
      return 0;
    }
  }
  
  /**
   * Recovers messages based on recovery options
   * @param options Recovery options
   * @returns Array of recovered messages
   */
  async recoverMessages(options: RecoveryOptions = {}): Promise<Message[]> {
    try {
      const messageIndex = await this.getMessageIndex();
      const now = Date.now();
      const maxAge = options.maxMessageAge || 30 * 24 * 60 * 60 * 1000; // Default 30 days
      const result: Message[] = [];
      
      // Filter securityLevels if specified
      const allowedSecurityLevels = options.securityLevels || [
        SecurityLevel.STANDARD,
        SecurityLevel.BASIC
      ];
      
      for (const [messageId, metadata] of Object.entries(messageIndex)) {
        // Skip if not allowed security level
        if (!allowedSecurityLevels.includes(metadata.securityLevel)) {
          continue;
        }
        
        // Skip expired messages unless explicitly included
        if (metadata.expiresAt < now && !options.includeExpired) {
          continue;
        }
        
        // Skip if message is too old
        if (now - metadata.storedAt > maxAge) {
          continue;
        }
        
        // Skip messages that don't allow recovery
        const strategy = STORAGE_STRATEGIES[metadata.securityLevel];
        if (!strategy.allowRecovery) {
          continue;
        }
        
        // Try to retrieve the message
        const message = await this.retrieveMessage(messageId);
        if (message) {
          result.push(message);
        }
      }
      
      return result;
    } catch (error) {
      console.error('Failed to recover messages:', error);
      return [];
    }
  }
  
  /**
   * Compresses a message for storage
   * @param message The message to compress
   * @returns Compressed message
   */
  private async compressMessage(storedMessage: StoredMessage): Promise<StoredMessage> {
    // In a real implementation, this would use an actual compression algorithm
    // For simplicity, we're just marking it as compressed
    return {
      ...storedMessage,
      compressionType: 'deflate'
    };
  }
  
  /**
   * Decompresses a stored message
   * @param compressedMessage The compressed message
   * @returns Decompressed message
   */
  private async decompressMessage(compressedMessage: StoredMessage): Promise<StoredMessage> {
    // In a real implementation, this would use the appropriate decompression algorithm
    // For simplicity, we're just returning the message
    return {
      ...compressedMessage,
      compressionType: undefined
    };
  }
  
  /**
   * Gets the storage key for a message
   * @param messageId The message ID
   * @returns Storage key
   */
  private getStorageKey(messageId: string): string {
    return `message:${messageId}`;
  }
  
  /**
   * Gets the message index from storage
   * @returns Message index
   */
  private async getMessageIndex(): Promise<Record<string, {
    securityLevel: SecurityLevel;
    expiresAt: number;
    storedAt: number;
  }>> {
    try {
      const indexData = await this.secureStorage.getItem('messageIndex');
      if (!indexData) {
        return {};
      }
      
      return JSON.parse(indexData);
    } catch (error) {
      console.error('Failed to get message index:', error);
      return {};
    }
  }
  
  /**
   * Updates the message index
   * @param messageId Message ID
   * @param securityLevel Message security level
   * @param expiresAt Message expiration time
   */
  private async updateMessageIndex(
    messageId: string,
    securityLevel: SecurityLevel,
    expiresAt: number
  ): Promise<void> {
    try {
      const index = await this.getMessageIndex();
      
      index[messageId] = {
        securityLevel,
        expiresAt,
        storedAt: Date.now()
      };
      
      await this.secureStorage.setItem('messageIndex', JSON.stringify(index));
    } catch (error) {
      console.error('Failed to update message index:', error);
    }
  }
  
  /**
   * Removes a message from the index
   * @param messageId Message ID
   */
  private async removeFromMessageIndex(messageId: string): Promise<void> {
    try {
      const index = await this.getMessageIndex();
      
      if (index[messageId]) {
        delete index[messageId];
        await this.secureStorage.setItem('messageIndex', JSON.stringify(index));
      }
    } catch (error) {
      console.error('Failed to remove message from index:', error);
    }
  }
} 