import { EventEmitter } from 'events';
import { PersistenceManager } from '../storage/persistence-manager';
import { MessagePriority } from './secure-message-handler';

/**
 * Stored message interface
 */
export interface StoredMessage {
  id: string;
  content: Uint8Array;
  metadata: {
    securityLevel: string;
    priority: MessagePriority;
    timestamp: number;
    [key: string]: any;
  };
  timestamp: number;
}

/**
 * Offline Queue Handler
 * Manages queuing and processing of messages when recipients are offline
 */
export class OfflineQueueHandler extends EventEmitter {
  private offlineMessageQueue: Map<string, StoredMessage[]> = new Map();
  private persistenceManager?: PersistenceManager;

  constructor(persistenceManager?: PersistenceManager) {
    super();
    this.persistenceManager = persistenceManager;
  }

  /**
   * Initialize the offline queue handler
   */
  async initialize(): Promise<void> {
    // Load any persisted messages
    if (this.persistenceManager) {
      // Implementation to load persisted messages
    }
  }

  /**
   * Add a message to the offline queue
   */
  async queueMessage(
    recipientId: string,
    message: StoredMessage,
    priority: MessagePriority = MessagePriority.NORMAL
  ): Promise<void> {
    const queue = this.offlineMessageQueue.get(recipientId) || [];
    queue.push(message);
    this.offlineMessageQueue.set(recipientId, queue);

    // Persist the queue if persistence manager is available
    if (this.persistenceManager) {
      await this.persistenceManager.storeOfflineMessages(recipientId, queue);
    }

    this.emit('messageQueued', { recipientId, messageId: message.id });
  }

  /**
   * Get queued messages for a recipient
   */
  async getQueuedMessages(recipientId: string): Promise<StoredMessage[]> {
    // Try to get from memory first
    let messages = this.offlineMessageQueue.get(recipientId) || [];

    // If no messages in memory and we have persistence, try to load from storage
    if (messages.length === 0 && this.persistenceManager) {
      messages = await this.persistenceManager.getOfflineMessages(recipientId);
      this.offlineMessageQueue.set(recipientId, messages);
    }

    return messages;
  }

  /**
   * Remove a message from the queue
   */
  async removeQueuedMessage(recipientId: string, messageId: string): Promise<void> {
    const queue = this.offlineMessageQueue.get(recipientId) || [];
    const updatedQueue = queue.filter(msg => msg.id !== messageId);
    this.offlineMessageQueue.set(recipientId, updatedQueue);

    // Update persistence if available
    if (this.persistenceManager) {
      await this.persistenceManager.storeOfflineMessages(recipientId, updatedQueue);
    }

    this.emit('messageRemoved', { recipientId, messageId });
  }

  /**
   * Clear all queued messages for a recipient
   */
  async clearQueue(recipientId: string): Promise<void> {
    this.offlineMessageQueue.delete(recipientId);

    // Clear from persistence if available
    if (this.persistenceManager) {
      await this.persistenceManager.clearOfflineMessages(recipientId);
    }

    this.emit('queueCleared', { recipientId });
  }

  /**
   * Get the number of queued messages for a recipient
   */
  getQueueSize(recipientId: string): number {
    return this.offlineMessageQueue.get(recipientId)?.length || 0;
  }

  /**
   * Check if there are any queued messages for a recipient
   */
  hasQueuedMessages(recipientId: string): boolean {
    return this.getQueueSize(recipientId) > 0;
  }

  /**
   * Sync outgoing offline messages
   */
  async syncOutgoingOfflineMessages(): Promise<void> {
    // Implementation to sync outgoing offline messages
  }
} 