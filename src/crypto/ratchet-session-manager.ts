import { DoubleRatchet } from './double-ratchet';
import { SecureStorage } from './secure-storage';
import { CryptoProvider, createOptimalProviderAsync } from './providers';
import { KeyManager, KeyType } from './key-manager';
import { ProtocolVersionManager, ProtocolFeature, CURRENT_PROTOCOL_VERSION } from './protocol-version';

// Constants for storage keys
const SESSION_DATA_PREFIX = 'session-data:';
const SESSION_INFO_PREFIX = 'session-info:';

/**
 * Session information
 */
interface SessionInfo {
  chatId: string;
  peerId: string;
  sessionKey: string;
  createdAt: number;
  lastUsed: number;
  quantumResistant: boolean;
  hardwareSecured: boolean;
  // PQC metadata (privacy-minimal)
  localPqcPublicKeyId?: string;
  peerPqcPublicKeyId?: string;
  kemCiphertext?: string; // base64-encoded, only for initiator if needed
  pqcAlgorithm?: string;
}

/**
 * Enhanced Double Ratchet Session Manager
 * Manages Double Ratchet sessions for secure messaging with support for
 * multiple crypto providers, key management, and session backup
 */
export class RatchetSessionManager {
  private readonly storage: SecureStorage;
  private readonly keyManager: KeyManager;
  private cryptoProvider: CryptoProvider;
  private readonly sessions: Map<string, DoubleRatchet> = new Map();
  private readonly sessionInfo: Map<string, SessionInfo> = new Map();
  
  // Maps to store handles for storage keys
  private readonly sessionHandles: Map<string, string> = new Map();
  private readonly infoHandles: Map<string, string> = new Map();
  
  // Add initialization state
  private initialized: boolean = false;

  constructor(
    storage: SecureStorage,
    keyManager: KeyManager,
    cryptoProvider?: CryptoProvider
  ) {
    this.storage = storage;
    this.keyManager = keyManager;
    this.cryptoProvider = cryptoProvider as CryptoProvider; // Will be set during initialization if not provided
  }
  
  /**
   * Initialize the session manager
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;
    
    if (!this.cryptoProvider) {
      this.cryptoProvider = await createOptimalProviderAsync(this.storage);
    }
    
    this.initialized = true;
  }

  /**
   * Initialize a new session with optional quantum resistance
   */
  async initializeSession(
    chatId: string,
    peerId: string,
    isInitiator: boolean,
    options: {
      sharedSecret?: Uint8Array;
      peerRatchetKey?: Uint8Array;
      requireQuantumResistance?: boolean;
      hardwareSecured?: boolean;
      // PQC metadata
      localPqcPublicKeyId?: string;
      peerPqcPublicKeyId?: string;
      kemCiphertext?: Uint8Array;
      pqcAlgorithm?: string;
    } = {}
  ): Promise<void> {
    // Ensure manager is initialized
    if (!this.initialized) await this.initialize();
    
    const sessionKey = `${chatId}:${peerId}`;
    
    // Check for existing session and warn if PQC key IDs differ
    if (this.sessionInfo.has(sessionKey)) {
      const existing = this.sessionInfo.get(sessionKey)!;
      if (options.requireQuantumResistance) {
        if (existing.localPqcPublicKeyId && options.localPqcPublicKeyId && existing.localPqcPublicKeyId !== options.localPqcPublicKeyId) {
          console.warn('[SECURITY WARNING] Your PQC public key has changed for this session. This may indicate a key rotation or a security event.');
        }
        if (existing.peerPqcPublicKeyId && options.peerPqcPublicKeyId && existing.peerPqcPublicKeyId !== options.peerPqcPublicKeyId) {
          console.warn('[SECURITY WARNING] The peer\'s PQC public key has changed for this session. This may indicate the peer rotated their key or a security event.');
        }
      }
    }
    if (this.sessions.has(sessionKey)) {
      throw new Error('Session already exists');
    }

    // Create a provider based on security requirements
    let provider = this.cryptoProvider;
    if (options.requireQuantumResistance || options.hardwareSecured) {
      provider = await createOptimalProviderAsync(
        this.storage, 
        options.requireQuantumResistance
      );
    }

    // Create a new ratchet instance
    const ratchet = new DoubleRatchet(this.storage, provider, this.keyManager);
    
    // Initialize based on role
    if (isInitiator) {
      if (!options.sharedSecret) {
        throw new Error('Initiator requires a shared secret');
      }
      await ratchet.initializeAsInitiator(options.sharedSecret);
    } else {
      if (!options.sharedSecret || !options.peerRatchetKey) {
        throw new Error('Responder requires both shared secret and peer ratchet key');
      }
      await ratchet.initializeAsResponder(options.peerRatchetKey, options.sharedSecret);
    }

    // Store the session
    this.sessions.set(sessionKey, ratchet);
    
    // Create session info
    const info: SessionInfo = {
      chatId,
      peerId,
      sessionKey,
      createdAt: Date.now(),
      lastUsed: Date.now(),
      quantumResistant: !!options.requireQuantumResistance,
      hardwareSecured: !!options.hardwareSecured,
      localPqcPublicKeyId: options.localPqcPublicKeyId,
      peerPqcPublicKeyId: options.peerPqcPublicKeyId,
      kemCiphertext: options.kemCiphertext ? Buffer.from(options.kemCiphertext).toString('base64') : undefined,
      pqcAlgorithm: options.pqcAlgorithm
    };
    this.sessionInfo.set(sessionKey, info);
    
    // Store session state
    const sessionState = await ratchet.exportSession();
    const sessionHandle = await this.storage.storeKey(sessionState);
    this.sessionHandles.set(sessionKey, sessionHandle);
    
    // Store session info separately
    const infoBytes = new TextEncoder().encode(JSON.stringify(info));
    const infoHandle = await this.storage.storeKey(infoBytes);
    this.infoHandles.set(sessionKey, infoHandle);
  }

  /**
   * Check if a session exists
   */
  async hasSession(chatId: string, peerId: string): Promise<boolean> {
    // Ensure manager is initialized
    if (!this.initialized) await this.initialize();
    
    const sessionKey = `${chatId}:${peerId}`;
    return this.sessions.has(sessionKey);
  }

  /**
   * Get an existing session
   */
  async getSession(chatId: string, peerId: string): Promise<DoubleRatchet> {
    // Ensure manager is initialized
    if (!this.initialized) await this.initialize();
    
    const sessionKey = `${chatId}:${peerId}`;
    const session = this.sessions.get(sessionKey);
    
    if (!session) {
      throw new Error('Session not found');
    }
    
    // Update last used time
    if (this.sessionInfo.has(sessionKey)) {
      const info = this.sessionInfo.get(sessionKey)!;
      info.lastUsed = Date.now();
      this.sessionInfo.set(sessionKey, info);
    }
    
    return session;
  }

  /**
   * Restore a session from stored state
   */
  async restoreSession(
    chatId: string,
    peerId: string,
    encryptedSessionState: Uint8Array,
    sharedSecret: Uint8Array,
    options: {
      requireQuantumResistance?: boolean;
      hardwareSecured?: boolean;
      // PQC metadata
      localPqcPublicKeyId?: string;
      peerPqcPublicKeyId?: string;
      kemCiphertext?: Uint8Array;
      pqcAlgorithm?: string;
    } = {}
  ): Promise<void> {
    // Ensure manager is initialized
    if (!this.initialized) await this.initialize();
    
    const sessionKey = `${chatId}:${peerId}`;
    
    if (this.sessions.has(sessionKey)) {
      throw new Error('Session already exists');
    }

    // Create a provider based on security requirements
    let provider = this.cryptoProvider;
    if (options.requireQuantumResistance || options.hardwareSecured) {
      provider = await createOptimalProviderAsync(
        this.storage, 
        options.requireQuantumResistance
      );
    }

    // Create and initialize ratchet
    const ratchet = new DoubleRatchet(this.storage, provider, this.keyManager);
    await ratchet.importSession(encryptedSessionState, sharedSecret);
    
    // Store session
    this.sessions.set(sessionKey, ratchet);
    
    // Store the session state
    const sessionState = await ratchet.exportSession();
    const sessionHandle = await this.storage.storeKey(sessionState);
    this.sessionHandles.set(sessionKey, sessionHandle);
    
    // Try to create session info if it doesn't exist yet
    if (!this.sessionInfo.has(sessionKey)) {
      // Create basic info
      const info: SessionInfo = {
        chatId,
        peerId,
        sessionKey,
        createdAt: Date.now(),
        lastUsed: Date.now(),
        quantumResistant: !!options.requireQuantumResistance,
        hardwareSecured: !!options.hardwareSecured,
        localPqcPublicKeyId: options.localPqcPublicKeyId,
        peerPqcPublicKeyId: options.peerPqcPublicKeyId,
        kemCiphertext: options.kemCiphertext ? Buffer.from(options.kemCiphertext).toString('base64') : undefined,
        pqcAlgorithm: options.pqcAlgorithm
      };
      this.sessionInfo.set(sessionKey, info);
      
      // Store session info
      const infoBytes = new TextEncoder().encode(JSON.stringify(info));
      const infoHandle = await this.storage.storeKey(infoBytes);
      this.infoHandles.set(sessionKey, infoHandle);
    }
  }

  /**
   * Delete a session
   */
  async deleteSession(chatId: string, peerId: string): Promise<void> {
    // Ensure manager is initialized
    if (!this.initialized) await this.initialize();
    
    const sessionKey = `${chatId}:${peerId}`;
    
    // Delete from storage if we have handles
    if (this.sessionHandles.has(sessionKey)) {
      await this.storage.deleteKey(this.sessionHandles.get(sessionKey)!);
      this.sessionHandles.delete(sessionKey);
    }
    
    if (this.infoHandles.has(sessionKey)) {
      await this.storage.deleteKey(this.infoHandles.get(sessionKey)!);
      this.infoHandles.delete(sessionKey);
    }
    
    // Remove from memory
    this.sessions.delete(sessionKey);
    this.sessionInfo.delete(sessionKey);
  }

  /**
   * Encrypt a message using the session
   */
  async encryptMessage(
    chatId: string,
    peerId: string,
    message: Uint8Array
  ): Promise<Uint8Array> {
    // Ensure manager is initialized
    if (!this.initialized) await this.initialize();
    
    const session = await this.getSession(chatId, peerId);
    const encrypted = await session.encrypt(message);
    
    // Update session state in storage after encryption
    await this.updateSessionState(chatId, peerId);
    
    return encrypted;
  }

  /**
   * Decrypt a message using the session
   */
  async decryptMessage(
    chatId: string,
    peerId: string,
    encryptedMessage: Uint8Array
  ): Promise<Uint8Array> {
    // Ensure manager is initialized
    if (!this.initialized) await this.initialize();
    
    const session = await this.getSession(chatId, peerId);
    const decrypted = await session.decrypt(encryptedMessage);
    
    // Update session state in storage after decryption
    await this.updateSessionState(chatId, peerId);
    
    return decrypted;
  }

  /**
   * Update session state in storage
   */
  private async updateSessionState(chatId: string, peerId: string): Promise<void> {
    const sessionKey = `${chatId}:${peerId}`;
    const session = this.sessions.get(sessionKey);
    
    if (!session) {
      throw new Error('Session not found');
    }
    
    // Get the current state
    const sessionState = await session.exportSession();
    
    // Delete old handle if it exists
    if (this.sessionHandles.has(sessionKey)) {
      await this.storage.deleteKey(this.sessionHandles.get(sessionKey)!);
    }
    
    // Store new state
    const sessionHandle = await this.storage.storeKey(sessionState);
    this.sessionHandles.set(sessionKey, sessionHandle);
    
    // Update session info
    if (this.sessionInfo.has(sessionKey)) {
      const info = this.sessionInfo.get(sessionKey)!;
      info.lastUsed = Date.now();
      
      // Delete old handle if it exists
      if (this.infoHandles.has(sessionKey)) {
        await this.storage.deleteKey(this.infoHandles.get(sessionKey)!);
      }
      
      // Store updated info
      const infoBytes = new TextEncoder().encode(JSON.stringify(info));
      const infoHandle = await this.storage.storeKey(infoBytes);
      this.infoHandles.set(sessionKey, infoHandle);
    }
  }

  /**
   * Get binary session state
   */
  async getSessionState(chatId: string, peerId: string): Promise<Uint8Array> {
    // Ensure manager is initialized
    if (!this.initialized) await this.initialize();
    
    const session = await this.getSession(chatId, peerId);
    return session.exportSession();
  }

  /**
   * List all active sessions
   */
  async listSessions(): Promise<SessionInfo[]> {
    // Ensure manager is initialized
    if (!this.initialized) await this.initialize();
    
    return Array.from(this.sessionInfo.values());
  }
} 