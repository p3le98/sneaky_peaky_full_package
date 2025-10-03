/**
 * Gossip Protocol for CT Log Synchronization
 * 
 * This module implements a gossip protocol for synchronizing CT logs
 * between nodes in a decentralized network. It uses a pull-based approach
 * to minimize network traffic and ensure consistency.
 */

import { createLibp2p } from 'libp2p';
import { tcp } from '@libp2p/tcp';
import { noise } from '@libp2p/noise';
import { mplex } from '@libp2p/mplex';
import { bootstrap } from '@libp2p/bootstrap';
import { kadDHT } from '@libp2p/kad-dht';
import { EventEmitter } from 'events';
import { SparseMerkle } from '../merkle/sparse_merkle';
import { CeloCT } from '../blockchain/celo-ct';

/**
 * Configuration for gossip protocol
 */
export interface GossipConfig {
  /** Bootstrap nodes */
  bootstrapNodes: string[];
  /** Listen addresses */
  listenAddrs: string[];
  /** Announce addresses */
  announceAddrs?: string[];
  /** DHT server mode */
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
 * Peer information
 */
export interface Peer {
  /** Peer ID */
  id: string;
  /** Peer address */
  address: string;
  /** Last known Merkle root */
  lastRoot: Uint8Array | null;
  /** Last known entry count */
  lastEntryCount: number;
  /** Last successful sync timestamp */
  lastSync: number;
  /** Whether the peer is currently syncing */
  syncing: boolean;
}

/**
 * Gossip protocol implementation
 */
export class GossipProtocol extends EventEmitter {
  private node: any;
  private config: GossipConfig;
  private merkleTree: SparseMerkle;
  private celoCT: CeloCT;
  private started: boolean;

  /**
   * Initialize gossip protocol
   * 
   * @param config Configuration options
   * @param merkleTree Merkle tree instance
   * @param celoCT Celo CT instance
   */
  constructor(
    config: GossipConfig,
    merkleTree: SparseMerkle,
    celoCT: CeloCT
  ) {
    super();
    this.config = config;
    this.merkleTree = merkleTree;
    this.celoCT = celoCT;
    this.started = false;
  }

  /**
   * Start the gossip protocol
   */
  async start(): Promise<void> {
    if (this.started) {
      return;
    }

    try {
      // Create libp2p node
      this.node = await createLibp2p({
        addresses: {
          listen: this.config.listenAddrs,
          announce: this.config.announceAddrs
        },
        transports: [tcp()],
        connectionEncryption: [noise()],
        streamMuxers: [mplex()],
        peerDiscovery: [
          bootstrap({
            list: this.config.bootstrapNodes
          })
        ],
        services: {
          dht: this.config.dhtServerMode ? () => kadDHT({
            clientMode: false
          }) : undefined,
          relay: this.config.relay ? () => ({
            enabled: this.config.relay!.enabled,
            hop: this.config.relay!.hop
          }) : undefined
        }
      });

      // Handle peer discovery
      this.node.addEventListener('peer:discovery', (evt: any) => {
        console.log('Discovered peer:', evt.detail.id.toString());
      });

      // Handle peer connection
      this.node.addEventListener('peer:connect', (evt: any) => {
        console.log('Connected to peer:', evt.detail.id.toString());
      });

      // Handle peer disconnection
      this.node.addEventListener('peer:disconnect', (evt: any) => {
        console.log('Disconnected from peer:', evt.detail.id.toString());
      });

      // Start listening
      await this.node.start();
      this.started = true;

      console.log('Gossip protocol started');
      console.log('Listening on:', this.node.getMultiaddrs());
    } catch (error) {
      console.error('Failed to start gossip protocol:', error);
      throw error;
    }
  }

  /**
   * Stop the gossip protocol
   */
  async stop(): Promise<void> {
    if (!this.started) {
      return;
    }

    try {
      await this.node.stop();
      this.started = false;
      console.log('Gossip protocol stopped');
    } catch (error) {
      console.error('Failed to stop gossip protocol:', error);
      throw error;
    }
  }

  /**
   * Broadcast a message to the network
   * 
   * @param topic Message topic
   * @param data Message data
   */
  async broadcast(topic: string, data: Uint8Array): Promise<void> {
    if (!this.started) {
      throw new Error('Gossip protocol not started');
    }

    try {
      await this.node.pubsub.publish(topic, data);
    } catch (error) {
      console.error('Failed to broadcast message:', error);
      throw error;
    }
  }

  /**
   * Subscribe to a topic
   * 
   * @param topic Topic to subscribe to
   * @param handler Message handler (receives raw Uint8Array data)
   *
   * Note: Handler should decode and parse messages as needed.
   * This can be extended to support protocol-specific message types.
   */
  subscribe(topic: string, handler: (data: Uint8Array) => void): void {
    if (!this.started) {
      throw new Error('Gossip protocol not started');
    }

    // Subscribe to the topic and register the handler
    // Extend here for protocol-specific message routing if needed
    this.node.pubsub.subscribe(topic, handler);
  }

  /**
   * Unsubscribe from a topic
   * 
   * @param topic Topic to unsubscribe from
   *
   * Note: Useful for cleaning up listeners or switching protocols.
   */
  unsubscribe(topic: string): void {
    if (!this.started) {
      throw new Error('Gossip protocol not started');
    }

    this.node.pubsub.unsubscribe(topic);
  }

  /**
   * Get connected peers
   * 
   * @returns Array of peer IDs (as strings)
   *
   * Can be used for diagnostics, peer management, or protocol negotiation.
   */
  getPeers(): string[] {
    if (!this.started) {
      return [];
    }

    return Array.from(this.node.getPeers()).map((peer: any) => 
      peer.toString()
    );
  }

  /**
   * Clean up resources and stop the protocol if running.
   *
   * Can be called by integrators to ensure graceful shutdown.
   */
  cleanup(): void {
    if (this.started) {
      this.stop().catch(console.error);
    }
  }
} 