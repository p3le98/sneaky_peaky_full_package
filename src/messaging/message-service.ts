/**
 * @fileoverview Message Service
 * Service for handling secure messaging operations in the application
 */

import { 
  CryptoContext, 
  initCrypto, 
  createSecureSession, 
  isSessionQuantumResistant,
  upgradeSessionToQuantumResistant,
  completePqcSessionUpgrade,
  isQuantumResistanceAvailable
} from '../crypto/init';
import { SecureMessageHandler, MessageType, MessagePriority, MessageError, MessageMetadata, SecureMessage } from './secure-message-handler';
import { SessionMigrationManager, MigrationReason, MigrationParameters } from './session-migration-manager';
import { QuantumResistantProvider } from '../crypto/providers';
import { PqcKeyPair } from '../crypto/providers/crypto-provider';
import { KeyManager, KeyType } from '../crypto/key-manager';
import { OfflineMessageQueue, StoredMessage } from './offline/offline-message-queue';
import { ReputationSystem } from '../../js/anti-abuse/reputation-system';
import { VerifiableCredential } from '../identity/did-manager';
import { IssuedVcStore } from '../identity/issued-vc-store';
import { OfflineSyncMessageType, PqcKeyExchangeMessageType } from './message-types';
import { P2PTransport } from '../transport/p2p-transport';
import { TransportAdapter } from '../transport/transport-adapter';
import { SecurityLevel, Protocol } from '../types/message-types';
import { Message } from './message-types';
import { PersistenceManager } from '../storage/persistence-manager';
import { MessageCache } from './message-cache';
import { SecureStorage } from '../crypto/secure-storage';
import { EventEmitter } from 'events';
import { CryptoError } from '../crypto/errors';
import { SessionManager } from './session-manager';
import { ProtocolNegotiation } from './protocol-negotiation';
import { OfflineQueueHandler } from './offline-queue-handler';
import { MessageDispatcher } from './message-dispatcher';
import { v4 as uuidv4 } from 'uuid';

/**
 * Protocol capabilities interface for negotiation
 */
export interface ProtocolCapabilities {
  supportsQuantumResistance: boolean;
  supportsOutOfOrderMessages: boolean;
  supportsHeaderEncryption: boolean;
  maxMessageSize: number;
  protocolVersion: string;
  supportedExtensions?: string[]; // Additional protocol extensions
}

/**
 * Negotiated parameters result
 */
export interface NegotiatedParameters {
  requireQuantumResistance: boolean;
  useHeaderEncryption: boolean;
  allowOutOfOrderMessages: boolean;
  maxMessageSize: number;
  protocolVersion: string;
  agreedExtensions: string[];
}

/**
 * Negotiation state tracking
 */
export interface NegotiationState {
  chatId: string;
  peerId: string;
  initiated: number; // timestamp
  completed: number | null;
  localCapabilities: ProtocolCapabilities;
  peerCapabilities: ProtocolCapabilities | null;
  negotiatedParameters: NegotiatedParameters | null;
  attempts: number;
  status: 'pending' | 'completed' | 'failed';
  error?: string;
}

export type AutoNegotiateStatus = 
  | { status: 'established'; pqc?: boolean } 
  | { status: 'pending_peer_action'; pqc?: boolean; message?: string } 
  | { status: 'negotiating'; message?: string }
  | { status: 'failed'; error: string };

interface SessionState {
  chatId: string;
  peerId: string;
  status: 'establishing' | 'established' | 'failed';
  securityLevel: SecurityLevel;
  isQuantumResistant: boolean;
  establishedAt: number;
  lastActivity: number;
  error?: string;
}

interface NotificationCallback {
  (notification: {
    type: string;
    data: any;
    timestamp: number;
  }): void;
}

export interface MessageServiceEvents {
  notification: [{
    type: string;
    message: string;
    data?: unknown;
  }];
  sessionChanged: [{
    chatId: string;
    peerId: string;
    status: 'establishing' | 'established' | 'failed';
    securityLevel?: SecurityLevel;
  }];
  messageReceived: [{
    id: string;
    content: any;
    senderId: string;
    timestamp: number;
  }];
  deliveryAcknowledged: [{
    messageId: string;
    recipientId: string;
  }];
  initializationComplete: [{
    requireQuantumResistance: boolean;
    useHardwareSecurity: boolean;
  }];
  sessionEstablished: [{
    chatId: string;
    peerId: string;
    securityLevel: SecurityLevel;
  }];
  sessionFailed: [{
    chatId: string;
    peerId: string;
    error: Error;
  }];
  offlineQueueSynced: [{
    count: number;
  }];
  error: [{
    type: string;
    error: unknown;
  }];
}

/**
 * MessageService handles secure message sending, receiving, and session management.
 * It coordinates between various components:
 * - SessionManager: Handles secure session establishment and management
 * - MessageDispatcher: Handles message delivery and acknowledgments
 * - ProtocolNegotiation: Handles protocol version and capability negotiation
 * - OfflineQueueHandler: Handles offline message queuing and synchronization
 * 
 * The service emits events for various state changes and errors, allowing
 * higher-level components to react appropriately.
 */
export class MessageService extends EventEmitter {
  private initialized = false;
  private crypto: CryptoContext;
  private sessionManager: SessionManager;
  private messageDispatcher: MessageDispatcher;
  private protocolNegotiation: ProtocolNegotiation;
  private offlineQueueHandler: OfflineQueueHandler;
  private userId: string;
  private reputationSystem: ReputationSystem;
  private issuedVcStore: IssuedVcStore;

  constructor(
    userId: string,
    crypto: CryptoContext,
    reputationSystem: ReputationSystem,
    issuedVcStore: IssuedVcStore,
    sessionManager: SessionManager,
    messageDispatcher: MessageDispatcher,
    protocolNegotiation: ProtocolNegotiation,
    offlineQueueHandler: OfflineQueueHandler
  ) {
    super();
    this.userId = userId;
    this.crypto = crypto;
    this.reputationSystem = reputationSystem;
    this.issuedVcStore = issuedVcStore;
    this.sessionManager = sessionManager;
    this.messageDispatcher = messageDispatcher;
    this.protocolNegotiation = protocolNegotiation;
    this.offlineQueueHandler = offlineQueueHandler;

    // Set up event listeners
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    this.sessionManager.on('sessionState', (state) => {
      this.emit('sessionState', state);
    });

    this.messageDispatcher.on('messageDispatched', (data) => {
      this.emit('notification', {
        type: 'messageDispatched',
        data,
        timestamp: Date.now()
      });
    });

    this.offlineQueueHandler.on('messageQueued', (data) => {
      this.emit('notification', {
        type: 'messageQueued',
        data,
        timestamp: Date.now()
      });
    });
  }

  /**
   * Initializes the MessageService and its components.
   * This method is idempotent - calling it multiple times has no effect.
   * 
   * @param options - Initialization options
   * @param options.requireQuantumResistance - Whether to require quantum-resistant encryption
   * @param options.useHardwareSecurity - Whether to use hardware security features
   */
  async initialize(options: { 
    requireQuantumResistance?: boolean;
    useHardwareSecurity?: boolean;
  } = {}): Promise<void> {
    if (this.initialized) {
      console.log('MessageService already initialized');
      return;
    }

    try {
      // Initialize components
      await this.sessionManager.initialize(options);
      await this.protocolNegotiation.initialize();
      await this.offlineQueueHandler.initialize();

      this.initialized = true;
      this.emit('initializationComplete', {
        requireQuantumResistance: options.requireQuantumResistance ?? false,
        useHardwareSecurity: options.useHardwareSecurity ?? false
      });
    } catch (error) {
      this.emit('error', {
        type: 'initialization',
        error
      });
      throw error;
    }
  }

  /**
   * Sends a secure message to a recipient.
   * Requires an established session with the recipient.
   * 
   * @param chatId - The chat ID
   * @param recipientId - The recipient's ID
   * @param text - The message text to send
   * @param priority - Message priority (default: NORMAL)
   * @param options - Additional options
   * @returns The message ID
   * @throws Error if no established session exists
   */
  async sendMessage(
    chatId: string,
    recipientId: string,
    text: string,
    priority: MessagePriority = MessagePriority.NORMAL,
    options: { selfDestruct?: boolean, destructionTimeMs?: number } = {}
  ): Promise<string> {
    this.ensureInitialized();

    try {
      // Check session state
      const sessionState = this.sessionManager.getSessionState(chatId, recipientId);
      if (!sessionState || sessionState.status !== 'established') {
        throw new Error('No established session with recipient');
      }

      // Encrypt message
      const encryptedContent = await (this.crypto as any).encryptMessage(
        text,
        recipientId,
        sessionState.securityLevel
      );

      // Create secure message
      const secureMessage = {
        id: uuidv4(),
        encryptedContent,
        metadata: {
          securityLevel: sessionState.securityLevel,
          priority,
          timestamp: Date.now(),
          ...options
        }
      };

      // Dispatch message
      await this.messageDispatcher.dispatchSecureMessage(recipientId, secureMessage);

      return secureMessage.id;
    } catch (error) {
      this.emit('error', {
        type: 'sendMessage',
        error
      });
      throw error;
    }
  }

  /**
   * Receives and decrypts a secure message.
   * Requires an established session with the sender.
   * 
   * @param chatId - The chat ID
   * @param senderId - The sender's ID
   * @param encryptedData - The encrypted message data
   * @param metadata - Message metadata including security level
   * @returns The decrypted message content
   * @throws Error if no established session exists
   */
  async receiveMessage(
    chatId: string,
    senderId: string,
    encryptedData: Uint8Array,
    metadata: { securityLevel: SecurityLevel }
  ): Promise<any> {
    this.ensureInitialized();

    try {
      // Check session state
      const sessionState = this.sessionManager.getSessionState(chatId, senderId);
      if (!sessionState || sessionState.status !== 'established') {
        throw new Error('No established session with sender');
      }

      // Decrypt message
      const decryptedContent = await (this.crypto as any).decryptMessage(
        encryptedData,
        senderId,
        metadata.securityLevel
      );

      // Emit message received event
      this.emit('messageReceived', {
        id: uuidv4(), // Generate new ID for received message
        content: decryptedContent,
        senderId,
        timestamp: Date.now()
      });

      return decryptedContent;
    } catch (error) {
      this.emit('error', {
        type: 'receiveMessage',
        error
      });
      throw error;
    }
  }

  /**
   * Negotiates protocol capabilities with a peer.
   * This is a placeholder that should be implemented by the transport layer.
   * 
   * @param chatId - The chat ID
   * @param peerId - The peer's ID
   * @returns Whether negotiation was successful
   * @throws Error if peer capabilities cannot be retrieved
   */
  async negotiateProtocol(chatId: string, peerId: string): Promise<boolean> {
    this.ensureInitialized();

    try {
      const localCapabilities = this.protocolNegotiation.getLocalCapabilities();
      const peerCapabilities = await this.getPeerCapabilities(peerId);
      
      if (!peerCapabilities) {
        throw new Error('Failed to get peer capabilities');
      }

      const negotiatedParams = this.protocolNegotiation.negotiateCapabilities(
        localCapabilities,
        peerCapabilities
      );

      const success = await this.sessionManager.startSecureSession(
        chatId,
        peerId,
        true,
        negotiatedParams
      );

      if (success) {
        this.emit('sessionEstablished', {
          chatId,
          peerId,
          securityLevel: negotiatedParams.requireQuantumResistance ? SecurityLevel.MAXIMUM : SecurityLevel.STANDARD
        });
      }

      return success;
    } catch (error) {
      this.emit('sessionFailed', {
        chatId,
        peerId,
        error: error as Error
      });
      throw error;
    }
  }

  async isSessionQuantumResistant(chatId: string, peerId: string): Promise<boolean> {
    this.ensureInitialized();
    return this.sessionManager.isSessionQuantumResistant(chatId, peerId);
  }

  async upgradeSessionSecurity(chatId: string, peerId: string): Promise<boolean> {
    this.ensureInitialized();
    return this.sessionManager.upgradeSessionSecurity(chatId, peerId);
  }

  async syncOfflineMessages(): Promise<void> {
    this.ensureInitialized();
    await this.offlineQueueHandler.syncOutgoingOfflineMessages();
  }

  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('MessageService not initialized');
    }
  }

  /**
   * Gets peer capabilities. This is a placeholder that should be implemented
   * by the transport layer to retrieve peer capabilities.
   * 
   * @param peerId - The peer's ID
   * @returns The peer's capabilities or null if not available
   */
  private async getPeerCapabilities(peerId: string): Promise<any> {
    // Implementation to get peer capabilities
    // This should be overridden by the transport layer
    return null;
  }
} 