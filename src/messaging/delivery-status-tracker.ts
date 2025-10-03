import { Message, MessageDeliveryStatus } from './message-types';
import { MessageDeliveryManager, DeliveryStatus } from '../delivery/message-delivery-manager';

/**
 * Status change event information
 */
export interface StatusChangeEvent {
  messageId: string;
  previousStatus?: MessageDeliveryStatus;
  newStatus: MessageDeliveryStatus;
  timestamp: number;
  metadata?: Record<string, any>;
}

/**
 * Status listener function type
 */
export type StatusChangeListener = (event: StatusChangeEvent) => void;

/**
 * Tracks message delivery status with event callbacks
 */
export class DeliveryStatusTracker {
  private statusListeners: Map<string, StatusChangeListener[]> = new Map();
  private globalListeners: StatusChangeListener[] = [];
  private messageStatuses: Map<string, MessageDeliveryStatus> = new Map();
  
  constructor(private deliveryManager: MessageDeliveryManager) {}
  
  /**
   * Tracks a message for delivery status updates
   * @param message The message to track
   * @param initialStatus The initial delivery status
   */
  trackMessage(message: Message, initialStatus: MessageDeliveryStatus = MessageDeliveryStatus.PENDING): void {
    // Store initial status
    this.messageStatuses.set(message.id, initialStatus);
    
    // Update delivery manager
    this.deliveryManager.trackMessage(message.id, {
      protocol: message.metadata?.transportInfo?.protocol || 'unknown',
      status: this.convertToDeliveryStatus(initialStatus),
      timestamp: new Date(),
      metadata: message.metadata
    });
  }
  
  /**
   * Updates the delivery status of a message
   * @param messageId The ID of the message
   * @param status The new delivery status
   * @param metadata Optional metadata about the status change
   */
  updateStatus(messageId: string, status: MessageDeliveryStatus, metadata?: Record<string, any>): void {
    const previousStatus = this.messageStatuses.get(messageId);
    const timestamp = Date.now();
    
    // Update local cache
    this.messageStatuses.set(messageId, status);
    
    // Update delivery manager
    this.deliveryManager.updateDeliveryStatus(messageId, this.convertToDeliveryStatus(status));
    
    // Create event object
    const event: StatusChangeEvent = {
      messageId,
      previousStatus,
      newStatus: status,
      timestamp,
      metadata
    };
    
    // Notify message-specific listeners
    const messageListeners = this.statusListeners.get(messageId) || [];
    messageListeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        console.error(`Error in status listener for message ${messageId}:`, error);
      }
    });
    
    // Notify global listeners
    this.globalListeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        console.error('Error in global status listener:', error);
      }
    });
  }
  
  /**
   * Gets the current delivery status of a message
   * @param messageId The ID of the message
   * @returns The current delivery status or undefined if not tracked
   */
  getStatus(messageId: string): MessageDeliveryStatus | undefined {
    return this.messageStatuses.get(messageId);
  }
  
  /**
   * Adds a listener for status changes of a specific message
   * @param messageId The ID of the message to listen for
   * @param listener The listener function
   */
  addMessageListener(messageId: string, listener: StatusChangeListener): void {
    if (!this.statusListeners.has(messageId)) {
      this.statusListeners.set(messageId, []);
    }
    this.statusListeners.get(messageId)!.push(listener);
  }
  
  /**
   * Removes a listener for a specific message
   * @param messageId The ID of the message
   * @param listener The listener to remove
   */
  removeMessageListener(messageId: string, listener: StatusChangeListener): void {
    if (!this.statusListeners.has(messageId)) {
      return;
    }
    
    const listeners = this.statusListeners.get(messageId)!;
    const index = listeners.indexOf(listener);
    
    if (index !== -1) {
      listeners.splice(index, 1);
    }
    
    if (listeners.length === 0) {
      this.statusListeners.delete(messageId);
    }
  }
  
  /**
   * Adds a global listener for all status changes
   * @param listener The listener function
   */
  addGlobalListener(listener: StatusChangeListener): void {
    this.globalListeners.push(listener);
  }
  
  /**
   * Removes a global listener
   * @param listener The listener to remove
   */
  removeGlobalListener(listener: StatusChangeListener): void {
    const index = this.globalListeners.indexOf(listener);
    
    if (index !== -1) {
      this.globalListeners.splice(index, 1);
    }
  }
  
  /**
   * Gets all messages with a specific status
   * @param status The status to filter by
   * @returns Array of message IDs with the specified status
   */
  getMessagesByStatus(status: MessageDeliveryStatus): string[] {
    const result: string[] = [];
    
    for (const [messageId, messageStatus] of this.messageStatuses.entries()) {
      if (messageStatus === status) {
        result.push(messageId);
      }
    }
    
    return result;
  }
  
  /**
   * Converts internal MessageDeliveryStatus to DeliveryStatus
   * @param status Internal message delivery status
   * @returns DeliveryStatus used by the delivery manager
   */
  private convertToDeliveryStatus(status: MessageDeliveryStatus): DeliveryStatus {
    switch (status) {
      case MessageDeliveryStatus.PENDING:
        return DeliveryStatus.PENDING;
      case MessageDeliveryStatus.SENT:
        return DeliveryStatus.SENT;
      case MessageDeliveryStatus.DELIVERED:
        return DeliveryStatus.DELIVERED;
      case MessageDeliveryStatus.READ:
        return DeliveryStatus.READ;
      case MessageDeliveryStatus.FAILED:
        return DeliveryStatus.FAILED;
      default:
        return DeliveryStatus.PENDING;
    }
  }
} 