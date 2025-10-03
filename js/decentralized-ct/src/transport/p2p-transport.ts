/**
 * P2P Transport Interface
 * 
 * This interface defines the contract for all P2P communication implementations.
 * It provides a unified way to handle peer discovery, connection management,
 * and message exchange across different transport mechanisms (libp2p, mesh, etc.).
 */

import { EventEmitter } from 'events';

/**
 * Peer information
 */
export interface Peer {
  /** Unique peer identifier */
  id: string;
  /** Peer's multiaddress */
  address: string;
  /** Connection state */
  connected: boolean;
  /** Last seen timestamp */
  lastSeen: number;
  /** Protocol version */
  protocolVersion?: string;
}

/**
 * Message envelope for P2P communication
 */
export interface MessageEnvelope {
  /** Message type */
  type: string;
  /** Message content */
  content: any;
  /** Sender peer ID */
  from: string;
  /** Recipient peer ID (optional for broadcast) */
  to: string;
  /** Message timestamp */
  timestamp: number;
  /** Unique message identifier */
  id: string;
  /** Message sequence number */
  sequenceNumber?: number;
  /** Optional signature for message validation */
  signature?: string;
}

/**
 * P2P Transport configuration
 */
export interface P2PTransportConfig {
  /** Transport type */
  type: 'libp2p' | 'mesh';
  /** Bootstrap nodes (for libp2p) */
  bootstrapNodes?: string[];
  /** Listen addresses */
  listenAddrs: string[];
  /** Announce addresses */
  announceAddrs?: string[];
  /** Connection timeout in milliseconds */
  connectionTimeout?: number;
  /** Message queue size */
  queueSize?: number;
  /** Enable DHT server mode */
  dhtServerMode?: boolean;
  /** Relay configuration */
  relay?: {
    enabled: boolean;
    hop?: {
      enabled: boolean;
      active: boolean;
    };
  };
}

/**
 * P2P Transport interface
 */
export interface P2PTransport extends EventEmitter {
  /**
   * Initialize the transport
   * @param config Transport configuration
   */
  initialize(config: P2PTransportConfig): Promise<void>;

  /**
   * Start the transport
   */
  start(): Promise<void>;

  /**
   * Stop the transport
   */
  stop(): Promise<void>;

  /**
   * Connect to a peer
   * @param address Peer's multiaddress
   */
  connect(address: string): Promise<Peer>;

  /**
   * Disconnect from a peer
   * @param peerId Peer's ID
   */
  disconnect(peerId: string): Promise<void>;

  /**
   * Send a message to a peer
   * @param peerId Recipient's peer ID
   * @param message Message to send
   */
  sendMessage(peerId: string, message: MessageEnvelope): Promise<void>;

  /**
   * Broadcast a message to all connected peers
   * @param message Message to broadcast
   */
  broadcast(message: MessageEnvelope): Promise<void>;

  /**
   * Get information about a connected peer
   * @param peerId Peer's ID
   */
  getPeer(peerId: string): Peer | undefined;

  /**
   * Get all connected peers
   */
  getPeers(): Peer[];

  /**
   * Subscribe to a topic
   * @param topic Topic to subscribe to
   * @param handler Message handler
   */
  subscribe(topic: string, handler: (message: MessageEnvelope) => void): void;

  /**
   * Unsubscribe from a topic
   * @param topic Topic to unsubscribe from
   */
  unsubscribe(topic: string): void;
}

/**
 * Transport events
 */
export enum TransportEvent {
  /** Peer discovered */
  PEER_DISCOVERED = 'peer:discovered',
  /** Peer connected */
  PEER_CONNECTED = 'peer:connected',
  /** Peer disconnected */
  PEER_DISCONNECTED = 'peer:disconnected',
  /** Message received */
  MESSAGE_RECEIVED = 'message:received',
  /** Message sent */
  MESSAGE_SENT = 'message:sent',
  /** Error occurred */
  ERROR = 'error'
} 