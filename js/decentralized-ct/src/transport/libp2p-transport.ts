/**
 * Libp2p Transport Implementation
 * 
 * This module implements the P2PTransport interface using libp2p as the underlying
 * networking stack. It provides peer discovery, connection management, and message
 * exchange capabilities through libp2p's pubsub and direct messaging features.
 */

import { createLibp2p, Libp2p } from 'libp2p';
import { tcp } from '@libp2p/tcp';
import { noise } from '@libp2p/noise';
import { mplex } from '@libp2p/mplex';
import { bootstrap } from '@libp2p/bootstrap';
import { kadDHT } from '@libp2p/kad-dht';
import { multiaddr } from '@multiformats/multiaddr';
import type { Multiaddr } from '@multiformats/multiaddr';
import { PeerId } from '@libp2p/interface/peer-id';
import { PubSub } from '@libp2p/interface/pubsub';
import { EventEmitter } from 'events';
import { 
  P2PTransport, 
  P2PTransportConfig, 
  Peer, 
  MessageEnvelope, 
  TransportEvent 
} from './p2p-transport';

/**
 * Custom error types for transport errors
 */
export class TransportError extends Error {
  constructor(message: string, public readonly code: string, public readonly peerId?: string) {
    super(message);
    this.name = 'TransportError';
  }
}

export class ConnectionError extends TransportError {
  constructor(message: string, peerId?: string) {
    super(message, 'CONNECTION_ERROR', peerId);
    this.name = 'ConnectionError';
  }
}

export class MessageError extends TransportError {
  constructor(message: string, peerId?: string) {
    super(message, 'MESSAGE_ERROR', peerId);
    this.name = 'MessageError';
  }
}

export class SessionError extends TransportError {
  constructor(message: string, peerId?: string) {
    super(message, 'SESSION_ERROR', peerId);
    this.name = 'SessionError';
  }
}

/**
 * Session state interface
 */
interface SessionState {
  peerId: string;
  address: string;
  connected: boolean;
  lastSeen: number;
  sequenceNumber: number;
  messageQueue: MessageEnvelope[];
  protocolVersion: string;
  quantumResistant: boolean;
  lastKeyRotation: number;
  messageCount: number;
}

/**
 * Libp2p event details
 */
interface Libp2pEventDetail {
  id: PeerId;
  remoteAddr?: typeof multiaddr;
}

/**
 * Libp2p Transport implementation
 */
export class Libp2pTransport extends EventEmitter implements P2PTransport {
  private node: Libp2p | null = null;
  private config: P2PTransportConfig | null = null;
  private peers: Map<string, Peer> = new Map();
  private messageHandlers: Map<string, Set<(message: MessageEnvelope) => void>> = new Map();
  private sequenceCounter: number = 0;
  private started: boolean = false;
  private controlMessageHandler?: (peerId: string, message: any) => void;
  private offlineBundleRequestHandler?: (requesterId: string) => Promise<void>;
  private messageQueue: Map<string, MessageEnvelope[]> = new Map();
  private readonly MAX_QUEUE_SIZE = 1000;
  private sessionStates: Map<string, SessionState> = new Map();
  private readonly SESSION_STATE_KEY = 'libp2p-session-states';
  private readonly KEY_ROTATION_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours
  private readonly MAX_MESSAGES_BEFORE_ROTATION = 1000;
  private readonly MAX_RETRY_ATTEMPTS = 3;
  private readonly RETRY_DELAY = 1000; // 1 second
  private readonly ERROR_RECOVERY_TIMEOUT = 5000; // 5 seconds

  constructor() {
    super();
    this.loadSessionStates().catch(error => {
      console.error('Failed to load session states:', error);
    });
  }

  /**
   * Load session states from storage
   */
  private async loadSessionStates(): Promise<void> {
    try {
      const storedStates = localStorage.getItem(this.SESSION_STATE_KEY);
      if (storedStates) {
        const states = JSON.parse(storedStates) as Record<string, SessionState>;
        for (const [peerId, state] of Object.entries(states)) {
          this.sessionStates.set(peerId, state);
          // Restore peer info
          this.peers.set(peerId, {
            id: state.peerId,
            address: state.address,
            connected: state.connected,
            lastSeen: state.lastSeen
          });
        }
      }
    } catch (error) {
      console.error('Failed to load session states:', error);
    }
  }

  /**
   * Save session states to storage
   */
  private async saveSessionStates(): Promise<void> {
    try {
      const states: Record<string, SessionState> = {};
      for (const [peerId, state] of this.sessionStates.entries()) {
        states[peerId] = state;
      }
      localStorage.setItem(this.SESSION_STATE_KEY, JSON.stringify(states));
    } catch (error) {
      console.error('Failed to save session states:', error);
    }
  }

  /**
   * Update session state
   */
  private updateSessionState(peerId: string, updates: Partial<SessionState>): void {
    const currentState = this.sessionStates.get(peerId) || {
      peerId,
      address: '',
      connected: false,
      lastSeen: Date.now(),
      sequenceNumber: 0,
      messageQueue: [],
      protocolVersion: '1.0',
      quantumResistant: false,
      lastKeyRotation: Date.now(),
      messageCount: 0
    };

    const newState = { ...currentState, ...updates };
    this.sessionStates.set(peerId, newState);
    this.saveSessionStates().catch(error => {
      console.error('Failed to save session state:', error);
    });
  }

  /**
   * Check if session needs key rotation
   */
  private checkSessionRotation(peerId: string): boolean {
    const state = this.sessionStates.get(peerId);
    if (!state) return false;

    const now = Date.now();
    const timeSinceLastRotation = now - state.lastKeyRotation;
    return timeSinceLastRotation >= this.KEY_ROTATION_INTERVAL || 
           state.messageCount >= this.MAX_MESSAGES_BEFORE_ROTATION;
  }

  /**
   * Initialize the transport
   * @param config Transport configuration
   */
  async initialize(config: P2PTransportConfig): Promise<void> {
    if (this.node) {
      throw new Error('Transport already initialized');
    }

    this.config = config;

    // Create libp2p node
    this.node = await createLibp2p({
      addresses: {
        listen: config.listenAddrs,
        announce: config.announceAddrs
      },
      transports: [tcp()],
      connectionEncryption: [noise()],
      streamMuxers: [mplex()],
      peerDiscovery: [
        bootstrap({
          list: config.bootstrapNodes || []
        })
      ],
      services: {
        dht: config.dhtServerMode ? () => kadDHT({
          clientMode: false
        }) : undefined,
        relay: config.relay ? () => ({
          enabled: config.relay!.enabled,
          hop: config.relay!.hop
        }) : undefined,
        pubsub: () => ({
          enabled: true
        })
      }
    });

    // Set up event listeners
    this.setupEventListeners();

    // Restore sessions for known peers
    for (const [peerId, state] of this.sessionStates.entries()) {
      if (state.connected) {
        try {
          await this.connect(state.address);
        } catch (error) {
          console.error(`Failed to restore connection to ${peerId}:`, error);
          this.updateSessionState(peerId, { connected: false });
        }
      }
    }
  }

  /**
   * Start the transport
   */
  async start(): Promise<void> {
    if (!this.node) {
      throw new Error('Transport not initialized');
    }

    if (this.started) {
      return;
    }

    try {
      await this.node.start();
      this.started = true;
      console.log('Libp2p transport started');
      console.log('Listening on:', this.node.getMultiaddrs());
    } catch (error) {
      console.error('Failed to start libp2p transport:', error);
      throw error;
    }
  }

  /**
   * Stop the transport
   */
  async stop(): Promise<void> {
    if (!this.node || !this.started) {
      return;
    }

    try {
      await this.node.stop();
      this.started = false;
      this.peers.clear();
      this.messageHandlers.clear();
      console.log('Libp2p transport stopped');
    } catch (error) {
      console.error('Failed to stop libp2p transport:', error);
      throw error;
    }
  }

  /**
   * Retry a failed operation with exponential backoff
   */
  private async retryOperation<T>(
    operation: () => Promise<T>,
    peerId: string,
    errorMessage: string
  ): Promise<T> {
    let lastError: Error | undefined;
    
    for (let attempt = 1; attempt <= this.MAX_RETRY_ATTEMPTS; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        console.warn(`Attempt ${attempt} failed for peer ${peerId}: ${errorMessage}`, lastError);
        
        if (attempt < this.MAX_RETRY_ATTEMPTS) {
          const delay = this.RETRY_DELAY * Math.pow(2, attempt - 1);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw new TransportError(
      `${errorMessage} after ${this.MAX_RETRY_ATTEMPTS} attempts`,
      'RETRY_FAILED',
      peerId
    );
  }

  /**
   * Handle transport errors with recovery
   */
  private async handleError(error: Error, peerId?: string): Promise<void> {
    const transportError = error instanceof TransportError ? error : new TransportError(
      error.message,
      'UNKNOWN_ERROR',
      peerId
    );

    this.emit(TransportEvent.ERROR, {
      error: transportError,
      peerId,
      timestamp: Date.now()
    });

    // Attempt recovery for specific error types
    if (peerId) {
      if (error instanceof ConnectionError) {
        await this.handleConnectionError(peerId);
      } else if (error instanceof SessionError) {
        await this.handleSessionError(peerId);
      } else if (error instanceof MessageError) {
        await this.handleMessageError(peerId);
      }
    }
  }

  /**
   * Handle connection errors
   */
  private async handleConnectionError(peerId: string): Promise<void> {
    try {
      const peer = this.peers.get(peerId);
      if (!peer) return;

      // Attempt to reconnect
      await this.retryOperation(
        async () => {
          await this.disconnect(peerId);
          await new Promise(resolve => setTimeout(resolve, this.ERROR_RECOVERY_TIMEOUT));
          await this.connect(peer.address);
        },
        peerId,
        'Connection recovery failed'
      );
    } catch (error) {
      console.error(`Failed to recover connection for peer ${peerId}:`, error);
      this.emit('connection:recovery_failed', peerId);
    }
  }

  /**
   * Handle session errors
   */
  private async handleSessionError(peerId: string): Promise<void> {
    try {
      // Attempt to recover session state
      const recovered = await this.retryOperation(
        async () => this.recoverSession(peerId),
        peerId,
        'Session recovery failed'
      );

      if (!recovered) {
        throw new SessionError('Session recovery failed', peerId);
      }
    } catch (error) {
      console.error(`Failed to recover session for peer ${peerId}:`, error);
      this.emit('session:recovery_failed', peerId);
    }
  }

  /**
   * Handle message errors
   */
  private async handleMessageError(peerId: string): Promise<void> {
    try {
      // Verify message queue consistency
      const queue = this.messageQueue.get(peerId);
      if (queue) {
        // Attempt to resend failed messages
        await this.retryOperation(
          async () => this.processQueuedMessages(peerId),
          peerId,
          'Message queue processing failed'
        );
      }
    } catch (error) {
      console.error(`Failed to recover message queue for peer ${peerId}:`, error);
      this.emit('message:recovery_failed', peerId);
    }
  }

  /**
   * Connect to a peer
   * @param address Peer's multiaddress
   */
  async connect(address: string): Promise<Peer> {
    if (!this.node || !this.started) {
      throw new ConnectionError('Transport not started');
    }

    let peerId: string | undefined;
    try {
      const ma = multiaddr(address);
      const extractedPeerId = ma.getPeerId();
      peerId = extractedPeerId || undefined;
      
      if (!peerId) {
        throw new ConnectionError('Invalid multiaddress: missing peer ID');
      }

      // Connect to the peer with retry
      await this.retryOperation(
        async () => this.node!.dial(ma),
        peerId,
        'Connection failed'
      );

      // Create peer info
      const peer: Peer = {
        id: peerId,
        address: address,
        connected: true,
        lastSeen: Date.now()
      };

      // Store peer info
      this.peers.set(peerId, peer);

      return peer;
    } catch (error) {
      const transportError = error instanceof Error ? error : new Error(String(error));
      await this.handleError(transportError, peerId);
      throw transportError;
    }
  }

  /**
   * Disconnect from a peer
   * @param peerId Peer's ID
   */
  async disconnect(peerId: string): Promise<void> {
    if (!this.node || !this.started) {
      throw new Error('Transport not started');
    }

    try {
      const peer = this.peers.get(peerId);
      if (!peer) {
        return;
      }

      // Close connection
      await this.node.hangUp(multiaddr(peer.address));
      
      // Remove peer
      this.peers.delete(peerId);
    } catch (error) {
      console.error('Failed to disconnect from peer:', error);
      throw error;
    }
  }

  /**
   * Send a message to a peer
   * @param peerId Recipient's peer ID
   * @param message Message to send
   */
  async sendMessage(peerId: string, message: MessageEnvelope): Promise<void> {
    if (!this.node) {
      throw new MessageError('Transport not initialized', peerId);
    }

    try {
      // Add sequence number if not present
      if (!message.sequenceNumber) {
        message.sequenceNumber = this.sequenceCounter++;
      }

      // Serialize message
      const serialized = JSON.stringify(message);

      // Send message with retry
      await this.retryOperation(
        async () => {
          const pubsub = this.node!.services.pubsub as PubSub;
          await pubsub.publish(peerId, new TextEncoder().encode(serialized));
        },
        peerId,
        'Message sending failed'
      );

      // Update session state
      this.updateSessionState(peerId, {
        sequenceNumber: message.sequenceNumber,
        messageCount: (this.sessionStates.get(peerId)?.messageCount || 0) + 1
      });

      // Emit message sent event
      this.emit(TransportEvent.MESSAGE_SENT, {
        peerId,
        messageId: message.id
      });
    } catch (error) {
      const transportError = error instanceof Error ? error : new Error(String(error));
      await this.handleError(transportError, peerId);
      throw transportError;
    }
  }

  /**
   * Queue a message for offline delivery
   * @param peerId Recipient's peer ID
   * @param message Message to queue
   */
  private queueMessage(peerId: string, message: MessageEnvelope): void {
    let queue = this.messageQueue.get(peerId);
    if (!queue) {
      queue = [];
      this.messageQueue.set(peerId, queue);
    }

    // Add message to queue
    queue.push(message);

    // Trim queue if it exceeds max size
    if (queue.length > this.MAX_QUEUE_SIZE) {
      queue.shift(); // Remove oldest message
    }
  }

  /**
   * Process queued messages for a peer
   * @param peerId Peer's ID
   */
  private async processQueuedMessages(peerId: string): Promise<void> {
    const queue = this.messageQueue.get(peerId);
    if (!queue || queue.length === 0) {
      return;
    }

    // Process messages in order
    for (const message of queue) {
      try {
        await this.sendMessage(peerId, message);
      } catch (error) {
        console.error(`Failed to send queued message to ${peerId}:`, error);
        // Keep message in queue for retry
        continue;
      }
    }

    // Clear queue after successful processing
    this.messageQueue.delete(peerId);
  }

  /**
   * Broadcast a message to all connected peers
   * @param message Message to broadcast
   */
  async broadcast(message: MessageEnvelope): Promise<void> {
    if (!this.node || !this.started) {
      throw new Error('Transport not started');
    }

    try {
      // Add sequence number if not present
      if (!message.sequenceNumber) {
        message.sequenceNumber = ++this.sequenceCounter;
      }

      // Serialize message
      const data = new TextEncoder().encode(JSON.stringify(message));

      // Broadcast through pubsub
      const pubsub = this.node.services.pubsub as PubSub;
      await pubsub.publish('/broadcast', data);
    } catch (error) {
      console.error('Failed to broadcast message:', error);
      throw error;
    }
  }

  /**
   * Get information about a connected peer
   * @param peerId Peer's ID
   */
  getPeer(peerId: string): Peer | undefined {
    return this.peers.get(peerId);
  }

  /**
   * Get all connected peers
   */
  getPeers(): Peer[] {
    return Array.from(this.peers.values());
  }

  /**
   * Subscribe to a topic
   * @param topic Topic to subscribe to
   * @param handler Message handler
   */
  subscribe(topic: string, handler: (message: MessageEnvelope) => void): void {
    if (!this.node || !this.started) {
      throw new Error('Transport not started');
    }

    // Get or create handler set for topic
    let handlers = this.messageHandlers.get(topic);
    if (!handlers) {
      handlers = new Set();
      this.messageHandlers.set(topic, handlers);

      // Subscribe to topic
      const pubsub = this.node.services.pubsub as PubSub;
      pubsub.subscribe(topic);
    }

    // Add handler
    handlers.add(handler);
  }

  /**
   * Unsubscribe from a topic
   * @param topic Topic to unsubscribe from
   */
  unsubscribe(topic: string): void {
    if (!this.node || !this.started) {
      throw new Error('Transport not started');
    }

    // Remove handlers
    this.messageHandlers.delete(topic);

    // Unsubscribe from topic
    const pubsub = this.node.services.pubsub as PubSub;
    pubsub.unsubscribe(topic);
  }

  /**
   * Send a control message to a peer
   * @param peerId Recipient's peer ID
   * @param message Control message to send
   */
  async sendControlMessage(peerId: string, message: any): Promise<void> {
    if (!this.node || !this.started) {
      throw new Error('Transport not started');
    }

    try {
      const topic = `control:${peerId}`;
      const data = new TextEncoder().encode(JSON.stringify(message));
      const pubsub = this.node.services.pubsub as PubSub;
      await pubsub.publish(topic, data);
    } catch (error) {
      console.error('Failed to send control message:', error);
      throw error;
    }
  }

  /**
   * Set handler for offline bundle requests
   * @param handler Handler function
   */
  setOfflineBundleRequestHandler(handler: (requesterId: string) => Promise<void>): void {
    this.offlineBundleRequestHandler = handler;
  }

  /**
   * Request offline messages from a peer
   * @param peerId Peer's ID
   */
  async requestOfflineMessagesFromPeer(peerId: string): Promise<void> {
    if (!this.node || !this.started) {
      throw new Error('Transport not started');
    }

    try {
      const request = {
        type: 'offline-request',
        requester: this.node.peerId.toString()
      };
      await this.sendControlMessage(peerId, request);
    } catch (error) {
      console.error('Failed to request offline messages:', error);
      throw error;
    }
  }

  /**
   * Handle incoming offline message bundle
   * @param bundle Message bundle
   * @param from Sender's peer ID
   */
  async handleIncomingOfflineMessageBundle(bundle: any, from: string): Promise<void> {
    // This is a placeholder that should be implemented by the consumer
    console.log('Received offline message bundle from', from);
  }

  /**
   * Verify session state consistency
   */
  private async verifySessionState(peerId: string): Promise<boolean> {
    const state = this.sessionStates.get(peerId);
    if (!state) return false;

    try {
      // Verify sequence number consistency
      const lastMessage = await this.getLastMessage(peerId);
      if (lastMessage && lastMessage.sequenceNumber !== state.sequenceNumber) {
        console.warn(`Sequence number mismatch for peer ${peerId}`);
        return false;
      }

      // Verify message queue consistency
      const queueLength = this.messageQueue.get(peerId)?.length || 0;
      if (queueLength !== state.messageQueue.length) {
        console.warn(`Message queue length mismatch for peer ${peerId}`);
        return false;
      }

      return true;
    } catch (error) {
      console.error(`Failed to verify session state for peer ${peerId}:`, error);
      return false;
    }
  }

  /**
   * Get the last message sent to a peer
   */
  private async getLastMessage(peerId: string): Promise<MessageEnvelope | null> {
    const queue = this.messageQueue.get(peerId);
    if (!queue || queue.length === 0) return null;
    return queue[queue.length - 1];
  }

  /**
   * Recover session state
   */
  private async recoverSession(peerId: string): Promise<boolean> {
    try {
      // Verify current state
      const isConsistent = await this.verifySessionState(peerId);
      if (!isConsistent) {
        console.warn(`Session state inconsistent for peer ${peerId}, attempting recovery`);
        
        // Request session state from peer
        await this.requestSessionState(peerId);
        
        // Wait for state synchronization
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Verify again after recovery attempt
        return await this.verifySessionState(peerId);
      }
      
      return true;
    } catch (error) {
      console.error(`Failed to recover session for peer ${peerId}:`, error);
      return false;
    }
  }

  /**
   * Request session state from peer
   */
  private async requestSessionState(peerId: string): Promise<void> {
    const message: MessageEnvelope = {
      type: 'control',
      content: {
        action: 'request_session_state',
        timestamp: Date.now()
      },
      from: this.node?.peerId.toString() || '',
      to: peerId,
      timestamp: Date.now(),
      id: crypto.randomUUID()
    };

    await this.sendMessage(peerId, message);
  }

  /**
   * Handle session state request
   */
  private async handleSessionStateRequest(peerId: string): Promise<void> {
    const state = this.sessionStates.get(peerId);
    if (!state) return;

    const message: MessageEnvelope = {
      type: 'control',
      content: {
        action: 'session_state',
        state: {
          sequenceNumber: state.sequenceNumber,
          messageQueueLength: state.messageQueue.length,
          protocolVersion: state.protocolVersion,
          quantumResistant: state.quantumResistant,
          lastKeyRotation: state.lastKeyRotation,
          messageCount: state.messageCount
        }
      },
      from: this.node?.peerId.toString() || '',
      to: peerId,
      timestamp: Date.now(),
      id: crypto.randomUUID()
    };

    await this.sendMessage(peerId, message);
  }

  /**
   * Handle incoming session state
   */
  private async handleSessionState(state: any, from: string): Promise<void> {
    const currentState = this.sessionStates.get(from);
    if (!currentState) return;

    // Update state with received data
    this.updateSessionState(from, {
      sequenceNumber: state.sequenceNumber,
      protocolVersion: state.protocolVersion,
      quantumResistant: state.quantumResistant,
      lastKeyRotation: state.lastKeyRotation,
      messageCount: state.messageCount
    });

    // Verify consistency after update
    const isConsistent = await this.verifySessionState(from);
    if (!isConsistent) {
      console.error(`Session state still inconsistent after update for peer ${from}`);
      this.emit('session:inconsistent', from);
    }
  }

  /**
   * Set up event listeners for libp2p events
   */
  private setupEventListeners(): void {
    if (!this.node) {
      return;
    }

    // Handle peer discovery
    this.node.addEventListener('peer:discovery', (evt) => {
      const peerId = evt.detail.toString();
      this.emit(TransportEvent.PEER_DISCOVERED, peerId);
    });

    // Handle peer connection
    this.node.addEventListener('peer:connect', (evt) => {
      const peerId = evt.detail.toString();
      const peer: Peer = {
        id: peerId,
        address: '', // We'll update this when we get the connection details
        connected: true,
        lastSeen: Date.now()
      };
      this.peers.set(peerId, peer);

      // Update session state
      this.updateSessionState(peerId, {
        connected: true,
        lastSeen: Date.now()
      });

      this.emit(TransportEvent.PEER_CONNECTED, peer);

      // Process any queued messages for this peer
      this.processQueuedMessages(peerId);

      // Request offline messages when a peer connects
      this.requestOfflineMessagesFromPeer(peerId);

      // Check if session needs rotation
      if (this.checkSessionRotation(peerId)) {
        this.emit('session:rotation_needed', peerId);
      }
    });

    // Handle peer disconnection
    this.node.addEventListener('peer:disconnect', (evt) => {
      const peerId = evt.detail.toString();
      this.peers.delete(peerId);

      // Update session state
      this.updateSessionState(peerId, {
        connected: false,
        lastSeen: Date.now()
      });

      this.emit(TransportEvent.PEER_DISCONNECTED, peerId);
    });

    // Handle pubsub messages
    const pubsub = this.node.services.pubsub as PubSub;
    pubsub.addEventListener('message', (evt) => {
      try {
        const data = new TextDecoder().decode(evt.detail.data);
        const message = JSON.parse(data) as MessageEnvelope;

        // Handle control messages
        if (evt.detail.topic.startsWith('control:')) {
          const peerId = evt.detail.topic.replace('control:', '');
          if (this.controlMessageHandler) {
            this.controlMessageHandler(peerId, message);
          }
          return;
        }

        // Handle offline message bundle requests
        if (message.type === 'offline-request' && message.content?.requester) {
          if (this.offlineBundleRequestHandler) {
            this.offlineBundleRequestHandler(message.content.requester);
          }
          return;
        }

        // Update peer's last seen timestamp
        const peer = this.peers.get(message.from);
        if (peer) {
          peer.lastSeen = Date.now();
        }

        // Emit message received event
        this.emit(TransportEvent.MESSAGE_RECEIVED, message);

        // Call topic handlers
        const handlers = this.messageHandlers.get(evt.detail.topic);
        if (handlers) {
          handlers.forEach(handler => handler(message));
        }
      } catch (error) {
        console.error('Failed to handle message:', error);
        this.emit(TransportEvent.ERROR, error);
      }
    });

    // Handle session state requests
    const sessionPubsub = this.node.services.pubsub as PubSub;
    sessionPubsub.addEventListener('message', async (evt) => {
      try {
        const data = new TextDecoder().decode(evt.detail.data);
        const message = JSON.parse(data) as MessageEnvelope;
        
        if (message.type === 'control') {
          const content = message.content as any;
          if (content.action === 'request_session_state') {
            await this.handleSessionStateRequest(message.from);
          } else if (content.action === 'session_state') {
            await this.handleSessionState(content.state, message.from);
          }
        }
      } catch (error) {
        console.error('Failed to handle session state message:', error);
      }
    });

    // Add periodic session state verification
    setInterval(async () => {
      for (const [peerId, peer] of this.peers.entries()) {
        if (peer.connected) {
          const isRecovered = await this.recoverSession(peerId);
          if (!isRecovered) {
            this.emit('session:recovery_failed', peerId);
          }
        }
      }
    }, 5 * 60 * 1000); // Check every 5 minutes
  }

  private async handleIncomingMessage(message: MessageEnvelope, from: string): Promise<void> {
    // Update peer's last seen timestamp
    const peer = this.peers.get(from);
    if (peer) {
      peer.lastSeen = Date.now();
      this.peers.set(from, peer);
    }

    // Update session state
    this.updateSessionState(from, {
      lastSeen: Date.now(),
      sequenceNumber: message.sequenceNumber || 0
    });

    // Emit message received event
    this.emit(TransportEvent.MESSAGE_RECEIVED, {
      peerId: from,
      message
    });

    // Handle offline message requests
    if (message.type === 'control' && message.content?.action === 'request_offline_messages') {
      if (this.offlineBundleRequestHandler) {
        await this.offlineBundleRequestHandler(from);
      }
    }
  }
} 