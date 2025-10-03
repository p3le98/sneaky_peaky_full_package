import { createLibp2p, Libp2p } from 'libp2p';
import { tcp } from '@libp2p/tcp';
import { webRTC } from '@libp2p/webrtc';
import { webSockets } from '@libp2p/websockets';
import { noise } from '@chainsafe/libp2p-noise';
import { mplex } from '@libp2p/mplex';
import { yamux } from '@chainsafe/libp2p-yamux';
import { bootstrap } from '@libp2p/bootstrap';
import { kadDHT } from '@libp2p/kad-dht';
import { gossipsub } from '@chainsafe/libp2p-gossipsub';
import { multiaddr } from '@multiformats/multiaddr';
import { peerIdFromString } from '@libp2p/peer-id';
import { TransportOptions } from '../types/message-types';

export interface P2PTransportConfig {
  bootstrapNodes?: string[];
  listenAddresses?: string[];
  enableWebRTC?: boolean;
  enableWebSockets?: boolean;
  enableTCP?: boolean;
}

export interface P2PTransport {
  sendMessage(recipientId: string, content: Uint8Array, options: TransportOptions): Promise<void>;
  isPeerOnline?(peerId: string): Promise<boolean>;
  initialize(): Promise<void>;
  shutdown(): Promise<void>;
}

export class P2PTransport {
  private node: Libp2p;
  private messageHandlers: Map<string, (message: any) => void> = new Map();
  private connectedPeers: Set<string> = new Set();
  private isInitialized: boolean = false;
  private reconnectAttempts: Map<string, number> = new Map();
  private maxReconnectAttempts: number = 5;
  private reconnectDelay: number = 1000; // 1 second
  private controlMessageHandler?: (peerId: string, message: any) => void;

  constructor(private config: P2PTransportConfig = {}) {
    this.config = {
      bootstrapNodes: [
        '/dnsaddr/bootstrap.libp2p.io/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN',
        '/dnsaddr/bootstrap.libp2p.io/p2p/QmQCU2EcMqAqQPR2i9bChDtGNJchTbq5TbXJJ16u19uLTa',
        '/dnsaddr/bootstrap.libp2p.io/p2p/QmbLHAnMoJPWSCR5Zhtx6BHJX9KiKNN6tpvbUcqanj75Nb',
        '/dnsaddr/bootstrap.libp2p.io/p2p/QmcZf59bWwK5XFi76CZX8cbJ4BhTzzA3gU1ZjYZcYW3dwt'
      ],
      listenAddresses: [
        '/ip4/0.0.0.0/tcp/0',
        '/ip4/0.0.0.0/tcp/0/ws'
      ],
      enableWebRTC: true,
      enableWebSockets: true,
      enableTCP: true,
      ...config
    };
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    const transports = [];
    if (this.config.enableTCP) transports.push(tcp());
    if (this.config.enableWebSockets) transports.push(webSockets());
    if (this.config.enableWebRTC) transports.push(webRTC());

    this.node = await createLibp2p({
      addresses: {
        listen: this.config.listenAddresses
      },
      transports,
      connectionEncryption: [noise()],
      streamMuxers: [yamux(), mplex()],
      peerDiscovery: [
        bootstrap({
          list: this.config.bootstrapNodes as string[]
        })
      ],
      services: {
        dht: kadDHT(),
        pubsub: gossipsub()
      }
    });

    // Subscribe to offline-message-bundle topic
    const pubsub = this.node.services.pubsub;
    if (pubsub) {
      await pubsub.subscribe('offline-message-bundle');
      pubsub.addEventListener('message', async (evt: any) => {
        const msg = evt.detail;
        if (msg.topic !== 'offline-message-bundle') return;
        const data = new TextDecoder().decode(msg.data);
        let bundle;
        try {
          bundle = JSON.parse(data);
        } catch (e) {
          console.warn('Malformed pubsub message on offline-message-bundle:', e);
          return;
        }
        // Handle offline-request
        if (bundle.type === 'offline-request' && bundle.requester) {
          if (typeof this.offlineBundleRequestHandler === 'function') {
            await this.offlineBundleRequestHandler(bundle.requester);
          }
        } else if (typeof this.handleIncomingOfflineMessageBundle === 'function') {
          // For responses or bundles
          this.handleIncomingOfflineMessageBundle(bundle, msg.from);
        }
      });
    }

    // Listen for peer:connect and request offline messages
    this.node.addEventListener('peer:connect', async (evt: any) => {
      const peerId = evt.detail.remotePeer.toString();
      await this.requestOfflineMessagesFromPeer(peerId);
    });

    this.isInitialized = true;
  }

  private handlePeerConnect(evt: any): void {
    const peerId = evt.detail.toString();
    this.connectedPeers.add(peerId);
    console.log(`Connected to peer: ${peerId}`);
  }

  private async handlePeerDisconnect(evt: any): Promise<void> {
    const peerId = evt.detail.remotePeer.toString();
    this.connectedPeers.delete(peerId);
    
    // Attempt to reconnect
    const attempts = this.reconnectAttempts.get(peerId) || 0;
    if (attempts < this.maxReconnectAttempts) {
      this.reconnectAttempts.set(peerId, attempts + 1);
      setTimeout(async () => {
        try {
          await this.connect(peerId);
          this.reconnectAttempts.delete(peerId);
        } catch (error) {
          console.error(`Failed to reconnect to peer ${peerId}:`, error);
        }
      }, this.reconnectDelay * Math.pow(2, attempts)); // Exponential backoff
    }
  }

  private handlePubSubMessage(evt: any): void {
    const { from, data } = evt.detail;
    const message = JSON.parse(new TextDecoder().decode(data));
    
    // Route message to appropriate handler
    const handler = this.messageHandlers.get(message.chatId);
    if (handler) {
      handler(message);
    }
  }

  async connect(peerId: string): Promise<void> {
    if (!this.isInitialized) {
      throw new Error('P2P transport not initialized');
    }

    try {
      const peer = await peerIdFromString(peerId);
      await this.node.dial(peer);
    } catch (error) {
      console.error('Failed to connect to peer:', error);
      throw error;
    }
  }

  async sendMessage(chatId: string, message: any): Promise<void> {
    if (!this.isInitialized) {
      throw new Error('P2P transport not initialized');
    }

    try {
      // Publish message to chat topic
      const topic = `chat:${chatId}`;
      const data = new TextEncoder().encode(JSON.stringify(message));
      
      // Add retry logic for failed sends
      let attempts = 0;
      const maxAttempts = 3;
      
      while (attempts < maxAttempts) {
        try {
          await this.node.pubsub.publish(topic, data);
          return;
        } catch (error) {
          attempts++;
          if (attempts === maxAttempts) {
            throw error;
          }
          await new Promise(resolve => setTimeout(resolve, 1000 * attempts));
        }
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      throw error;
    }
  }

  onMessage(chatId: string, handler: (message: any) => void): void {
    if (!this.isInitialized) {
      throw new Error('P2P transport not initialized');
    }

    // Subscribe to chat topic
    const topic = `chat:${chatId}`;
    this.node.pubsub.subscribe(topic);
    this.messageHandlers.set(chatId, handler);
  }

  async getPeerId(): Promise<string> {
    if (!this.isInitialized) {
      throw new Error('P2P transport not initialized');
    }
    return this.node.peerId.toString();
  }

  async getConnectedPeers(): Promise<string[]> {
    if (!this.isInitialized) {
      throw new Error('P2P transport not initialized');
    }
    return Array.from(this.connectedPeers);
  }

  async shutdown(): Promise<void> {
    if (!this.isInitialized) return;

    // Unsubscribe from all topics
    for (const [chatId] of this.messageHandlers) {
      const topic = `chat:${chatId}`;
      await this.node.pubsub.unsubscribe(topic);
    }

    // Close all connections
    await this.node.stop();
    this.isInitialized = false;
  }

  /**
   * Send a control message to a peer (e.g., for offline sync, bundle requests, etc.)
   */
  async sendControlMessage(peerId: string, message: any): Promise<void> {
    if (!this.isInitialized) {
      throw new Error('P2P transport not initialized');
    }
    const topic = `control:${peerId}`;
    const data = new TextEncoder().encode(JSON.stringify(message));
    await this.node.pubsub.publish(topic, data);
  }

  /**
   * Register a handler for incoming control messages (e.g., offline sync, bundle requests, etc.)
   */
  onControlMessage(handler: (peerId: string, message: any) => void): void {
    if (!this.isInitialized) {
      throw new Error('P2P transport not initialized');
    }
    this.controlMessageHandler = handler;
    // Subscribe to our own control topic
    this.node.pubsub.subscribe(`control:${this.node.peerId.toString()}`);
    this.node.pubsub.addEventListener('message', (evt: any) => {
      const { from, topic, data } = evt.detail;
      if (topic !== `control:${this.node.peerId.toString()}`) return;
      if (from === this.node.peerId.toString()) return; // Ignore self
      const message = JSON.parse(new TextDecoder().decode(data));
      if (this.controlMessageHandler) {
        this.controlMessageHandler(from, message);
      }
    });
  }

  // New method for requesting offline messages from a peer
  async requestOfflineMessagesFromPeer(peerId: string): Promise<void> {
    const pubsub = this.node.services.pubsub;
    if (!pubsub) return;
    const myPeerId = this.node.peerId.toString();
    const request = {
      type: 'offline-request',
      requester: myPeerId
    };
    await pubsub.publish('offline-message-bundle', new TextEncoder().encode(JSON.stringify(request)));
  }

  // Placeholder for handling incoming offline message bundles
  // Should be set by the consumer of P2PTransport
  handleIncomingOfflineMessageBundle?: (bundle: any, from: string) => void;

  // Handler for incoming offline bundle requests (to be set by MessageService)
  private offlineBundleRequestHandler?: (requesterId: string) => Promise<void>;

  // Allow application to set the handler
  setOfflineBundleRequestHandler(handler: (requesterId: string) => Promise<void>): void {
    this.offlineBundleRequestHandler = handler;
  }
} 