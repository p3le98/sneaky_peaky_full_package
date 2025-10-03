/**
 * Ratchet Session Manager
 * 
 * Manages Double Ratchet sessions for secure messaging.
 * Provides a simplified interface for the essential level.
 */

const { RatchetSessionManager } = require('../src/crypto/ratchet-session-manager');

/**
 * Creates an adapter that wraps the RatchetSessionManager implementation
 * to provide a simplified interface for the essential tier.
 */
class RatchetSessionManagerAdapter {
  constructor(storage, keyManager, cryptoProvider) {
    // Create the actual session manager
    this.sessionManager = new RatchetSessionManager(storage, keyManager, cryptoProvider);
    this.initialized = false;
  }

  /**
   * Initialize the session manager
   */
  async initialize() {
    // Any setup needed before using the session manager
    this.initialized = true;
    return true;
  }

  /**
   * Initialize a new session with a peer
   */
  async initializeSession(chatId, peerId, isInitiator, options = {}) {
    this._ensureInitialized();
    
    try {
      await this.sessionManager.initializeSession(
        chatId,
        peerId,
        isInitiator,
        {
          sharedSecret: options.sharedSecret,
          peerRatchetKey: options.peerRatchetKey,
          requireQuantumResistance: options.requireQuantumResistance,
          hardwareSecured: options.hardwareSecured
        }
      );
      
      return true;
    } catch (error) {
      console.error(`Failed to initialize session with ${peerId}:`, error);
      throw error;
    }
  }

  /**
   * Check if a session exists
   */
  hasSession(chatId, peerId) {
    this._ensureInitialized();
    return this.sessionManager.hasSession(chatId, peerId);
  }

  /**
   * Get an existing session
   */
  getSession(chatId, peerId) {
    this._ensureInitialized();
    return this.sessionManager.getSession(chatId, peerId);
  }

  /**
   * Encrypt a message using the session
   */
  async encryptMessage(chatId, peerId, message) {
    this._ensureInitialized();
    
    try {
      return await this.sessionManager.encryptMessage(chatId, peerId, message);
    } catch (error) {
      console.error(`Failed to encrypt message for ${peerId}:`, error);
      throw error;
    }
  }

  /**
   * Decrypt a message using the session
   */
  async decryptMessage(chatId, peerId, encryptedMessage) {
    this._ensureInitialized();
    
    try {
      return await this.sessionManager.decryptMessage(chatId, peerId, encryptedMessage);
    } catch (error) {
      console.error(`Failed to decrypt message from ${peerId}:`, error);
      throw error;
    }
  }

  /**
   * Delete a session
   */
  async deleteSession(chatId, peerId) {
    this._ensureInitialized();
    
    try {
      await this.sessionManager.deleteSession(chatId, peerId);
      return true;
    } catch (error) {
      console.error(`Failed to delete session with ${peerId}:`, error);
      throw error;
    }
  }

  /**
   * Restore a session from stored state
   */
  async restoreSession(chatId, peerId, encryptedSessionState, sharedSecret, options = {}) {
    this._ensureInitialized();
    
    try {
      await this.sessionManager.restoreSession(
        chatId,
        peerId,
        encryptedSessionState,
        sharedSecret,
        {
          requireQuantumResistance: options.requireQuantumResistance,
          hardwareSecured: options.hardwareSecured
        }
      );
      
      return true;
    } catch (error) {
      console.error(`Failed to restore session with ${peerId}:`, error);
      throw error;
    }
  }

  /**
   * Get all active sessions
   */
  listSessions() {
    this._ensureInitialized();
    return this.sessionManager.listSessions();
  }

  /**
   * Private helper to ensure the manager is initialized
   */
  _ensureInitialized() {
    if (!this.initialized) {
      throw new Error('RatchetSessionManager not initialized. Call initialize() first.');
    }
  }
}

module.exports = {
  RatchetSessionManager: RatchetSessionManagerAdapter
}; 