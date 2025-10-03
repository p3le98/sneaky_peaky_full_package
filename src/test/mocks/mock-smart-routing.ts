/**
 * @file mock-smart-routing.ts
 * @description Mock implementation of SmartRoutingManager with fallback capabilities
 */

import { EventEmitter } from 'events';
import { Protocol } from '../../routing/multi-path-router';
import { MockTorService, MockI2PService, MockP2PTransport } from './mock-services';
import { MessageTracker, MessageStatus, RoutingHop } from '../utils/message-tracker';

/**
 * Routing configuration for a message
 */
export interface RoutingConfig {
  primaryProtocol: Protocol;
  fallbackProtocols: Protocol[];
  maxRetries: number;
  timeout: number;
}

/**
 * Security level for routing
 */
export enum SecurityLevel {
  LOW = 'low',
  STANDARD = 'standard',
  HIGH = 'high'
}

/**
 * Mock implementation of SmartRoutingManager
 */
export class MockSmartRoutingManager extends EventEmitter {
  private routingConfigs: Map<string, RoutingConfig> = new Map();
  private messageTracker: MessageTracker;
  
  constructor(
    private torService: MockTorService,
    private i2pService: MockI2PService,
    private p2pTransport: MockP2PTransport,
    messageTracker: MessageTracker
  ) {
    super();
    this.messageTracker = messageTracker;
    
    // Default routing configuration
    this.routingConfigs.set('default', {
      primaryProtocol: Protocol.TOR,
      fallbackProtocols: [Protocol.I2P, Protocol.P2P],
      maxRetries: 2,
      timeout: 5000
    });
  }
  
  /**
   * Set routing configuration for a message
   * 
   * @param messageId Message ID
   * @param config Routing configuration
   */
  setRoutingConfig(messageId: string, config: RoutingConfig): void {
    this.routingConfigs.set(messageId, config);
  }
  
  /**
   * Get routing configuration for a message
   * 
   * @param messageId Message ID
   * @returns Routing configuration
   */
  getRoutingConfig(messageId: string): RoutingConfig {
    return this.routingConfigs.get(messageId) || this.routingConfigs.get('default')!;
  }
  
  /**
   * Send a message with smart routing and fallback
   * 
   * @param messageId Message ID
   * @param data Data to send
   * @param destination Destination address
   * @param securityLevel Security level
   */
  async sendWithFallback(
    messageId: string,
    data: Uint8Array,
    destination: string,
    securityLevel: SecurityLevel = SecurityLevel.STANDARD
  ): Promise<boolean> {
    const config = this.getRoutingConfig(messageId);
    
    // Start tracking the message
    this.messageTracker.startTracking(messageId, {
      securityLevel,
      destination,
      config
    });
    
    // Try primary protocol
    try {
      await this.sendViaProtocol(
        messageId,
        config.primaryProtocol,
        data,
        destination,
        false
      );
      return true;
    } catch (error) {
      console.warn(`[MockSmartRoutingManager] Primary protocol failed for message ${messageId}:`, error);
      
      // Record failure
      this.messageTracker.recordHop(messageId, {
        protocol: config.primaryProtocol,
        timestamp: Date.now(),
        status: MessageStatus.FAILED,
        error: error instanceof Error ? error.message : String(error),
        isFallback: false
      });
      
      // Try fallback protocols
      for (const protocol of config.fallbackProtocols) {
        try {
          // Record rerouting
          this.messageTracker.recordHop(messageId, {
            protocol,
            timestamp: Date.now(),
            status: MessageStatus.REROUTED,
            isFallback: true
          });
          
          await this.sendViaProtocol(
            messageId,
            protocol,
            data,
            destination,
            true
          );
          return true;
        } catch (fallbackError) {
          console.warn(`[MockSmartRoutingManager] Fallback protocol ${protocol} failed for message ${messageId}:`, fallbackError);
          
          // Record fallback failure
          this.messageTracker.recordHop(messageId, {
            protocol,
            timestamp: Date.now(),
            status: MessageStatus.FAILED,
            error: fallbackError instanceof Error ? fallbackError.message : String(fallbackError),
            isFallback: true
          });
        }
      }
      
      // All protocols failed
      throw new Error(`All protocols failed for message ${messageId}`);
    }
  }
  
  /**
   * Send a message via a specific protocol
   * 
   * @param messageId Message ID
   * @param protocol Protocol to use
   * @param data Data to send
   * @param destination Destination address
   * @param isFallback Whether this is a fallback attempt
   */
  private async sendViaProtocol(
    messageId: string,
    protocol: Protocol,
    data: Uint8Array,
    destination: string,
    isFallback: boolean
  ): Promise<void> {
    // Record sending attempt
    this.messageTracker.recordHop(messageId, {
      protocol,
      timestamp: Date.now(),
      status: MessageStatus.SENT,
      isFallback
    });
    
    switch (protocol) {
      case Protocol.TOR:
        await this.torService.sendData('default', data, destination);
        break;
        
      case Protocol.I2P:
        await this.i2pService.sendMessage(data, {
          base64: destination,
          hash: 'mock-hash'
        });
        break;
        
      case Protocol.P2P:
        await this.p2pTransport.sendMessage(destination, data);
        break;
        
      default:
        throw new Error(`Unsupported protocol: ${protocol}`);
    }
    
    // Record successful delivery
    this.messageTracker.recordHop(messageId, {
      protocol,
      timestamp: Date.now(),
      status: MessageStatus.RECEIVED,
      isFallback
    });
  }
} 