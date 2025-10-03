import { GossipProtocol, GossipConfig } from '@decentralized-ct/gossip/gossip';
import { SparseMerkle } from '@decentralized-ct/merkle/sparse_merkle';
import { CeloCT } from '@decentralized-ct/blockchain/celo-ct';
import { EventEmitter } from 'events';

export interface ControlMessage {
  type: string;
  action?: string;
  content?: any;
  timestamp: number;
  id: string;
}

export interface OfflineBundle {
  messages: any[];
  timestamp: number;
  id: string;
}

export class Libp2pTransport extends EventEmitter {
  private gossip: GossipProtocol;
  private controlMessageHandler?: (peerId: string, message: ControlMessage) => void;
  private offlineBundleHandler?: (peerId: string, bundle: OfflineBundle) => void;
  private messageQueue: Map<string, any[]> = new Map();
  private readonly MAX_QUEUE_SIZE = 1000;

  constructor(config: GossipConfig, merkleTree: SparseMerkle, celoCT: CeloCT) {
    super();
    this.gossip = new GossipProtocol(config, merkleTree, celoCT);
  }

  async initialize(): Promise<void> {
    await this.gossip.start();
    this.setupEventListeners();
  }

  async shutdown(): Promise<void> {
    await this.gossip.stop();
  }

  async sendMessage(chatId: string, message: any): Promise<void> {
    const topic = `chat:${chatId}`;
    const data = new TextEncoder().encode(JSON.stringify(message));
    await this.gossip.broadcast(topic, data);
  }

  onMessage(chatId: string, handler: (message: any) => void): void {
    const topic = `chat:${chatId}`;
    this.gossip.subscribe(topic, (data: Uint8Array) => {
      const msg = JSON.parse(new TextDecoder().decode(data));
      handler(msg);
    });
  }

  async getPeerId(): Promise<string> {
    // Expose peer ID from underlying libp2p node
    return this.gossip['node']?.peerId?.toString() ?? '';
  }

  async getConnectedPeers(): Promise<string[]> {
    return this.gossip.getPeers();
  }

  /**
   * Send a control message to a peer
   * @param peerId Recipient's peer ID
   * @param message Control message to send
   */
  async sendControlMessage(peerId: string, message: ControlMessage): Promise<void> {
    const topic = `control:${peerId}`;
    const data = new TextEncoder().encode(JSON.stringify(message));
    await this.gossip.broadcast(topic, data);
  }

  /**
   * Register a handler for incoming control messages
   * @param handler Function to handle incoming control messages
   */
  onControlMessage(handler: (peerId: string, message: ControlMessage) => void): void {
    this.controlMessageHandler = handler;
    const peerId = this.gossip['node']?.peerId?.toString();
    if (peerId) {
      this.gossip.subscribe(`control:${peerId}`, (data: Uint8Array) => {
        const message = JSON.parse(new TextDecoder().decode(data)) as ControlMessage;
        if (this.controlMessageHandler) {
          this.controlMessageHandler(peerId, message);
        }
      });
    }
  }

  /**
   * Queue a message for offline delivery
   * @param peerId Recipient's peer ID
   * @param message Message to queue
   */
  queueMessage(peerId: string, message: any): void {
    let queue = this.messageQueue.get(peerId);
    if (!queue) {
      queue = [];
      this.messageQueue.set(peerId, queue);
    }
    queue.push(message);
    if (queue.length > this.MAX_QUEUE_SIZE) {
      queue.shift(); // Remove oldest message
    }
  }

  /**
   * Request offline messages from a peer
   * @param peerId Peer's ID
   */
  async requestOfflineMessages(peerId: string): Promise<void> {
    const message: ControlMessage = {
      type: 'offline-request',
      timestamp: Date.now(),
      id: crypto.randomUUID()
    };
    await this.sendControlMessage(peerId, message);
  }

  /**
   * Handle incoming offline message bundle
   * @param peerId Sender's peer ID
   * @param bundle Message bundle
   */
  async handleOfflineBundle(peerId: string, bundle: OfflineBundle): Promise<void> {
    if (this.offlineBundleHandler) {
      await this.offlineBundleHandler(peerId, bundle);
    }
  }

  /**
   * Register a handler for offline message bundles
   * @param handler Function to handle incoming offline bundles
   */
  onOfflineBundle(handler: (peerId: string, bundle: OfflineBundle) => void): void {
    this.offlineBundleHandler = handler;
  }

  /**
   * Send offline message bundle to a peer
   * @param peerId Recipient's peer ID
   * @param messages Messages to send
   */
  async sendOfflineBundle(peerId: string, messages: any[]): Promise<void> {
    const bundle: OfflineBundle = {
      messages,
      timestamp: Date.now(),
      id: crypto.randomUUID()
    };
    await this.sendControlMessage(peerId, {
      type: 'offline-bundle',
      content: bundle,
      timestamp: Date.now(),
      id: crypto.randomUUID()
    });
  }

  private setupEventListeners(): void {
    this.gossip.on('message', async (topic: string, data: Uint8Array, from: string) => {
      try {
        const message = JSON.parse(new TextDecoder().decode(data));

        // Handle control messages
        if (topic.startsWith('control:')) {
          if (this.controlMessageHandler) {
            await this.controlMessageHandler(from, message);
          }
          return;
        }

        // Handle offline bundles
        if (message.type === 'offline-bundle' && message.content) {
          await this.handleOfflineBundle(from, message.content);
          return;
        }

        // Handle offline requests
        if (message.type === 'offline-request') {
          const queue = this.messageQueue.get(from);
          if (queue && queue.length > 0) {
            await this.sendOfflineBundle(from, queue);
            this.messageQueue.delete(from);
          }
          return;
        }

        // Emit regular message event
        this.emit('message', {
          topic,
          message,
          from
        });
      } catch (error) {
        console.error('Failed to handle message:', error);
        this.emit('error', error);
      }
    });
  }
} 