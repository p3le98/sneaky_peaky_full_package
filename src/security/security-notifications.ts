/**
 * @file Security Notifications
 * @description Handles user notifications about security-related events
 */

import { SecurityLevel, Protocol } from '../routing/smart-routing-manager';

/**
 * Notification severity levels
 */
export enum NotificationSeverity {
  INFO = 'info',
  WARNING = 'warning',
  CRITICAL = 'critical'
}

/**
 * Security notification object
 */
export interface SecurityNotification {
  id: string;
  title: string;
  message: string;
  severity: NotificationSeverity;
  timestamp: number;
  read: boolean;
  category: string;
  actionRequired: boolean;
  actionUrl?: string;
}

/**
 * Security notification service
 */
export class SecurityNotificationService {
  private notifications: SecurityNotification[] = [];
  private listeners: Array<(notification: SecurityNotification) => void> = [];
  
  /**
   * Adds a listener for new notifications
   */
  addListener(callback: (notification: SecurityNotification) => void): void {
    this.listeners.push(callback);
  }
  
  /**
   * Removes a listener
   */
  removeListener(callback: (notification: SecurityNotification) => void): void {
    this.listeners = this.listeners.filter(listener => listener !== callback);
  }
  
  /**
   * Gets all notifications
   */
  getNotifications(): SecurityNotification[] {
    return [...this.notifications];
  }
  
  /**
   * Gets unread notifications
   */
  getUnreadNotifications(): SecurityNotification[] {
    return this.notifications.filter(notification => !notification.read);
  }
  
  /**
   * Marks a notification as read
   */
  markAsRead(id: string): void {
    const notification = this.notifications.find(n => n.id === id);
    if (notification) {
      notification.read = true;
    }
  }
  
  /**
   * Marks all notifications as read
   */
  markAllAsRead(): void {
    this.notifications.forEach(notification => {
      notification.read = true;
    });
  }
  
  /**
   * Notifies about a security fallback to a less secure routing protocol
   */
  notifyRoutingFallback(
    fromProtocol: Protocol,
    toProtocol: Protocol,
    securityLevel: SecurityLevel,
    reason: string
  ): void {
    // Determine severity based on the security impact
    let severity = NotificationSeverity.INFO;
    if (fromProtocol === Protocol.TOR && toProtocol === Protocol.DIRECT) {
      severity = NotificationSeverity.CRITICAL;
    } else if (fromProtocol === Protocol.TOR && toProtocol === Protocol.MESH) {
      severity = NotificationSeverity.WARNING;
    }
    
    // Generate appropriate message
    const title = `Routing changed from ${this.getProtocolName(fromProtocol)} to ${this.getProtocolName(toProtocol)}`;
    
    let message = `Your connection has switched from ${this.getProtocolName(fromProtocol)} to ${this.getProtocolName(toProtocol)} due to ${reason}.`;
    
    if (severity === NotificationSeverity.CRITICAL) {
      message += ` This significantly reduces your privacy protection. Consider postponing sensitive communications until better connectivity is available.`;
    } else if (severity === NotificationSeverity.WARNING) {
      message += ` This may impact some privacy features. Your messages remain end-to-end encrypted.`;
    }
    
    // Create and dispatch notification
    this.createNotification({
      title,
      message,
      severity,
      category: 'routing',
      actionRequired: severity === NotificationSeverity.CRITICAL
    });
  }
  
  /**
   * Notifies user about weakened metadata protection
   */
  notifyMetadataProtectionChange(
    securityLevel: SecurityLevel,
    featureDisabled: string,
    reason: string
  ): void {
    // Create notification
    this.createNotification({
      title: `Metadata Protection Changed`,
      message: `The metadata protection feature "${featureDisabled}" was disabled due to ${reason}. This may affect privacy for this conversation.`,
      severity: NotificationSeverity.WARNING,
      category: 'metadata',
      actionRequired: false
    });
  }
  
  /**
   * Notifies user about circuit rotation
   */
  notifyCircuitRotation(automatic: boolean): void {
    this.createNotification({
      title: 'Secure Circuit Rotated',
      message: automatic 
        ? 'Your secure circuit was automatically rotated to enhance privacy.'
        : 'Your secure circuit was rotated as requested.',
      severity: NotificationSeverity.INFO,
      category: 'circuit',
      actionRequired: false
    });
  }
  
  /**
   * Creates a notification and dispatches it to listeners
   */
  private createNotification(params: {
    title: string;
    message: string;
    severity: NotificationSeverity;
    category: string;
    actionRequired: boolean;
    actionUrl?: string;
  }): SecurityNotification {
    const notification: SecurityNotification = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      read: false,
      ...params
    };
    
    // Add to notifications list
    this.notifications.push(notification);
    
    // Keep only the most recent 100 notifications
    if (this.notifications.length > 100) {
      this.notifications = this.notifications.slice(-100);
    }
    
    // Notify listeners
    this.listeners.forEach(listener => {
      try {
        listener(notification);
      } catch (error) {
        console.error('Error in notification listener:', error);
      }
    });
    
    return notification;
  }
  
  /**
   * Gets a user-friendly name for a protocol
   */
  private getProtocolName(protocol: Protocol): string {
    switch (protocol) {
      case Protocol.TOR:
        return 'Tor';
      case Protocol.MESH:
        return 'Mesh Network';
      case Protocol.DIRECT:
        return 'Direct Connection';
      case Protocol.TOR_LIGHT:
        return 'Lightweight Tor';
      case Protocol.I2P:
        return 'I2P Network';
      default:
        return protocol;
    }
  }
} 