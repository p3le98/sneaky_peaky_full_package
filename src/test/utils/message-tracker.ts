/**
 * @file message-tracker.ts
 * @description Utility for tracking message routing hops during testing
 */

export enum MessageStatus {
  PENDING = 'pending',
  SENT = 'sent',
  RECEIVED = 'received',
  FAILED = 'failed',
  REROUTED = 'rerouted'
}

/**
 * Represents a routing hop in the message delivery process
 */
export interface RoutingHop {
  protocol: string;
  timestamp: number;
  status: MessageStatus;
  pathId?: string;
  error?: string;
  circuit?: string;
  destination?: string;
  peerId?: string;
  isFallback?: boolean;
}

/**
 * Tracking information for a message
 */
export interface MessageInfo {
  messageId: string;
  hops: RoutingHop[];
  startTime: number;
  endTime?: number;
  finalStatus: MessageStatus;
  metadata?: Record<string, any>;
}

/**
 * Utility for tracking message routing hops during testing
 */
export class MessageTracker {
  private messages: Map<string, MessageInfo> = new Map();

  /**
   * Start tracking a new message
   * 
   * @param messageId Unique message identifier
   * @param metadata Optional metadata about the message
   */
  startTracking(messageId: string, metadata?: Record<string, any>): void {
    if (this.messages.has(messageId)) {
      throw new Error(`Message already being tracked: ${messageId}`);
    }
    
    this.messages.set(messageId, {
      messageId,
      hops: [],
      startTime: Date.now(),
      finalStatus: MessageStatus.PENDING,
      metadata
    });

    console.log(`[MessageTracker] Started tracking message: ${messageId}`);
  }

  /**
   * Record a routing hop for a message
   * 
   * @param messageId Message identifier
   * @param hop Routing hop information
   */
  recordHop(messageId: string, hop: RoutingHop): void {
    const message = this.messages.get(messageId);
    if (!message) {
      throw new Error(`Message not being tracked: ${messageId}`);
    }
    
    message.hops.push(hop);
    
    // Update message status based on hop status
    if (hop.status === MessageStatus.FAILED || hop.status === MessageStatus.RECEIVED) {
      message.finalStatus = hop.status;
      message.endTime = hop.timestamp;
    } else if (hop.status === MessageStatus.REROUTED) {
      message.finalStatus = MessageStatus.PENDING;
    }

    console.log(`[MessageTracker] Recorded hop for message ${messageId}:`, {
      protocol: hop.protocol,
      status: hop.status,
      pathId: hop.pathId,
      isFallback: hop.isFallback || false
    });
  }

  /**
   * Get tracking information for a message
   * 
   * @param messageId Message identifier
   * @returns Message tracking information
   */
  getMessage(messageId: string): MessageInfo | undefined {
    return this.messages.get(messageId);
  }

  /**
   * Get all messages being tracked
   * 
   * @returns All message tracking information
   */
  getAllMessages(): MessageInfo[] {
    return Array.from(this.messages.values());
  }

  /**
   * Get messages by status
   * 
   * @param status Message status to filter by
   * @returns Messages with the specified status
   */
  getMessagesByStatus(status: MessageStatus): MessageInfo[] {
    return this.getAllMessages().filter(message => message.finalStatus === status);
  }

  /**
   * Get delivery time for a message
   * 
   * @param messageId Message identifier
   * @returns Delivery time in milliseconds, or undefined if not complete
   */
  getDeliveryTime(messageId: string): number | undefined {
    const message = this.messages.get(messageId);
    if (!message || !message.endTime) {
      return undefined;
    }
    
    return message.endTime - message.startTime;
  }

  /**
   * Generate a summary report for all tracked messages
   * 
   * @returns Summary report
   */
  generateSummaryReport(): string {
    const messages = this.getAllMessages();
    if (messages.length === 0) {
      return "No messages tracked.";
    }
    
    let report = `==== Message Tracking Summary ====\n`;
    report += `Total messages: ${messages.length}\n`;
    report += `Successful: ${this.getMessagesByStatus(MessageStatus.RECEIVED).length}\n`;
    report += `Failed: ${this.getMessagesByStatus(MessageStatus.FAILED).length}\n`;
    report += `Pending: ${this.getMessagesByStatus(MessageStatus.PENDING).length}\n\n`;
    
    messages.forEach(message => {
      report += `Message ID: ${message.messageId}\n`;
      report += `Status: ${message.finalStatus}\n`;
      report += `Hops: ${message.hops.length}\n`;
      
      if (message.endTime) {
        report += `Delivery time: ${message.endTime - message.startTime}ms\n`;
      }
      
      // Log each hop
      message.hops.forEach((hop, index) => {
        report += `  Hop ${index + 1}: ${hop.protocol} (${hop.status})`;
        if (hop.isFallback) {
          report += " [FALLBACK]";
        }
        if (hop.error) {
          report += ` - Error: ${hop.error}`;
        }
        report += `\n`;
      });
      
      report += `\n`;
    });
    
    return report;
  }

  /**
   * Clear all tracked messages
   */
  clear(): void {
    this.messages.clear();
    console.log(`[MessageTracker] Cleared all tracked messages`);
  }
} 