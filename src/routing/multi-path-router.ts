/**
 * @file multi-path-router.ts
 * @description Implements privacy-preserving multi-path routing with redundancy
 *
 * Path Registration Structure:
 * - Each path is registered with PathManager using a unique pathId and a PathConfig.
 * - PathConfig.protocol: 'tor', 'i2p', or 'p2p'.
 * - PathConfig may include additional fields for internal routing (e.g., circuitId for Tor, destination for I2P, peerId for P2P).
 * - The MultiPathRouter dynamically selects the correct service for sending based on the protocol in the path config.
 * - No message content or user identifiers are logged or exposed at any point.
 */

import { EventEmitter } from 'events';
import { BsiAuditor, AuditOperationType } from '../audit/bsi';
import { SecretSharing } from '../crypto/secret-sharing';
import { PathManager } from './path-manager';
import { MultiPathTelemetry } from '../telemetry/multi-path-telemetry';
// Service imports for actual sending
import { TorService } from '../tor/tor-service';
import { I2PService } from '../i2p/i2p-service';
import { P2PTransport } from '../transport/p2p-transport';

/**
 * Enumeration of supported routing protocols
 */
export enum Protocol {
  TOR = 'tor',
  I2P = 'i2p',
  P2P = 'p2p'
}

/**
 * Interface for the result of sending a message through multiple paths
 */
export interface MultiPathResult {
  success: boolean;
  paths: string[];
  latency: number;
  timestamp: number;
}

/**
 * Interface for a message share
 */
export interface MessageShare {
  id: string;
  data: Uint8Array;
  path: string;
  timestamp: number;
}

/**
 * Multi-path router implementation
 */
export class MultiPathRouter extends EventEmitter {
  private auditor: BsiAuditor;
  private secretSharing: SecretSharing;
  private pathManager: PathManager;
  private telemetry: MultiPathTelemetry;
  private activeShares: Map<string, MessageShare[]>;
  private readonly shareTimeout: number = 30 * 1000; // 30 seconds
  private readonly requiredShares: number = 2;
  private readonly totalShares: number = 3;
  // Service instances (should be initialized externally and injected in production)
  private torService: TorService;
  private i2pService: I2PService;
  private p2pTransport: P2PTransport;

  constructor(
    torService: TorService,
    i2pService: I2PService,
    p2pTransport: P2PTransport
  ) {
    super();
    this.auditor = new BsiAuditor();
    this.secretSharing = new SecretSharing();
    this.telemetry = new MultiPathTelemetry();
    this.pathManager = new PathManager(this.telemetry);
    this.activeShares = new Map();
    this.torService = torService;
    this.i2pService = i2pService;
    this.p2pTransport = p2pTransport;
  }

  /**
   * Send a message through multiple paths with redundancy
   * 
   * @param message Message to send
   * @param destination Destination address (protocol-specific: .onion, I2P base64, P2P peerId)
   */
  async sendMessage(
    message: Uint8Array,
    destination: string
  ): Promise<MultiPathResult> {
    const startTime = Date.now();
    const messageId = this.generateMessageId();

    try {
      // Split message into shares
      const shares = await this.secretSharing.split(
        message,
        this.totalShares,
        this.requiredShares
      );

      // Send shares through different paths
      const sharePromises = shares.map((share, index) =>
        this.sendShare(share, destination, `${messageId}-${index}`)
      );

      // Wait for required number of shares to be sent
      const results = await Promise.allSettled(sharePromises);
      const successfulPaths = results
        .filter((result): result is PromiseFulfilledResult<string> =>
          result.status === 'fulfilled'
        )
        .map(result => result.value);

      // Record metrics for each path
      for (const pathId of successfulPaths) {
        const latency = Date.now() - startTime;
        await this.telemetry.recordPathMetrics(pathId, {
          latency,
          bandwidth: message.length / (latency / 1000), // bytes per second
          packetLoss: 0, // TODO: Implement packet loss tracking
          jitter: 0, // TODO: Implement jitter tracking
          timestamp: Date.now()
        });
      }

      // Log operation
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'multi-path-router',
        'message-sent',
        {
          messageId,
          pathCount: successfulPaths.length,
          latency: Date.now() - startTime
        },
        undefined // No correlation ID
      );

      // Emit message sent event
      this.emit('message-sent', {
        messageId,
        paths: successfulPaths,
        latency: Date.now() - startTime
      });

      return {
        success: successfulPaths.length >= this.requiredShares,
        paths: successfulPaths,
        latency: Date.now() - startTime,
        timestamp: Date.now()
      };
    } catch (error) {
      // Log error
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'multi-path-router',
        'send-error',
        { error: error instanceof Error ? error.message : String(error) },
        undefined // No correlation ID
      );

      throw error;
    }
  }

  /**
   * Send a single share through a specific path
   * 
   * @param share Share to send
   * @param destination Destination address (protocol-specific)
   * @param shareId Unique identifier for the share
   */
  private async sendShare(
    share: Uint8Array,
    destination: string,
    shareId: string
  ): Promise<string> {
    // Get best available path
    const pathId = this.pathManager.getBestPath();
    if (!pathId) {
      throw new Error('No available paths');
    }
    const pathConfig = this.pathManager.getPathConfig(pathId);
    if (!pathConfig) {
      throw new Error('Path config not found');
    }

    try {
      // Select service based on protocol
      switch (pathConfig.protocol) {
        case Protocol.TOR:
          // For Tor, pathConfig may include circuitId
          // If not provided, use default circuit
          await this.torService.sendData(
            pathConfig.circuitId || 'default',
            share,
            destination
          );
          break;
        case Protocol.I2P:
          // For I2P, destination is base64 or hash
          await this.i2pService.sendMessage(
            share,
            pathConfig.destination || destination
          );
          break;
        case Protocol.P2P:
          // For P2P, destination is peerId
          await this.p2pTransport.sendMessage(
            pathConfig.peerId || destination,
            share
          );
          break;
        default:
          throw new Error(`Unsupported protocol: ${pathConfig.protocol}`);
      }

      // Record successful path usage
      await this.pathManager.recordSuccess(pathId);

      // Store active share
      const messageShares = this.activeShares.get(shareId) || [];
      messageShares.push({
        id: shareId,
        data: share,
        path: pathId,
        timestamp: Date.now()
      });
      this.activeShares.set(shareId, messageShares);

      // Set timeout to clean up share
      setTimeout(() => {
        this.activeShares.delete(shareId);
      }, this.shareTimeout);

      return pathId;
    } catch (error) {
      // Record failed path usage
      await this.pathManager.recordFailure(pathId);

      // Log error
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'multi-path-router',
        'share-error',
        { error: error instanceof Error ? error.message : String(error) },
        undefined // No correlation ID
      );

      throw error;
    }
  }

  /**
   * Generate a unique message ID
   */
  private generateMessageId(): string {
    return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
} 