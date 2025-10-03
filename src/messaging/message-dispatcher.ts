import { EventEmitter } from 'events';
import { P2PTransport } from '../transport/p2p-transport';
import { TransportAdapter } from '../transport/transport-adapter';
import { SecureMessage } from './secure-message-handler';
import { SecurityLevel, Protocol, TransportOptions } from '../types/message-types';
import { OfflineQueueHandler } from './offline-queue-handler';

/**
 * Message Dispatcher
 * Handles message sending and routing
 */
export class MessageDispatcher extends EventEmitter {
  private transport?: P2PTransport;
  private transportAdapter?: TransportAdapter;
  private offlineQueueHandler: OfflineQueueHandler;

  // Transport metrics tracking
  private transportMetrics = {
    successCount: new Map<Protocol, number>(),
    failureCount: new Map<Protocol, number>(),
    latencySum: new Map<Protocol, number>(),
    messageCount: new Map<Protocol, number>()
  };

  constructor(
    offlineQueueHandler: OfflineQueueHandler,
    transport?: P2PTransport,
    transportAdapter?: TransportAdapter
  ) {
    super();
    this.transport = transport;
    this.transportAdapter = transportAdapter;
    this.offlineQueueHandler = offlineQueueHandler;
  }

  /**
   * Dispatch a secure message to a recipient
   */
  async dispatchSecureMessage(recipientId: string, secureMessage: SecureMessage): Promise<void> {
    try {
      // Check if peer is online
      const isOnline = await this.isPeerOnline(recipientId);
      
      if (!isOnline) {
        // Queue message for offline delivery
        await this.offlineQueueHandler.queueMessage(recipientId, {
          id: secureMessage.id,
          content: secureMessage.encryptedContent,
          metadata: secureMessage.metadata,
          timestamp: Date.now()
        });
        return;
      }

      // Determine transport protocol based on security level
      const protocol = this.determineTransportProtocol(secureMessage.metadata.securityLevel);
      
      // Send message using appropriate transport
      if (this.transportAdapter) {
        await this.transportAdapter.sendMessage(recipientId, secureMessage, protocol);
      } else if (this.transport) {
        const options: TransportOptions = {
          protocol,
          metadata: secureMessage.metadata
        };
        await this.transport.sendMessage(recipientId, secureMessage.encryptedContent, options);
      } else {
        throw new Error('No transport available for message dispatch');
      }

      // Update metrics
      this.updateTransportMetrics(protocol, true);
      
      this.emit('messageDispatched', { recipientId, messageId: secureMessage.id });
    } catch (error) {
      // Update metrics
      this.updateTransportMetrics(secureMessage.metadata.transportInfo?.protocol as Protocol, false);
      
      // Try fallback transport if available
      const fallbackProtocol = this.getFallbackTransport(
        secureMessage.metadata.securityLevel,
        secureMessage.metadata.transportInfo?.protocol as Protocol
      );
      
      if (fallbackProtocol) {
        try {
          if (this.transportAdapter) {
            await this.transportAdapter.sendMessage(recipientId, secureMessage, fallbackProtocol);
          } else if (this.transport) {
            const options: TransportOptions = {
              protocol: fallbackProtocol,
              metadata: secureMessage.metadata
            };
            await this.transport.sendMessage(recipientId, secureMessage.encryptedContent, options);
          }
          this.updateTransportMetrics(fallbackProtocol, true);
        } catch (fallbackError) {
          this.updateTransportMetrics(fallbackProtocol, false);
          throw fallbackError;
        }
      } else {
        throw error;
      }
    }
  }

  /**
   * Check if a peer is online
   */
  private async isPeerOnline(peerId: string): Promise<boolean> {
    if (!this.transport) return false;
    return this.transport.isPeerOnline?.(peerId) ?? false;
  }

  /**
   * Determine transport protocol based on security level
   */
  private determineTransportProtocol(securityLevel: SecurityLevel): Protocol {
    switch (securityLevel) {
      case SecurityLevel.MAXIMUM:
        return Protocol.TOR;
      case SecurityLevel.ENHANCED:
        return Protocol.P2P;
      default:
        return Protocol.DIRECT;
    }
  }

  /**
   * Get fallback transport protocol
   */
  private getFallbackTransport(securityLevel: SecurityLevel, failedTransport: Protocol): Protocol | null {
    // If we're already at the lowest security level, no fallback
    if (securityLevel === SecurityLevel.STANDARD) {
      return null;
    }

    // Try next lower security level
    switch (failedTransport) {
      case Protocol.TOR:
        return Protocol.P2P;
      case Protocol.P2P:
        return Protocol.DIRECT;
      default:
        return null;
    }
  }

  /**
   * Update transport metrics
   */
  private updateTransportMetrics(protocol: Protocol, success: boolean): void {
    if (success) {
      this.transportMetrics.successCount.set(
        protocol,
        (this.transportMetrics.successCount.get(protocol) || 0) + 1
      );
    } else {
      this.transportMetrics.failureCount.set(
        protocol,
        (this.transportMetrics.failureCount.get(protocol) || 0) + 1
      );
    }
    
    this.transportMetrics.messageCount.set(
      protocol,
      (this.transportMetrics.messageCount.get(protocol) || 0) + 1
    );
  }

  /**
   * Get transport metrics
   */
  getTransportMetrics(): typeof this.transportMetrics {
    return { ...this.transportMetrics };
  }
} 