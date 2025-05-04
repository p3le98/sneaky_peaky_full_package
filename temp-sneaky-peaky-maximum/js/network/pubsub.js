/**
 * libp2p PubSub Module
 * 
 * This module implements distributed message delivery using libp2p pubsub:
 * - Topic-based message publishing and subscription
 * - 3-node replication for message redundancy
 * - Peer discovery and connection management
 * - Message validation and verification
 */

import { libp2p } from 'libp2p';
import { noise } from '@chainsafe/libp2p-noise';
import { mplex } from '@chainsafe/libp2p-mplex';
import { bootstrap } from '@libp2p/bootstrap';
import { kadDHT } from '@libp2p/kad-dht';
import { gossipsub } from '@chainsafe/libp2p-gossipsub';
import { multiaddr } from '@multiformats/multiaddr';

/**
 * Network protocol flow:
 * 
 * Publisher                    Network                    Subscribers
 *     |                          |                            |
 *     |--- Publish Message ----->|                            |
 *     |                          |--- Replicate (x3) -------->|
 *     |                          |                            |
 *     |                          |<-- Acknowledge ------------|
 *     |                          |                            |
 *     |<-- Delivery Confirmation|                            |
 *     |                          |                            |
 */

// Constants
const BOOTSTRAP_NODES = [
  '/dns4/bootstrap-1.example.com/tcp/443/wss/p2p/QmBootstrap1',
  '/dns4/bootstrap-2.example.com/tcp/443/wss/p2p/QmBootstrap2',
  '/dns4/bootstrap-3.example.com/tcp/443/wss/p2p/QmBootstrap3'
];

const REPLICATION_FACTOR = 3;
const MESSAGE_TIMEOUT = 30000; // 30 seconds
const PEER_DISCOVERY_INTERVAL = 60000; // 1 minute

/**
 * PubSub class for handling distributed message delivery
 */
export class PubSub {
  /**
   * Create a new PubSub instance
   * @param {Object} options - Configuration options
   */
  constructor(options = {}) {
    this.options = {
      bootstrapNodes: options.bootstrapNodes || BOOTSTRAP_NODES,
      replicationFactor: options.replicationFactor || REPLICATION_FACTOR,
      messageTimeout: options.messageTimeout || MESSAGE_TIMEOUT,
      peerDiscoveryInterval: options.peerDiscoveryInterval || PEER_DISCOVERY_INTERVAL
    };

    this.node = null;
    this.gossipSub = null;
    this.peers = new Set();
    this.messageCallbacks = new Map();
    this.pendingMessages = new Map();
    this.initialized = false;
  }

  /**
   * Initialize the libp2p node
   * @returns {Promise<void>}
   */
  async init() {
    if (this.initialized) {
      return;
    }

    try {
      // Create libp2p node
      this.node = await libp2p.create({
        addresses: {
          listen: ['/ip4/0.0.0.0/tcp/0']
        },
        modules: {
          transport: [noise, mplex],
          peerDiscovery: [bootstrap],
          dht: kadDHT,
          pubsub: gossipsub
        },
        config: {
          peerDiscovery: {
            bootstrap: {
              list: this.options.bootstrapNodes,
              interval: this.options.peerDiscoveryInterval
            }
          },
          dht: {
            enabled: true,
            randomWalk: {
              enabled: true
            }
          }
        }
      });

      // Get gossipsub instance
      this.gossipSub = this.node.pubsub;

      // Set up event listeners
      this.node.addEventListener('peer:discovery', this.handlePeerDiscovery.bind(this));
      this.node.addEventListener('peer:connect', this.handlePeerConnect.bind(this));
      this.node.addEventListener('peer:disconnect', this.handlePeerDisconnect.bind(this));

      // Start the node
      await this.node.start();
      this.initialized = true;
      console.log('PubSub initialized successfully');
    } catch (error) {
      console.error('Failed to initialize PubSub:', error);
      throw error;
    }
  }

  /**
   * Handle peer discovery events
   * @param {CustomEvent} event - Peer discovery event
   */
  handlePeerDiscovery(event) {
    const peer = event.detail.id;
    console.log(`Discovered peer: ${peer}`);
  }

  /**
   * Handle peer connection events
   * @param {CustomEvent} event - Peer connection event
   */
  handlePeerConnect(event) {
    const peer = event.detail.remotePeer.id;
    this.peers.add(peer);
    console.log(`Connected to peer: ${peer}`);
  }

  /**
   * Handle peer disconnection events
   * @param {CustomEvent} event - Peer disconnection event
   */
  handlePeerDisconnect(event) {
    const peer = event.detail.remotePeer.id;
    this.peers.delete(peer);
    console.log(`Disconnected from peer: ${peer}`);
  }

  /**
   * Subscribe to a topic
   * @param {string} topic - Topic to subscribe to
   * @param {Function} callback - Message callback
   * @returns {Promise<void>}
   */
  async subscribe(topic, callback) {
    await this.init();

    try {
      // Subscribe to topic
      await this.gossipSub.subscribe(topic);

      // Store callback
      this.messageCallbacks.set(topic, callback);

      // Set up message handler
      this.gossipSub.addEventListener('message', async (event) => {
        if (event.detail.topic === topic) {
          try {
            // Process message
            const message = event.detail.data;
            await this.processMessage(topic, message);
          } catch (error) {
            console.error(`Failed to process message for topic ${topic}:`, error);
          }
        }
      });

      console.log(`Subscribed to topic: ${topic}`);
    } catch (error) {
      console.error(`Failed to subscribe to topic ${topic}:`, error);
      throw error;
    }
  }

  /**
   * Unsubscribe from a topic
   * @param {string} topic - Topic to unsubscribe from
   * @returns {Promise<void>}
   */
  async unsubscribe(topic) {
    if (!this.initialized) {
      return;
    }

    try {
      // Unsubscribe from topic
      await this.gossipSub.unsubscribe(topic);

      // Remove callback
      this.messageCallbacks.delete(topic);

      console.log(`Unsubscribed from topic: ${topic}`);
    } catch (error) {
      console.error(`Failed to unsubscribe from topic ${topic}:`, error);
      throw error;
    }
  }

  /**
   * Publish a message to a topic
   * @param {string} topic - Topic to publish to
   * @param {Object} message - Message to publish
   * @returns {Promise<string>} - Message ID
   */
  async publish(topic, message) {
    await this.init();

    try {
      // Generate message ID
      const messageId = crypto.randomUUID();

      // Create message envelope
      const envelope = {
        id: messageId,
        topic,
        message,
        timestamp: Date.now(),
        replicas: []
      };

      // Publish message
      await this.gossipSub.publish(topic, new TextEncoder().encode(JSON.stringify(envelope)));

      // Store pending message
      this.pendingMessages.set(messageId, envelope);

      // Set up timeout
      setTimeout(() => {
        this.handleMessageTimeout(messageId);
      }, this.options.messageTimeout);

      console.log(`Published message to topic ${topic}:`, messageId);
      return messageId;
    } catch (error) {
      console.error(`Failed to publish message to topic ${topic}:`, error);
      throw error;
    }
  }

  /**
   * Process a received message
   * @param {string} topic - Topic the message was received on
   * @param {Uint8Array} data - Message data
   * @returns {Promise<void>}
   */
  async processMessage(topic, data) {
    try {
      // Parse message envelope
      const envelope = JSON.parse(new TextDecoder().decode(data));

      // Validate message
      if (!this.validateMessage(envelope)) {
        console.warn(`Received invalid message for topic ${topic}`);
        return;
      }

      // Get callback
      const callback = this.messageCallbacks.get(topic);
      if (!callback) {
        console.warn(`No callback registered for topic ${topic}`);
        return;
      }

      // Process message
      await callback(envelope.message);

      // Acknowledge message
      await this.acknowledgeMessage(envelope.id);

      console.log(`Processed message for topic ${topic}:`, envelope.id);
    } catch (error) {
      console.error(`Failed to process message for topic ${topic}:`, error);
    }
  }

  /**
   * Validate a message envelope
   * @param {Object} envelope - Message envelope
   * @returns {boolean} - Whether the message is valid
   */
  validateMessage(envelope) {
    return (
      envelope &&
      typeof envelope.id === 'string' &&
      typeof envelope.topic === 'string' &&
      typeof envelope.message === 'object' &&
      typeof envelope.timestamp === 'number' &&
      Array.isArray(envelope.replicas)
    );
  }

  /**
   * Acknowledge a message
   * @param {string} messageId - Message ID
   * @returns {Promise<void>}
   */
  async acknowledgeMessage(messageId) {
    try {
      // Get pending message
      const envelope = this.pendingMessages.get(messageId);
      if (!envelope) {
        return;
      }

      // Add replica
      envelope.replicas.push(this.node.peerId.toString());

      // Check replication factor
      if (envelope.replicas.length >= this.options.replicationFactor) {
        // Remove pending message
        this.pendingMessages.delete(messageId);
        console.log(`Message ${messageId} fully replicated`);
      }
    } catch (error) {
      console.error(`Failed to acknowledge message ${messageId}:`, error);
    }
  }

  /**
   * Handle message timeout
   * @param {string} messageId - Message ID
   */
  handleMessageTimeout(messageId) {
    // Get pending message
    const envelope = this.pendingMessages.get(messageId);
    if (!envelope) {
      return;
    }

    // Check replication factor
    if (envelope.replicas.length < this.options.replicationFactor) {
      console.warn(`Message ${messageId} failed to reach replication factor`);
    }

    // Remove pending message
    this.pendingMessages.delete(messageId);
  }

  /**
   * Get connected peers
   * @returns {Array<string>} - Peer IDs
   */
  getPeers() {
    return Array.from(this.peers);
  }

  /**
   * Close the libp2p node
   * @returns {Promise<void>}
   */
  async close() {
    if (!this.initialized) {
      return;
    }

    try {
      // Stop the node
      await this.node.stop();
      this.initialized = false;
      console.log('PubSub closed successfully');
    } catch (error) {
      console.error('Failed to close PubSub:', error);
      throw error;
    }
  }
} 