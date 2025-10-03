/**
 * @file hybrid-message-sender.ts
 * @description Implements a hybrid message sending mechanism that can route messages through different protocols
 * based on security requirements, network conditions, and device constraints.
 * 
 * This component is responsible for:
 * 1. Making routing decisions with the SmartRoutingManager
 * 2. Adapting messages for different transport protocols
 * 3. Handling fallback mechanisms if primary protocol fails
 * 4. Tracking delivery status
 * 
 * The hybrid approach allows the application to:
 * - Use Tor for maximum privacy when available and appropriate
 * - Fall back to mesh networking when internet is unavailable
 * - Balance security needs with battery/resource constraints
 * - Adapt to changing network conditions dynamically
 */

import { SmartRoutingManager, RoutingStrategy } from '../routing/smart-routing-manager';
import { Protocol } from '../core/protocol-types';
import { TorService } from '../tor/tor-service';
import { MeshNetwork } from '../networks/mesh-network';
import { NetworkMonitor } from '../performance/network-monitor';
import { TorBatteryOptimizer } from '../security/tor-battery-optimizer';
import { MessageDeliveryManager, DeliveryStatus, DeliveryStatusInfo } from '../delivery/message-delivery-manager';
import { Message, MessageSendResult } from './message-types';
import { DirectTransport } from '../transport/direct-transport';
import { MessagePriority } from './secure-message-handler';
import { SecurityLevel } from '../core/security-levels';
import { v4 as uuidv4 } from 'uuid';

/**
 * Request for determining optimal routing
 */
export interface RouteRequest {
  securityLevel: SecurityLevel;
  destination?: string;
  messageSize?: number;
}

/**
 * Routing decision for message delivery
 */
export interface RouteDecision {
  primaryProtocol: Protocol;
  fallbackProtocols: Protocol[];
  securityLevel: SecurityLevel;
  powerSavingMode: boolean;
}

/**
 * Transport-specific message format for Tor
 */
export interface TorMessage {
  content: string;
  destination: string;
  metadata?: Record<string, any>;
}

/**
 * Transport-specific message format for mesh networks
 */
export interface MeshMessage {
  content: string;
  destination: string;
  metadata?: Record<string, any>;
}

/**
 * Hybrid message sender that can route messages through multiple protocols
 * based on security requirements and network conditions
 */
export class HybridMessageSender {
  /**
   * Creates a new HybridMessageSender
   * 
   * @param routingManager - Determines optimal routes based on security and network conditions
   * @param torService - Handles sending messages through Tor
   * @param meshNetwork - Handles sending messages through mesh networks
   * @param networkMonitor - Provides information about network availability
   * @param batteryOptimizer - Monitors battery status to optimize Tor usage
   * @param deliveryManager - Tracks message delivery status
   * @param directTransport - Handles direct messaging
   */
  constructor(
    private routingManager: SmartRoutingManager,
    private torService: TorService,
    private meshNetwork: MeshNetwork,
    private networkMonitor: NetworkMonitor,
    private batteryOptimizer: TorBatteryOptimizer,
    private deliveryManager: MessageDeliveryManager,
    private directTransport: DirectTransport
  ) {}

  /**
   * Sends a message using the optimal routing strategy
   * 
   * @param message - The message to send
   * @returns Promise resolving to the send result
   */
  async sendMessage(message: Message): Promise<MessageSendResult> {
    try {
      // Determine the optimal routing strategy based on security level, network conditions, etc.
      const routeRequest: RouteRequest = {
        securityLevel: message.securityLevel,
        destination: message.recipient,
        messageSize: message.size
      };
      
      // Get the routing strategy (converted to RouteDecision)
      const routingStrategy = await this.routingManager.evaluateOptimalRoute(routeRequest);
      
      // Check battery status to determine power saving mode
      const batteryStatus = await this.batteryOptimizer.getBatteryStatus();
      // Low battery is when level is below 20% and not charging
      const isLowBattery = batteryStatus.level < 20 && !batteryStatus.charging;
      // Critical battery is when level is below 10% and not charging
      const isCriticalBattery = batteryStatus.level < 10 && !batteryStatus.charging;
      // Power saving mode from battery status or explicit setting
      const powerSavingMode = batteryStatus.powerSaving || isLowBattery || isCriticalBattery;
      
      const routeDecision: RouteDecision = {
        primaryProtocol: this.mapStrategyToProtocol(routingStrategy),
        fallbackProtocols: this.getFallbackProtocols(routingStrategy, message.securityLevel),
        securityLevel: message.securityLevel,
        powerSavingMode
      };

      // Try primary protocol first
      const result = await this.trySendWithProtocol(message, routeDecision.primaryProtocol);
      
      if (result.success) {
        // Track successful delivery
        this.deliveryManager.trackMessage(result.messageId!, {
          protocol: routeDecision.primaryProtocol.toString(),
          status: DeliveryStatus.SENT,
          timestamp: new Date(),
          metadata: message.metadata
        });
        return result;
      }

      // Try fallback protocols if primary failed
      for (const fallbackProtocol of routeDecision.fallbackProtocols) {
        const fallbackResult = await this.trySendWithProtocol(message, fallbackProtocol);
        
        if (fallbackResult.success) {
          // Track successful delivery via fallback
          this.deliveryManager.trackMessage(fallbackResult.messageId!, {
            protocol: fallbackProtocol.toString(),
            status: DeliveryStatus.SENT,
            timestamp: new Date(),
            metadata: message.metadata,
            fallback: true
          });
          return fallbackResult;
        }
      }

      // If all protocols failed
      return {
        success: false,
        error: 'All delivery protocols failed'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Map RoutingStrategy to a Protocol 
   */
  private mapStrategyToProtocol(strategy: RoutingStrategy): Protocol {
    switch (strategy) {
      case RoutingStrategy.TOR_ONLY:
        return Protocol.TOR;
      case RoutingStrategy.DIRECT:
        return Protocol.DIRECT;
      case RoutingStrategy.ADAPTIVE:
      case RoutingStrategy.MIXNET:
        // In a real implementation, we would have more complex logic here
        return Protocol.TOR;  
      default:
        return Protocol.MESH;
    }
  }

  /**
   * Get fallback protocols based on strategy and security level
   */
  private getFallbackProtocols(strategy: RoutingStrategy, securityLevel: SecurityLevel): Protocol[] {
    // This would be more sophisticated in a real implementation
    switch (strategy) {
      case RoutingStrategy.TOR_ONLY:
        return [Protocol.MESH, Protocol.DIRECT];
      case RoutingStrategy.DIRECT:
        return securityLevel === SecurityLevel.ESSENTIAL 
          ? [] 
          : [Protocol.MESH, Protocol.TOR];
      case RoutingStrategy.ADAPTIVE:
        return [Protocol.TOR, Protocol.MESH, Protocol.DIRECT];
      default:
        return [Protocol.MESH, Protocol.DIRECT];
    }
  }

  /**
   * Attempts to send a message using a specific protocol
   * 
   * @param message - The message to send
   * @param protocol - The protocol to use
   * @returns Promise resolving to the send result
   * @private
   */
  private async trySendWithProtocol(message: Message, protocol: Protocol): Promise<MessageSendResult> {
    try {
      let result: MessageSendResult;

      switch (protocol) {
        case Protocol.TOR:
          // For simplicity, we're using a fake implementation
          try {
            // In a real implementation, we would get a circuit and use it
            await this.torService.sendData("circuit_id", message.content, message.recipient);
            result = { 
              success: true, 
              messageId: uuidv4(),
              protocol: Protocol.TOR
            };
          } catch (error) {
            result = { 
              success: false, 
              error: error instanceof Error ? error.message : 'Unknown Tor error'
            };
          }
          break;
        case Protocol.MESH:
          try {
            // In a real implementation, this would return a messageId
            await this.meshNetwork.sendMessage(
              typeof message.content === 'string' ? message.content : new TextDecoder().decode(message.content),
              message.recipient
            );
            result = { 
              success: true, 
              messageId: uuidv4(),
              protocol: Protocol.MESH
            };
          } catch (error) {
            result = { 
              success: false, 
              error: error instanceof Error ? error.message : 'Unknown Mesh error'
            };
          }
          break;
        case Protocol.DIRECT:
          const directResult = await this.directTransport.sendMessage(
            message.recipient,
            message.content,
            message.metadata
          );
          result = {
            success: directResult.success,
            messageId: directResult.messageId,
            error: directResult.error,
            protocol: Protocol.DIRECT
          };
          break;
        default:
          throw new Error(`Unknown protocol: ${protocol}`);
      }

      return result;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error sending through ' + protocol
      };
    }
  }

  /**
   * Updates the routing strategy based on current network conditions and battery status
   * 
   * @returns Promise that resolves when the update is complete
   */
  async updateRoutingStrategy(): Promise<void> {
    const networkStatus = await this.networkMonitor.getNetworkStatus();
    const batteryStatus = await this.batteryOptimizer.getBatteryStatus();
    
    // Update routing strategy based on current conditions
    this.routingManager.updateRoutingStrategy({
      networkStatus,
      batteryStatus,
      torStatus: await this.torService.getStatus(),
      meshPeers: await this.meshNetwork.getPeers()
    });
  }
} 