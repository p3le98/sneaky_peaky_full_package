/**
 * @fileoverview Secure Message Handler
 * Handles secure message encryption/decryption using the Double Ratchet protocol
 * 
 * Style Rule: All catch blocks must check type before accessing .message
 * This ensures type safety and proper error handling throughout the codebase.
 */

import { EventEmitter } from 'events';
import { CryptoContext } from '../crypto/crypto-context';
import { SecurityLevel, Protocol } from '../types/message-types';
import { SessionManager } from './session-manager';
import { ProtocolNegotiation } from './protocol-negotiation';
import { OfflineQueueHandler } from './offline-queue-handler';
import { MessageDispatcher } from './message-dispatcher';
import { P2PTransport } from '../transport/p2p-transport';
import { TransportAdapter } from '../transport/transport-adapter';
import { PersistenceManager } from '../storage/persistence-manager';

// Message types for different content
export enum MessageType {
  TEXT = 1,
  IMAGE = 2,
  FILE = 3,
  AUDIO = 4,
  VIDEO = 5,
  KEY_EXCHANGE = 6,
  SESSION_UPDATE = 7,
  DELIVERY_RECEIPT = 8,
  READ_RECEIPT = 9,
  PROTOCOL_NEGOTIATION = 10,
  SESSION_MIGRATION_INIT = 11,
  SESSION_MIGRATION_ACCEPT = 12,
  SESSION_MIGRATION_COMPLETE = 13,
  SESSION_MIGRATION_REJECT = 14,
  SESSION_BACKUP = 15,
  SESSION_RESTORE = 16,

  // PQC KEM Data Exchange Messages
  PQC_SESSION_INIT_KEM = 17, // KEM ciphertext for initial PQC session establishment
  PQC_UPGRADE_KEM = 18,      // KEM ciphertext for upgrading a session to PQC
  VERIFIABLE_CREDENTIAL = 19 // For sending Verifiable Credentials
}

// Message priority levels
export enum MessagePriority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
  URGENT = 'urgent'
}

// Message metadata
export interface MessageMetadata {
  type: MessageType;
  timestamp: number;
  sender: string;
  priority: MessagePriority;
  contentType?: string;
  fileName?: string;
  fileSize?: number;
  customData?: Record<string, any>;
  chatId: string;
  securityLevel: SecurityLevel;
  requiresQuantumResistance?: boolean;
  useHeaderEncryption?: boolean;
  allowOutOfOrderMessages?: boolean;
  transportInfo?: {
    protocol: Protocol;
    hops?: number;
  };
  ttl?: number;
}

// Secure message format
export interface SecureMessage {
  id: string;
  encryptedContent: Uint8Array;
  metadata: {
    securityLevel: SecurityLevel;
    transportInfo?: {
      protocol: Protocol;
    };
    priority: MessagePriority;
    timestamp: number;
    [key: string]: any;
  };
}

/**
 * Protocol capabilities for negotiation between peers
 */
export interface ProtocolCapabilities {
  supportsQuantumResistance: boolean;
  supportsOutOfOrderMessages: boolean;
  supportsHeaderEncryption: boolean;
  maxMessageSize: number;
  protocolVersion: string;
  extensions?: string[];
}

// Handling errors
export class MessageError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly recoverable: boolean = false
  ) {
    super(message);
    this.name = 'MessageError';
  }
}

export class SecureMessageHandler extends EventEmitter {
  private crypto: CryptoContext;
  private sessionManager: SessionManager;
  private protocolNegotiation: ProtocolNegotiation;
  private offlineQueueHandler: OfflineQueueHandler;
  private messageDispatcher: MessageDispatcher;
  private transport?: P2PTransport;
  private transportAdapter?: TransportAdapter;
  private persistenceManager?: PersistenceManager;

  constructor(
    crypto: CryptoContext,
    transport?: P2PTransport,
    transportAdapter?: TransportAdapter,
    persistenceManager?: PersistenceManager
  ) {
    super();
    this.crypto = crypto;
    this.transport = transport;
    this.transportAdapter = transportAdapter;
    this.persistenceManager = persistenceManager;

    // Initialize components
    this.sessionManager = new SessionManager(crypto);
    this.protocolNegotiation = new ProtocolNegotiation();
    this.offlineQueueHandler = new OfflineQueueHandler(persistenceManager);
    this.messageDispatcher = new MessageDispatcher(
      this.offlineQueueHandler,
      transport,
      transportAdapter
    );

    // Set up event listeners
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    this.sessionManager.on('sessionState', (state) => {
      this.emit('sessionState', state);
    });

    this.messageDispatcher.on('messageDispatched', (data) => {
      this.emit('messageDispatched', data);
    });
  }

  async sendMessage(
    recipientId: string,
    content: string | Uint8Array,
    priority: MessagePriority = MessagePriority.NORMAL,
    securityLevel: SecurityLevel = SecurityLevel.STANDARD
  ): Promise<string> {
    // Check session state
    const sessionState = this.sessionManager.getSessionState(recipientId, recipientId);
    if (!sessionState || sessionState.status !== 'established') {
      throw new Error('No established session with recipient');
    }

    // Encrypt message
    const encryptedContent = await this.crypto.encryptMessage(
      content,
      recipientId,
      securityLevel
    );

    // Create secure message
    const secureMessage: SecureMessage = {
      id: crypto.randomUUID(),
      encryptedContent,
      metadata: {
        securityLevel,
        priority,
        timestamp: Date.now()
      }
    };

    // Dispatch message
    await this.messageDispatcher.dispatchSecureMessage(recipientId, secureMessage);

    return secureMessage.id;
  }

  async receiveMessage(
    senderId: string,
    encryptedMessage: Uint8Array,
    metadata: any
  ): Promise<any> {
    // Check session state
    const sessionState = this.sessionManager.getSessionState(senderId, senderId);
    if (!sessionState || sessionState.status !== 'established') {
      throw new Error('No established session with sender');
    }

    // Decrypt message
    const decryptedContent = await this.crypto.decryptMessage(
      encryptedMessage,
      senderId,
      metadata.securityLevel
    );

    return decryptedContent;
  }

  async negotiateProtocol(peerId: string): Promise<boolean> {
    const localCapabilities = await this.protocolNegotiation.getLocalCapabilities();
    const peerCapabilities = await this.getPeerCapabilities(peerId);
    
    if (!peerCapabilities) {
      throw new Error('Failed to get peer capabilities');
    }

    const negotiatedParams = this.protocolNegotiation.negotiateCapabilities(
      localCapabilities,
      peerCapabilities
    );

    return this.sessionManager.startSecureSession(
      peerId,
      peerId,
      true,
      negotiatedParams
    );
  }

  private async getPeerCapabilities(peerId: string): Promise<any> {
    // Implementation to get peer capabilities
    // This would typically involve sending a capabilities request
    // and waiting for a response
    throw new Error('Not implemented');
  }

  async isSessionQuantumResistant(peerId: string): Promise<boolean> {
    return this.sessionManager.isSessionQuantumResistant(peerId, peerId);
  }

  async upgradeSessionSecurity(peerId: string): Promise<boolean> {
    return this.sessionManager.upgradeSessionSecurity(peerId, peerId);
  }

  async syncOfflineMessages(): Promise<void> {
    await this.offlineQueueHandler.syncOutgoingOfflineMessages();
  }
} 