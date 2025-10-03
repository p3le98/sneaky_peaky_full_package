/**
 * Message Delivery Manager
 * 
 * Tracks delivery status for messages sent through the system
 */

import { Protocol } from '../routing/smart-routing-manager';

export enum DeliveryStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  READ = 'READ',
  FAILED = 'FAILED'
}

export interface DeliveryStatusInfo {
  protocol: string;
  status: DeliveryStatus;
  timestamp: Date;
  fallback?: boolean;
  metadata?: Record<string, any>;
}

export interface MessageDeliveryManager {
  /**
   * Track a message's delivery status
   * @param messageId The ID of the message to track
   * @param status The delivery status details
   */
  trackMessage(messageId: string, status: DeliveryStatusInfo): void;
  
  /**
   * Updates the delivery status of a message
   * @param messageId The ID of the message to update
   * @param status The new delivery status
   */
  updateDeliveryStatus(messageId: string, status: DeliveryStatus): void;
  
  /**
   * Gets the delivery status of a message
   * @param messageId The ID of the message to check
   * @returns The delivery status or undefined if not found
   */
  getDeliveryStatus(messageId: string): DeliveryStatusInfo | undefined;
}

export class MessageDeliveryManagerImpl implements MessageDeliveryManager {
  private deliveryHistory: Map<string, DeliveryStatusInfo[]> = new Map();

  constructor() {}

  trackMessage(messageId: string, status: DeliveryStatusInfo): void {
    if (!this.deliveryHistory.has(messageId)) {
      this.deliveryHistory.set(messageId, []);
    }
    
    this.deliveryHistory.get(messageId)!.push(status);
  }

  updateDeliveryStatus(messageId: string, status: DeliveryStatus): void {
    this.trackMessage(messageId, {
      protocol: '',
      status: status,
      timestamp: new Date(),
      fallback: false,
      metadata: {}
    });
  }

  getDeliveryStatus(messageId: string): DeliveryStatusInfo | undefined {
    const history = this.deliveryHistory.get(messageId);
    if (!history || history.length === 0) {
      return undefined;
    }
    
    return history[history.length - 1];
  }
} 