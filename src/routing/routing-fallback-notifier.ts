/**
 * @file routing-fallback-notifier.ts
 * @description Implements a notification system for routing security fallbacks
 */

import { SecurityLevel } from './smart-routing-manager';
import { EventEmitter } from 'events';

export enum NotificationPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export interface SecurityFallbackEvent {
  id: string;
  timestamp: number;
  fromProtocol: string;
  toProtocol: string;
  reason: string;
  securityImpact: SecurityImpactLevel;
  mitigationSuggestions: string[];
  messageId?: string;
  priority: NotificationPriority;
  acknowledged: boolean;
}

export enum SecurityImpactLevel {
  NONE = 'NONE',
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export class RoutingFallbackNotifier extends EventEmitter {
  private events: SecurityFallbackEvent[] = [];
  private readonly maxEvents: number = 100;
  private notificationCallback: ((event: SecurityFallbackEvent) => void) | null = null;
  private static instance: RoutingFallbackNotifier;

  private constructor() {
    super();
  }

  /**
   * Get singleton instance
   */
  static getInstance(): RoutingFallbackNotifier {
    if (!RoutingFallbackNotifier.instance) {
      RoutingFallbackNotifier.instance = new RoutingFallbackNotifier();
    }
    return RoutingFallbackNotifier.instance;
  }

  /**
   * Notify user about a security fallback
   */
  notifyFallback(
    fromProtocol: string,
    toProtocol: string,
    reason: string,
    securityImpact: SecurityImpactLevel,
    mitigationSuggestions: string[] = []
  ): SecurityFallbackEvent {
    // If no mitigation suggestions provided, use our static method
    if (mitigationSuggestions.length === 0) {
      mitigationSuggestions = RoutingFallbackNotifier.getRemediationSuggestions(fromProtocol, toProtocol);
    }

    // Create fallback event
    const event: SecurityFallbackEvent = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      fromProtocol,
      toProtocol,
      reason,
      securityImpact,
      mitigationSuggestions,
      priority: this.determinePriority(securityImpact),
      acknowledged: false
    };

    // Add to events list
    this.events.unshift(event);

    // Trim events list if needed
    if (this.events.length > this.maxEvents) {
      this.events = this.events.slice(0, this.maxEvents);
    }

    // Emit event
    this.emit('fallback', event);

    // Call notification callback if set
    if (this.notificationCallback) {
      this.notificationCallback(event);
    }

    return event;
  }

  /**
   * Get all fallback events
   */
  getAllEvents(): SecurityFallbackEvent[] {
    return [...this.events];
  }

  /**
   * Get unacknowledged fallback events
   */
  getUnacknowledgedEvents(): SecurityFallbackEvent[] {
    return this.events.filter(event => !event.acknowledged);
  }

  /**
   * Acknowledge a fallback event
   */
  acknowledgeEvent(eventId: string): boolean {
    const event = this.events.find(e => e.id === eventId);
    if (event) {
      event.acknowledged = true;
      this.emit('event-acknowledged', eventId);
      return true;
    }
    return false;
  }

  /**
   * Acknowledge all fallback events
   */
  acknowledgeAllEvents(): void {
    this.events.forEach(event => {
      event.acknowledged = true;
    });
    this.emit('all-events-acknowledged');
  }

  /**
   * Set notification callback
   */
  setNotificationCallback(callback: (event: SecurityFallbackEvent) => void): void {
    this.notificationCallback = callback;
  }

  /**
   * Clear notification callback
   */
  clearNotificationCallback(): void {
    this.notificationCallback = null;
  }

  /**
   * Clear all events
   */
  clearEvents(): void {
    this.events = [];
    this.emit('events-cleared');
  }

  /**
   * Get events by security impact level
   */
  getEventsByImpactLevel(level: SecurityImpactLevel): SecurityFallbackEvent[] {
    return this.events.filter(event => event.securityImpact === level);
  }

  /**
   * Get events by protocol transition
   */
  getEventsByProtocolTransition(from: string, to: string): SecurityFallbackEvent[] {
    return this.events.filter(
      event => event.fromProtocol === from && event.toProtocol === to
    );
  }

  /**
   * Determine notification priority based on security impact
   */
  private determinePriority(securityImpact: SecurityImpactLevel): NotificationPriority {
    switch (securityImpact) {
      case SecurityImpactLevel.CRITICAL:
        return NotificationPriority.CRITICAL;
      case SecurityImpactLevel.HIGH:
        return NotificationPriority.HIGH;
      case SecurityImpactLevel.MEDIUM:
        return NotificationPriority.MEDIUM;
      default:
        return NotificationPriority.LOW;
    }
  }

  /**
   * Get description for security impact level
   */
  static getImpactDescription(level: SecurityImpactLevel): string {
    switch (level) {
      case SecurityImpactLevel.CRITICAL:
        return 'Critical security impact: Your communications may be exposed to surveillance.';
      case SecurityImpactLevel.HIGH:
        return 'High security impact: Your metadata may be exposed to surveillance.';
      case SecurityImpactLevel.MEDIUM:
        return 'Medium security impact: Some metadata may be leaked.';
      case SecurityImpactLevel.LOW:
        return 'Low security impact: Minor reduction in security level.';
      case SecurityImpactLevel.NONE:
        return 'No security impact: The fallback does not affect security.';
    }
  }

  /**
   * Get suggested remediation based on a protocol transition
   */
  static getRemediationSuggestions(from: string, to: string): string[] {
    // Fallback from I2P to Tor
    if (from === 'I2P' && to === 'TOR') {
      return [
        'I2P performance may be affected by network conditions',
        'Tor provides good anonymity but different traffic pattern protection',
        'Consider reconnecting to I2P later'
      ];
    }
    
    // Fallback from I2P to Mesh
    if (from === 'I2P' && to === 'MESH') {
      return [
        'Both I2P and Tor are unavailable',
        'Mesh provides limited anonymity',
        'Avoid sharing highly sensitive information'
      ];
    }
    
    // Fallback from I2P to Direct
    if (from === 'I2P' && to === 'DIRECT') {
      return [
        'All privacy networks are unavailable',
        'Your communication is not anonymous',
        'Only share information you consider public',
        'Reconnect to a privacy network as soon as possible'
      ];
    }
    
    // Fallback from Tor to Mesh
    if (from === 'TOR' && to === 'MESH') {
      return [
        'Tor network may be blocked or experiencing issues',
        'Mesh provides limited anonymity',
        'Consider using I2P if available'
      ];
    }
    
    // Default suggestions
    return [
      'Check your network connection',
      'Consider connecting to a different network',
      'Limit sensitive communications until secure routing is restored'
    ];
  }
} 