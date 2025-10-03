import { RatchetSessionManager } from './ratchet-session-manager';
import { SecureStorage } from './secure-storage';
import { X25519 } from './x25519';

/**
 * Custom error types for encryption operations
 */
export class SessionError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly chatId: string,
    public readonly peerId: string
  ) {
    super(message);
    this.name = 'SessionError';
  }
}

export class KeyExchangeError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly chatId: string,
    public readonly peerId: string
  ) {
    super(message);
    this.name = 'KeyExchangeError';
  }
}

/**
 * Manages encryption sessions and handles errors
 */
export class SessionManager {
  private readonly ratchetManager: RatchetSessionManager;
  private readonly x25519: X25519;
  private readonly storage: SecureStorage;
  private readonly sessionRecoveryAttempts: Map<string, number> = new Map();
  private readonly MAX_RECOVERY_ATTEMPTS = 3;

  constructor(storage: SecureStorage) {
    this.storage = storage;
    this.x25519 = new X25519();
    this.ratchetManager = new RatchetSessionManager(storage);
  }

  /**
   * Initialize a new chat session
   */
  async initializeSession(
    chatId: string,
    peerId: string,
    isInitiator: boolean,
    peerPublicKey?: Uint8Array
  ): Promise<void> {
    try {
      // Generate our key pair if we don't have one
      const { publicKey, privateKey } = await this.x25519.generateKeyPair();
      
      // Store our private key
      const keyHandle = await this.storage.storeKey(privateKey);
      
      if (isInitiator && peerPublicKey) {
        // We're initiating and have peer's public key
        const sharedSecret = await this.x25519.getSharedSecret(privateKey, peerPublicKey);
        await this.ratchetManager.initializeSession(chatId, peerId, true, sharedSecret);
      } else if (!isInitiator) {
        // We're the responder, wait for initiator's public key
        await this.ratchetManager.initializeSession(chatId, peerId, false);
      } else {
        throw new KeyExchangeError(
          'Missing peer public key for initiator',
          'MISSING_PEER_KEY',
          chatId,
          peerId
        );
      }
    } catch (error) {
      if (error instanceof KeyExchangeError) {
        throw error;
      }
      throw new SessionError(
        `Failed to initialize session: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'INIT_FAILED',
        chatId,
        peerId
      );
    }
  }

  /**
   * Check if a session exists
   */
  async hasSession(chatId: string, peerId: string): Promise<boolean> {
    return this.ratchetManager.hasSession(chatId, peerId);
  }

  /**
   * Attempt to recover a failed session
   */
  async recoverSession(chatId: string, peerId: string): Promise<void> {
    const sessionKey = `${chatId}:${peerId}`;
    const attempts = this.sessionRecoveryAttempts.get(sessionKey) || 0;

    if (attempts >= this.MAX_RECOVERY_ATTEMPTS) {
      throw new SessionError(
        'Max recovery attempts exceeded',
        'MAX_RECOVERY_ATTEMPTS',
        chatId,
        peerId
      );
    }

    try {
      // Increment recovery attempts
      this.sessionRecoveryAttempts.set(sessionKey, attempts + 1);

      // Check if we have stored session data
      const sessionData = await this.storage.retrieveKey(`session:${sessionKey}`);
      if (!sessionData) {
        throw new SessionError(
          'No session data found for recovery',
          'NO_SESSION_DATA',
          chatId,
          peerId
        );
      }

      // Attempt to restore session
      await this.ratchetManager.restoreSession(chatId, peerId, sessionData);

      // Reset recovery attempts on success
      this.sessionRecoveryAttempts.delete(sessionKey);
    } catch (error) {
      throw new SessionError(
        `Session recovery failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'RECOVERY_FAILED',
        chatId,
        peerId
      );
    }
  }

  /**
   * Handle session errors
   */
  async handleSessionError(
    chatId: string,
    peerId: string,
    error: SessionError
  ): Promise<void> {
    switch (error.code) {
      case 'SESSION_EXPIRED':
        // Attempt to recover the session
        await this.recoverSession(chatId, peerId);
        break;
      
      case 'INVALID_MESSAGE':
        // Message was tampered with, log and notify
        console.error(`Message tampering detected in chat ${chatId} with peer ${peerId}`);
        // In a real implementation, would notify the user
        break;
      
      case 'KEY_EXCHANGE_FAILED':
        // Attempt to re-establish key exchange
        await this.initializeSession(chatId, peerId, true);
        break;
      
      default:
        // For other errors, attempt recovery
        await this.recoverSession(chatId, peerId);
    }
  }

  /**
   * Clean up a session
   */
  async cleanupSession(chatId: string, peerId: string): Promise<void> {
    try {
      // Delete session data
      await this.ratchetManager.deleteSession(chatId, peerId);
      
      // Delete stored keys
      const sessionKey = `${chatId}:${peerId}`;
      await this.storage.deleteKey(`session:${sessionKey}`);
      
      // Clear recovery attempts
      this.sessionRecoveryAttempts.delete(sessionKey);
    } catch (error) {
      console.error(`Failed to cleanup session: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Encrypt a message
   */
  async encryptMessage(
    chatId: string,
    peerId: string,
    message: Uint8Array
  ): Promise<Uint8Array> {
    try {
      return this.ratchetManager.encryptMessage(chatId, peerId, message);
    } catch (error) {
      throw new SessionError(
        `Failed to encrypt message: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'ENCRYPT_FAILED',
        chatId,
        peerId
      );
    }
  }

  /**
   * Decrypt a message
   */
  async decryptMessage(
    chatId: string,
    peerId: string,
    encryptedMessage: Uint8Array
  ): Promise<Uint8Array> {
    try {
      return this.ratchetManager.decryptMessage(chatId, peerId, encryptedMessage);
    } catch (error) {
      throw new SessionError(
        `Failed to decrypt message: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'DECRYPT_FAILED',
        chatId,
        peerId
      );
    }
  }
} 