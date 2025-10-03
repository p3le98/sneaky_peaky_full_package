/**
 * @fileoverview Manages a queue of offline messages for store-and-forward.
 */

import { MessageMetadata } from '../secure-message-handler';

export interface StoredMessage {
  messageId: string;
  ciphertext: Uint8Array;
  recipientId: string;
  senderId: string; // Added senderId for context when retrieving/processing
  timestamp: number;
  expiration: number;
  deliveryAttempts: number;
  originalMetadata: MessageMetadata; // Added to store the original sender's message metadata
  // Potentially other metadata like original message type, priority, etc.
  // For now, keeping it minimal as per the prompt.
}

const DEFAULT_MESSAGE_EXPIRATION_DAYS = 3;
const MILLISECONDS_IN_DAY = 24 * 60 * 60 * 1000;

export class OfflineMessageQueue {
  // Store messages in a map where the key is recipientId and value is an array of StoredMessage
  private messageQueues: Map<string, StoredMessage[]> = new Map();
  private messageIndexById: Map<string, StoredMessage> = new Map(); // For quick lookup by messageId
  private cleanupIntervalId: NodeJS.Timeout | null = null; // Added for managing the interval

  constructor() {
    // Periodically clean up expired messages
    this.cleanupIntervalId = setInterval(() => this.cleanupExpired(), MILLISECONDS_IN_DAY); // Run once a day
  }

  /**
   * Stores an outgoing message destined for an offline recipient.
   * @param message The message object to store.
   */
  async store(message: StoredMessage): Promise<void> {
    if (this.messageIndexById.has(message.messageId)) {
      console.warn(`Message with ID ${message.messageId} already exists in the offline queue. Skipping storage.`);
      return;
    }

    const queue = this.messageQueues.get(message.recipientId) || [];
    queue.push(message);
    this.messageQueues.set(message.recipientId, queue);
    this.messageIndexById.set(message.messageId, message);
    console.log(`Stored offline message ${message.messageId} for recipient ${message.recipientId}`);
  }

  /**
   * Retrieves all pending messages for a specific recipient.
   * These messages are intended to be sent to the recipient when they come online.
   * @param recipientId The ID of the recipient whose messages are to be retrieved.
   * @returns An array of StoredMessage objects.
   */
  async getPendingFor(recipientId: string): Promise<StoredMessage[]> {
    const queue = this.messageQueues.get(recipientId) || [];
    // Return a copy to prevent direct modification of the internal queue
    return [...queue];
  }

  /**
   * Removes a message from the queue, typically after it has been successfully delivered or expired.
   * @param messageId The ID of the message to remove.
   * @returns True if the message was found and removed, false otherwise.
   */
  async remove(id: string): Promise<boolean> {
    const message = this.messageIndexById.get(id);
    if (!message) {
      return false;
    }

    const queue = this.messageQueues.get(message.recipientId);
    if (queue) {
      const index = queue.findIndex(m => m.messageId === id);
      if (index > -1) {
        queue.splice(index, 1);
        if (queue.length === 0) {
          this.messageQueues.delete(message.recipientId);
        } else {
          this.messageQueues.set(message.recipientId, queue);
        }
      }
    }
    this.messageIndexById.delete(id);
    console.log(`Removed offline message ${id}`);
    return true;
  }

  /**
   * Cleans up messages that have passed their expiration date.
   * This should be called periodically.
   */
  async cleanupExpired(): Promise<void> {
    const now = Date.now();
    let numRemoved = 0;
    for (const [currentRecipientId, queue] of this.messageQueues.entries()) {
      const validMessages: StoredMessage[] = [];
      for (const message of queue) {
        if (message.expiration > now) {
          validMessages.push(message);
        } else {
          console.log(`Message ${message.messageId} for ${currentRecipientId} expired. Removing.`);
          this.messageIndexById.delete(message.messageId);
          numRemoved++;
        }
      }
      if (validMessages.length === 0) {
        this.messageQueues.delete(currentRecipientId);
      } else if (validMessages.length < queue.length) {
        this.messageQueues.set(currentRecipientId, validMessages);
      }
    }
    if (numRemoved > 0) {
      console.log(`Cleaned up ${numRemoved} expired offline messages.`);
    }
  }

  /**
   * Retrieves all unique recipient IDs that have pending messages.
   * @returns A promise that resolves to an array of recipient IDs.
   */
  async getAllRecipientIds(): Promise<string[]> {
    return Array.from(this.messageQueues.keys());
  }

  /**
   * Retrieves a stored message by its unique ID.
   * @param messageId The ID of the message to retrieve.
   * @returns A promise that resolves to the StoredMessage if found, otherwise undefined.
   */
  async getMessageById(messageId: string): Promise<StoredMessage | undefined> {
    return this.messageIndexById.get(messageId);
  }

  /**
   * Helper to calculate expiration time.
   * @param days Number of days until expiration.
   * @returns Timestamp of expiration.
   */
  static calculateExpiration(days: number = DEFAULT_MESSAGE_EXPIRATION_DAYS): number {
    return Date.now() + days * MILLISECONDS_IN_DAY;
  }

  /**
   * Stops the periodic cleanup of expired messages.
   * Should be called when the queue is no longer needed to prevent resource leaks.
   */
  stop(): void {
    if (this.cleanupIntervalId) {
      clearInterval(this.cleanupIntervalId);
      this.cleanupIntervalId = null;
      console.log('Stopped periodic cleanup of offline messages.');
    }
  }
} 