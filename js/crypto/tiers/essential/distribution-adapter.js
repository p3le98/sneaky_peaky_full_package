/**
 * Distribution Layer Adapter for Essential Level
 * 
 * This adapter connects the Essential Crypto level with the distribution system
 * (IPFS/WebTorrent, Tor, Mesh networking) to handle message delivery.
 */

// Import distribution systems
import * as ipfsTorrent from '../../../distribution/ipfs-torrent.js';

export class DistributionAdapter {
  constructor() {
    this.initialized = false;
    this.messageCallbacks = new Set();
  }

  /**
   * Initialize the distribution adapter
   */
  async initialize(config = {}) {
    if (this.initialized) {
      return true;
    }

    try {
      // Initialize IPFS/WebTorrent distribution
      const ipfsInitialized = await ipfsTorrent.initializeDistribution(config.ipfs);
      
      // Set up message handling
      this.setupMessageHandling();
      
      this.initialized = ipfsInitialized;
      return this.initialized;
    } catch (error) {
      console.error('Failed to initialize distribution adapter:', error);
      return false;
    }
  }

  /**
   * Set up message handling from various distribution channels
   */
  setupMessageHandling() {
    // Set up IPFS/WebTorrent message handling
    if (typeof ipfsTorrent.onBundleReceived === 'function') {
      ipfsTorrent.onBundleReceived((bundle) => {
        this.notifyMessageCallbacks({
          type: 'ipfs',
          senderId: bundle.metadata?.senderId || 'unknown',
          messageId: bundle.id,
          encryptedContent: bundle.data,
          timestamp: Date.now(),
          metadata: bundle.metadata || {}
        });
      });
    }
    
    // More distribution channels can be added here in the future
    // (Tor, Mesh networking, etc.)
  }

  /**
   * Publish a message to the distribution network
   */
  async publishMessage(message, recipientIds) {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      // Create bundle with recipient info
      const bundle = {
        data: message,
        metadata: {
          recipients: recipientIds,
          timestamp: Date.now()
        }
      };
      
      // Publish to IPFS/WebTorrent
      const bundleId = await ipfsTorrent.publishBundle(bundle);
      
      return { messageId: bundleId };
    } catch (error) {
      console.error('Failed to publish message:', error);
      throw error;
    }
  }

  /**
   * Subscribe to receive messages
   */
  async subscribeToMessages(callback) {
    if (!this.initialized) {
      await this.initialize();
    }
    
    this.messageCallbacks.add(callback);
  }

  /**
   * Notify all message callbacks
   */
  notifyMessageCallbacks(message) {
    for (const callback of this.messageCallbacks) {
      try {
        callback(message);
      } catch (error) {
        console.error('Error in message callback:', error);
      }
    }
  }

  /**
   * Get a message by ID
   */
  async getMessageById(messageId) {
    if (!this.initialized) {
      await this.initialize();
    }
    
    try {
      // Try to get the message from IPFS/WebTorrent
      if (typeof ipfsTorrent.getBundleById === 'function') {
        const bundle = await ipfsTorrent.getBundleById(messageId);
        return bundle?.data || new Uint8Array();
      }
      
      return new Uint8Array();
    } catch (error) {
      console.error('Failed to get message by ID:', error);
      return new Uint8Array();
    }
  }

  /**
   * Clean up resources
   */
  async destroy() {
    this.messageCallbacks.clear();
    
    if (typeof ipfsTorrent.cleanup === 'function') {
      await ipfsTorrent.cleanup();
    }
    
    this.initialized = false;
  }
} 