import { v4 as uuidv4 } from 'uuid';
import { Message, MessageDeliveryStatus, QueuedMessage } from './message-types';
import { SecurityLevel, MessagePriority } from '../routing/smart-routing-manager';
import { HybridMessageSender } from './hybrid-message-sender';
import { NetworkMonitor } from '../performance/network-monitor';
import { DeliveryStatusTracker } from './delivery-status-tracker';

/**
 * Queue configuration options
 */
export interface QueueConfig {
  maxQueueSize: number;
  maxRetries: number;
  initialRetryDelay: number;
  maxRetryDelay: number;
  retryMultiplier: number;
  checkInterval: number;
  priorityBoostFactor: number;
}

/**
 * Default queue configuration
 */
const DEFAULT_QUEUE_CONFIG: QueueConfig = {
  maxQueueSize: 1000,
  maxRetries: 10,
  initialRetryDelay: 5000, // 5 seconds
  maxRetryDelay: 3600000, // 1 hour
  retryMultiplier: 1.5,
  checkInterval: 60000, // 1 minute
  priorityBoostFactor: 1.2
};

/**
 * Manages messages when devices are offline with intelligent queuing
 */
export class OfflineQueue {
  private queue: QueuedMessage[] = [];
  private config: QueueConfig;
  private checkIntervalId: NodeJS.Timeout | null = null;
  private processingPromise: Promise<void> | null = null;
  private isProcessing = false;
  
  constructor(
    private messageSender: HybridMessageSender,
    private networkMonitor: NetworkMonitor,
    private statusTracker: DeliveryStatusTracker,
    config?: Partial<QueueConfig>
  ) {
    this.config = { ...DEFAULT_QUEUE_CONFIG, ...(config || {}) };
  }
  
  /**
   * Starts the queue processing
   */
  start(): void {
    if (this.checkIntervalId) {
      return;
    }
    
    // Process immediately on start
    this.processQueue();
    
    // Set up periodic processing
    this.checkIntervalId = setInterval(() => {
      this.processQueue();
    }, this.config.checkInterval);
  }
  
  /**
   * Stops the queue processing
   */
  stop(): void {
    if (this.checkIntervalId) {
      clearInterval(this.checkIntervalId);
      this.checkIntervalId = null;
    }
  }
  
  /**
   * Adds a message to the offline queue
   * @param message The message to queue
   * @returns The queued message ID
   */
  queueMessage(message: Message): string {
    // Generate a queue ID if needed
    const queueId = message.id || uuidv4();
    
    // Calculate message priority
    let priority = this.calculatePriority(message);
    
    // Calculate expiration time
    const ttl = message.metadata?.ttl || 86400000; // Default 24 hours
    const expiresAt = Date.now() + ttl;
    
    // Create queue item
    const queueItem: QueuedMessage = {
      message: {
        ...message,
        id: queueId
      },
      attempts: 0,
      nextAttempt: Date.now(),
      expiresAt,
      priority
    };
    
    // Add to queue
    this.queue.push(queueItem);
    
    // Sort queue by priority
    this.sortQueue();
    
    // Enforce queue size limit
    this.enforceQueueLimit();
    
    // Update message status
    this.statusTracker.trackMessage(message, MessageDeliveryStatus.PENDING);
    
    return queueId;
  }
  
  /**
   * Removes a message from the queue
   * @param messageId The ID of the message to remove
   * @returns True if message was found and removed
   */
  removeMessage(messageId: string): boolean {
    const initialLength = this.queue.length;
    this.queue = this.queue.filter(item => item.message.id !== messageId);
    return initialLength !== this.queue.length;
  }
  
  /**
   * Gets the current queue size
   */
  getQueueSize(): number {
    return this.queue.length;
  }
  
  /**
   * Gets all queued messages
   */
  getQueuedMessages(): QueuedMessage[] {
    return [...this.queue];
  }
  
  /**
   * Process the message queue
   */
  async processQueue(): Promise<void> {
    // Prevent concurrent processing
    if (this.isProcessing) {
      return;
    }
    
    this.isProcessing = true;
    
    try {
      // Check if network is available
      const networkStatus = await this.networkMonitor.getNetworkStatus();
      if (!networkStatus.internetAvailable) {
        return;
      }
      
      // Process in priority order
      const now = Date.now();
      let processedCount = 0;
      
      // Make a copy to avoid modification during iteration
      const queueCopy = [...this.queue];
      
      for (const item of queueCopy) {
        // Skip if not yet time to retry
        if (item.nextAttempt > now) {
          continue;
        }
        
        // Skip expired messages
        if (item.expiresAt <= now) {
          this.removeMessage(item.message.id);
          this.statusTracker.updateStatus(
            item.message.id,
            MessageDeliveryStatus.FAILED,
            { reason: 'Message expired before delivery' }
          );
          continue;
        }
        
        // Try to send the message
        const result = await this.messageSender.sendMessage(item.message);
        
        if (result.success) {
          // Message sent successfully, remove from queue
          this.removeMessage(item.message.id);
          this.statusTracker.updateStatus(
            item.message.id,
            MessageDeliveryStatus.SENT,
            { deliveryTime: Date.now() }
          );
        } else {
          // Message failed, update retry information
          const updatedItem = { ...item };
          updatedItem.attempts++;
          
          if (updatedItem.attempts >= this.config.maxRetries) {
            // Max retries reached, remove from queue
            this.removeMessage(item.message.id);
            this.statusTracker.updateStatus(
              item.message.id,
              MessageDeliveryStatus.FAILED,
              { reason: 'Max retries exceeded' }
            );
          } else {
            // Calculate next retry time with exponential backoff
            const delay = Math.min(
              this.config.initialRetryDelay * Math.pow(this.config.retryMultiplier, updatedItem.attempts),
              this.config.maxRetryDelay
            );
            
            updatedItem.nextAttempt = now + delay;
            updatedItem.lastAttempt = now;
            
            // Increase priority slightly for repeatedly failed messages
            updatedItem.priority *= this.config.priorityBoostFactor;
            
            // Update queue item
            const index = this.queue.findIndex(q => q.message.id === item.message.id);
            if (index !== -1) {
              this.queue[index] = updatedItem;
            }
          }
        }
        
        processedCount++;
      }
      
      // Resort queue if we processed any messages
      if (processedCount > 0) {
        this.sortQueue();
      }
    } finally {
      this.isProcessing = false;
    }
  }
  
  /**
   * Sort the queue by priority (higher values first)
   */
  private sortQueue(): void {
    this.queue.sort((a, b) => b.priority - a.priority);
  }
  
  /**
   * Enforces the maximum queue size limit
   */
  private enforceQueueLimit(): void {
    if (this.queue.length > this.config.maxQueueSize) {
      // Remove items in reverse priority order (lowest priority first)
      this.queue = this.queue.slice(0, this.config.maxQueueSize);
    }
  }
  
  /**
   * Calculates message priority based on multiple factors
   */
  private calculatePriority(message: Message): number {
    let priority = 1.0;
    
    // Priority based on message priority
    switch (message.priority) {
      case MessagePriority.HIGH:
        priority *= 10;
        break;
      case MessagePriority.NORMAL:
        priority *= 5;
        break;
      case MessagePriority.LOW:
        priority *= 1;
        break;
    }
    
    // Priority based on security level
    switch (message.securityLevel) {
      case SecurityLevel.MAXIMUM:
        priority *= 2;
        break;
      case SecurityLevel.HIGH:
        priority *= 1.5;
        break;
      case SecurityLevel.STANDARD:
        priority *= 1;
        break;
      case SecurityLevel.BASIC:
        priority *= 0.8;
        break;
    }
    
    // Priority based on message age (newer messages get slightly higher priority)
    const age = Date.now() - message.timestamp;
    if (age < 300000) { // Less than 5 minutes old
      priority *= 1.5;
    }
    
    return priority;
  }
  
  /**
   * Updates the queue configuration
   */
  updateConfig(config: Partial<QueueConfig>): void {
    this.config = { ...this.config, ...config };
    
    // If check interval changed and queue is running, restart it
    if (config.checkInterval && this.checkIntervalId) {
      this.stop();
      this.start();
    }
  }
} 