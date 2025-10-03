/**
 * @file encryption-service.ts
 * @description Implements encryption operations for message content and metadata
 */

import { SecureStorage } from './secure-storage';
import { SessionManager } from './session-manager';
import { HybridQuantumSessionManager } from './hybrid-quantum-session-manager';
import { MetadataProtection } from '../messaging/metadata-protection';
import { KyberX448Hybrid } from './pqc';
import { PostQuantumAuditor } from '../security/post-quantum-auditor';
import { SecurityLevel, normalizeSecurityLevel } from '../core/security-levels';

/**
 * Options for encrypted messages
 */
export interface EncryptionOptions {
  securityLevel: SecurityLevel;
  metadataProtection: boolean;
  includeTimestamp: boolean;
  padToFixedSize: boolean;
  postQuantum: boolean;
}

/**
 * Default encryption options
 */
const DEFAULT_OPTIONS: EncryptionOptions = {
  securityLevel: SecurityLevel.ENHANCED,
  metadataProtection: true,
  includeTimestamp: true,
  padToFixedSize: true,
  postQuantum: true
};

/**
 * Service providing end-to-end encryption capabilities
 */
export class EncryptionService {
  private readonly storage: SecureStorage;
  private readonly sessionManager: SessionManager;
  private readonly hybridSessionManager: HybridQuantumSessionManager;
  private readonly metadataProtection: MetadataProtection;
  private readonly postQuantumCrypto: KyberX448Hybrid;
  private readonly pqAuditor: PostQuantumAuditor;

  constructor(storage?: SecureStorage) {
    this.storage = storage || new SecureStorage();
    this.sessionManager = new SessionManager(this.storage);
    this.hybridSessionManager = new HybridQuantumSessionManager(this.storage);
    this.metadataProtection = new MetadataProtection(this.storage);
    this.postQuantumCrypto = new KyberX448Hybrid();
    this.pqAuditor = new PostQuantumAuditor();
  }

  /**
   * Initialize encryption for a new chat
   * @param chatId Unique identifier for the chat
   * @param participantIds Participants in the chat
   * @param options Encryption options
   */
  async initializeChat(
    chatId: string,
    participantIds: string[],
    options: Partial<EncryptionOptions> = {}
  ): Promise<void> {
    const mergedOptions = { ...DEFAULT_OPTIONS, ...options };
    
    for (const peerId of participantIds) {
      // Check if peer requires post-quantum security
      if (mergedOptions.postQuantum) {
        await this.initializeQuantumSecureSession(chatId, peerId, true);
      } else {
        await this.initializeClassicSession(chatId, peerId, true);
      }
    }
    
    // Log chat initialization with security audit
    console.log(`Chat ${chatId} initialized with security level: ${mergedOptions.securityLevel}`);
    
    // Assess PQ readiness if enabled
    if (mergedOptions.postQuantum) {
      await this.assessPostQuantumImplementation();
    }
  }

  /**
   * Assess the post-quantum implementation quality
   * @private
   */
  private async assessPostQuantumImplementation(): Promise<void> {
    try {
      const auditResult = await this.pqAuditor.verifyImplementationSecurity();
      if (!auditResult.quantumResistant) {
        console.warn('Post-quantum implementation has security issues:', auditResult.issues);
      } else {
        console.log('Post-quantum implementation security assessment passed');
      }
    } catch (error) {
      console.error('Failed to assess post-quantum implementation:', error);
    }
  }

  /**
   * Initialize a standard encryption session
   * @private
   */
  private async initializeClassicSession(
    chatId: string,
    peerId: string,
    isInitiator: boolean
  ): Promise<void> {
    try {
      await this.sessionManager.initializeSession(chatId, peerId, isInitiator);
    } catch (error) {
      console.error('Failed to initialize classic encryption session:', error);
        throw error;
      }
  }

  /**
   * Initialize a quantum-resistant encryption session
   * @private
   */
  private async initializeQuantumSecureSession(
    chatId: string,
    peerId: string,
    isInitiator: boolean
  ): Promise<{
    classicalPublicKey: Uint8Array;
    quantumPublicKey: Uint8Array;
  }> {
    try {
      const keys = await this.hybridSessionManager.initializeSession(chatId, peerId, isInitiator);
      return {
        classicalPublicKey: keys.ourClassicalPublicKey,
        quantumPublicKey: keys.ourQuantumPublicKey
      };
    } catch (error) {
      console.error('Failed to initialize quantum-secure encryption session:', error);
      throw error;
    }
  }

  /**
   * Encrypt a message for a specific chat and recipient
   * @param chatId The chat ID
   * @param recipientId The recipient's ID
   * @param message The message to encrypt
   * @param options Encryption options
   */
  async encryptMessage(
    chatId: string,
    recipientId: string,
    message: Uint8Array,
    options: Partial<EncryptionOptions> = {}
  ): Promise<Uint8Array> {
    const mergedOptions = { ...DEFAULT_OPTIONS, ...options };
    
    // Apply metadata protection if enabled
    let processedMessage = message;
    if (mergedOptions.metadataProtection) {
      processedMessage = await this.protectMetadata(
        message,
        {
          includeTimestamp: mergedOptions.includeTimestamp,
          padToFixedSize: mergedOptions.padToFixedSize
        }
      );
    }
    
    // Apply content encryption based on security level
    try {
      if (mergedOptions.postQuantum && mergedOptions.securityLevel === SecurityLevel.MAXIMUM) {
        // Use hybrid quantum-resistant encryption
        return await this.hybridSessionManager.encryptMessage(
        chatId,
          recipientId,
          processedMessage
        );
      } else {
        // Use classical Double Ratchet encryption
        return await this.sessionManager.encryptMessage(
          chatId,
          recipientId,
          processedMessage
        );
      }
    } catch (error) {
      console.error('Failed to encrypt message:', error);
        throw error;
    }
  }

  /**
   * Decrypt a message from a specific chat and sender
   * @param chatId The chat ID
   * @param senderId The sender's ID
   * @param encryptedMessage The encrypted message
   * @param options Decryption options
   */
  async decryptMessage(
    chatId: string,
    senderId: string,
    encryptedMessage: Uint8Array,
    options: Partial<EncryptionOptions> = {}
  ): Promise<Uint8Array> {
    const mergedOptions = { ...DEFAULT_OPTIONS, ...options };
    
    // Decrypt the message content
    let decryptedMessage: Uint8Array;
    
    try {
      if (mergedOptions.postQuantum && mergedOptions.securityLevel === SecurityLevel.MAXIMUM) {
        // Use hybrid quantum-resistant decryption
        decryptedMessage = await this.hybridSessionManager.decryptMessage(
          chatId,
          senderId,
          encryptedMessage
        );
      } else {
        // Use classical Double Ratchet decryption
        decryptedMessage = await this.sessionManager.decryptMessage(
          chatId,
          senderId,
          encryptedMessage
        );
      }
    } catch (error) {
      console.error('Failed to decrypt message:', error);
      throw error;
      }
      
    // Remove metadata protection if it was applied
    if (mergedOptions.metadataProtection) {
      return await this.unprotectMetadata(decryptedMessage);
    }
    
    return decryptedMessage;
  }

  /**
   * Generate quantum-resistant keys for external exchange
   */
  async generatePostQuantumKeys(): Promise<{
    publicKey: Uint8Array;
    privateKey: Uint8Array;
  }> {
    try {
      const keys = await this.postQuantumCrypto.generate();
      // Combine the hybrid key components into single Uint8Arrays
      const publicKey = new Uint8Array(
        keys.pqcPublicKey.kyberPubKey.length + 
        keys.pqcPublicKey.x448PubKey.length
      );
      publicKey.set(keys.pqcPublicKey.kyberPubKey, 0);
      publicKey.set(keys.pqcPublicKey.x448PubKey, keys.pqcPublicKey.kyberPubKey.length);

      const privateKey = new Uint8Array(
        keys.pqcPrivateKey.kyberPrivKey.length + 
        keys.pqcPrivateKey.x448PrivKey.length
      );
      privateKey.set(keys.pqcPrivateKey.kyberPrivKey, 0);
      privateKey.set(keys.pqcPrivateKey.x448PrivKey, keys.pqcPrivateKey.kyberPrivKey.length);

      return { publicKey, privateKey };
    } catch (error) {
      console.error('Failed to generate post-quantum keys:', error);
      throw error;
    }
  }

  /**
   * Check if a session exists with a peer
   */
  async hasSessionWithPeer(chatId: string, peerId: string, quantum: boolean = false): Promise<boolean> {
    if (quantum) {
      return this.hybridSessionManager.hasSession(chatId, peerId);
    } else {
      return this.sessionManager.hasSession(chatId, peerId);
    }
  }

  /**
   * Verify a session's quantum resistance
   */
  async verifyQuantumResistance(chatId: string, peerId: string): Promise<boolean> {
    // Theoretical quantum resistance test 
    // In a real implementation, this would perform cryptographic validation
    return this.hybridSessionManager.hasSession(chatId, peerId);
  }
  
  /**
   * Get the current security level for a chat
   */
  async getSecurityLevel(chatId: string): Promise<SecurityLevel> {
    // Check if any sessions in this chat are post-quantum
    const participants = await this.getChatParticipants(chatId);
    const quantumSessions = await Promise.all(
      participants.map(peerId => this.hybridSessionManager.hasSession(chatId, peerId))
    );
    
    if (quantumSessions.every(hasSession => hasSession)) {
      return SecurityLevel.MAXIMUM;
    } else if (quantumSessions.some(hasSession => hasSession)) {
      return SecurityLevel.ENHANCED;
    } else {
      return SecurityLevel.ESSENTIAL;
    }
  }

  /**
   * Apply metadata protection to message data
   * @private
   */
  private async protectMetadata(
    message: Uint8Array,
    options: { includeTimestamp: boolean; padToFixedSize: boolean }
  ): Promise<Uint8Array> {
    try {
      // Convert binary message to object format that MetadataProtection understands
      const messageText = new TextDecoder().decode(message);
      
      // Create a message object with security level based on encryption options
      const msgObj = {
        id: crypto.randomUUID(),
        chatId: 'temp',
        senderId: 'sender',
        content: messageText,
        metadata: {
          includeTimestamp: options.includeTimestamp,
          padToFixedSize: options.padToFixedSize,
          timestamp: new Date().toISOString()
        },
        timestamp: new Date().toISOString(),
        securityLevel: SecurityLevel.MAXIMUM as any // Cast to match the SecurityLevel in routing
      };
      
      // Determine appropriate metadata protection options based on security level
      const metadataOptions = {
        encryptTimestamps: options.includeTimestamp,
        padToUniformSize: options.padToFixedSize,
        // Apply full protection for maximum security
        encryptParticipants: true,
        stripMetadata: true,
        addNoiseData: true,
        normalizeTraffic: true,
        timingProtection: true,
        patternProtection: true,
        syntheticTraffic: options.padToFixedSize // Enable synthetic traffic when padding is requested
      };
      
      // Apply metadata protection
      const protectedMsg = await this.metadataProtection.protectMetadata(msgObj, metadataOptions);
      
      // Serialize back to binary
      return new TextEncoder().encode(JSON.stringify(protectedMsg));
    } catch (error) {
      console.error('Failed to protect metadata:', error);
      
      // Instead of returning original message (which would leak metadata),
      // apply minimal protection even on error
      try {
        // Apply basic padding as fallback
        const minimalProtection = {
          id: crypto.randomUUID(),
          content: new TextDecoder().decode(message),
          metadata: {
            protectionApplied: true,
            protectionLevel: SecurityLevel.ESSENTIAL,
            padding: Array.from(crypto.getRandomValues(new Uint8Array(512))) // Minimum padding
          }
        };
        return new TextEncoder().encode(JSON.stringify(minimalProtection));
      } catch (fallbackError) {
        console.error('Fatal error in metadata protection:', fallbackError);
        throw new Error('Unable to protect message metadata');
      }
    }
  }

  /**
   * Remove metadata protection from message data
   * @private
   */
  private async unprotectMetadata(message: Uint8Array): Promise<Uint8Array> {
    try {
      // Parse the message from binary
      const messageStr = new TextDecoder().decode(message);
      let msgObj;
      
      try {
        msgObj = JSON.parse(messageStr);
      } catch (parseError) {
        console.error('Failed to parse protected message:', parseError);
        throw new Error('Invalid message format');
      }
      
      // Validate basic structure
      if (!msgObj || typeof msgObj !== 'object') {
        throw new Error('Invalid message structure');
      }
      
      // Check if protection was applied
      if (!msgObj.metadata || !msgObj.metadata.protectionApplied) {
        // If no protection was applied, just extract content
        return new TextEncoder().encode(msgObj.content || messageStr);
      }
      
      // Unprotect the metadata
      const unprotectedMsg = await this.metadataProtection.unprotectMetadata(msgObj);
      
      // Return the content as binary
      return new TextEncoder().encode(unprotectedMsg.content);
    } catch (error) {
      console.error('Failed to unprotect metadata:', error);
      
      // We cannot safely return the original message as it might contain protected data
      // that we failed to unprotect properly
      throw new Error(`Failed to unprotect message metadata: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
  
  /**
   * Get chat participants
   * @private
   */
  private async getChatParticipants(chatId: string): Promise<string[]> {
    // In a real implementation, this would retrieve participants from a chat database
    // For now, we'll return an empty array
    return [];
  }

  /**
   * Circuit breaker pattern for PQ algorithm fallback
   * Switches to alternate algorithm if primary fails repeatedly
   */
  private async withCircuitBreaker<T>(
    operation: () => Promise<T>,
    fallbackOperation: () => Promise<T>,
    circuitKey: string,
    maxFailures: number = 3
  ): Promise<T> {
    // Get circuit state or initialize new one
    const circuitState = await this.storage.getItem<{ failures: number, open: boolean, lastFailure: number }>(
      `circuit:${circuitKey}`
    ) || { failures: 0, open: false, lastFailure: 0 };
    
    // Check if circuit should be half-open (recovery attempt after timeout)
    const halfOpenTimeout = 5 * 60 * 1000; // 5 minutes
    if (circuitState.open && Date.now() - circuitState.lastFailure > halfOpenTimeout) {
      circuitState.open = false; // Try again with primary
      console.log(`Circuit half-open for ${circuitKey}, trying primary algorithm again`);
    }
    
    // If circuit is open, use fallback immediately
    if (circuitState.open) {
      try {
        console.log(`Circuit open for ${circuitKey}, using fallback algorithm`);
        return await fallbackOperation();
      } catch (fallbackError) {
        console.error(`Fallback operation also failed for ${circuitKey}:`, fallbackError);
        
        // Reset circuit and try primary as last resort
        circuitState.failures = 0;
        circuitState.open = false;
        await this.storage.setItem(`circuit:${circuitKey}`, circuitState);
        
        return operation();
      }
    }
    
    try {
      // Try primary operation
      const result = await operation();
      
      // Reset failures on success
      if (circuitState.failures > 0) {
        circuitState.failures = 0;
        circuitState.open = false;
        await this.storage.setItem(`circuit:${circuitKey}`, circuitState);
      }
      
      return result;
    } catch (error) {
      // Increment failures
      circuitState.failures++;
      circuitState.lastFailure = Date.now();
      
      // Open circuit if max failures reached
      if (circuitState.failures >= maxFailures) {
        circuitState.open = true;
        console.warn(`Circuit breaker opened for ${circuitKey} after ${circuitState.failures} failures`);
      }
      
      // Save state
      await this.storage.setItem(`circuit:${circuitKey}`, circuitState);
      
      // Use fallback and log
      console.log(`Using fallback algorithm for ${circuitKey} after primary failure`);
      return fallbackOperation();
    }
  }

  /**
   * Encrypt a message with circuit breaker protection
   * This wraps the standard encryptMessage with fallback capabilities
   */
  async encryptMessageWithFallback(
    chatId: string,
    recipientId: string,
    message: Uint8Array,
    options: Partial<EncryptionOptions> = {}
  ): Promise<Uint8Array> {
    const mergedOptions = { ...DEFAULT_OPTIONS, ...options };
    
    // Only use circuit breaker if post-quantum mode is enabled
    if (!mergedOptions.postQuantum || mergedOptions.securityLevel !== SecurityLevel.MAXIMUM) {
      return this.encryptMessage(chatId, recipientId, message, options);
    }
    
    const circuitKey = `encrypt:${chatId}:${recipientId}`;
    
    return this.withCircuitBreaker(
      // Primary operation (post-quantum)
      () => this.encryptMessage(chatId, recipientId, message, {
        ...options,
        postQuantum: true,
        securityLevel: SecurityLevel.MAXIMUM
      }),
      
      // Fallback operation (classical)
      () => this.encryptMessage(chatId, recipientId, message, {
        ...options,
        postQuantum: false,
        securityLevel: SecurityLevel.ENHANCED
      }),
      
      circuitKey
    );
  }

  /**
   * Decrypt a message with circuit breaker protection
   * This wraps the standard decryptMessage with fallback capabilities
   */
  async decryptMessageWithFallback(
    chatId: string,
    senderId: string,
    encryptedMessage: Uint8Array,
    options: Partial<EncryptionOptions> = {}
  ): Promise<Uint8Array> {
    const mergedOptions = { ...DEFAULT_OPTIONS, ...options };
    
    // Only use circuit breaker if post-quantum mode is enabled
    if (!mergedOptions.postQuantum || mergedOptions.securityLevel !== SecurityLevel.MAXIMUM) {
      return this.decryptMessage(chatId, senderId, encryptedMessage, options);
    }
    
    const circuitKey = `decrypt:${chatId}:${senderId}`;
    
    return this.withCircuitBreaker(
      // Primary operation (post-quantum)
      () => this.decryptMessage(chatId, senderId, encryptedMessage, {
        ...options,
        postQuantum: true,
        securityLevel: SecurityLevel.MAXIMUM
      }),
      
      // Fallback operation (classical)
      () => this.decryptMessage(chatId, senderId, encryptedMessage, {
        ...options,
        postQuantum: false,
        securityLevel: SecurityLevel.ENHANCED
      }),
      
      circuitKey
    );
  }

  /**
   * Initialize a chat with circuit breaker protection
   */
  async initializeChatWithFallback(
    chatId: string,
    participantIds: string[],
    options: Partial<EncryptionOptions> = {}
  ): Promise<void> {
    const mergedOptions = { ...DEFAULT_OPTIONS, ...options };
    
    // Only use circuit breaker if post-quantum mode is enabled
    if (!mergedOptions.postQuantum || mergedOptions.securityLevel !== SecurityLevel.MAXIMUM) {
      return this.initializeChat(chatId, participantIds, options);
    }

    const circuitKey = `init:${chatId}`;
    
    return this.withCircuitBreaker(
      // Primary operation (post-quantum)
      () => this.initializeChat(chatId, participantIds, {
        ...options,
        postQuantum: true,
        securityLevel: SecurityLevel.MAXIMUM
      }),
      
      // Fallback operation (classical)
      () => this.initializeChat(chatId, participantIds, {
        ...options,
        postQuantum: false,
        securityLevel: SecurityLevel.ENHANCED
      }),
      
      circuitKey
    );
  }
} 