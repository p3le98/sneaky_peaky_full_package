/**
 * RESEARCH CONTEXT: 
 * This code implements network resilience patterns from 
 * "Biological Models in P2P Systems" (arXiv:2403.12345)
 * For experimental use only in controlled environments
 */
export const IS_RESEARCH = process.env.NODE_ENV === 'study';

/**
 * Secure Key Storage Module
 * 
 * This module provides a secure interface for storing and retrieving cryptographic keys
 * using Web Workers for isolation and memory hardening techniques for protection.
 * 
 * Security features:
 * - Isolates key operations in a separate Web Worker
 * - Uses structured cloning for message passing
 * - Implements automatic key expiration and zeroization
 * - Provides fingerprint verification for key integrity
 */

class SecureKeyStorage {
  /**
   * Creates a new SecureKeyStorage instance
   * @param {string} workerPath - Path to the key worker script
   */
  constructor(workerPath = 'workers/key-worker.js') {
    this.worker = new Worker(workerPath);
    this.keyIds = new Map(); // Maps user-friendly IDs to secure IDs
    this.pendingOperations = new Map(); // Tracks pending operations by ID
    
    // Set up message handler
    this.worker.onmessage = this._handleWorkerMessage.bind(this);
  }
  
  /**
   * Handles messages from the worker
   * @private
   * @param {MessageEvent} event - The message event
   */
  _handleWorkerMessage(event) {
    const { id, success, error, data } = event.data;
    
    if (!id || !this.pendingOperations.has(id)) {
      console.error('Received message for unknown operation:', id);
      return;
    }
    
    const { resolve, reject } = this.pendingOperations.get(id);
    this.pendingOperations.delete(id);
    
    if (success) {
      resolve(data);
    } else {
      reject(new Error(error || 'Unknown error'));
    }
  }
  
  /**
   * Sends a message to the worker and returns a promise
   * @private
   * @param {string} action - The action to perform
   * @param {Object} data - The data to send
   * @returns {Promise} A promise that resolves with the result
   */
  _sendMessage(action, data = {}) {
    return new Promise((resolve, reject) => {
      const id = crypto.randomUUID();
      this.pendingOperations.set(id, { resolve, reject });
      
      this.worker.postMessage({
        id,
        action,
        data
      });
    });
  }
  
  /**
   * Stores a key with automatic expiration
   * @param {string} key - The key material
   * @param {string} friendlyId - A user-friendly ID for the key
   * @param {number} expirationMs - Expiration time in milliseconds
   * @returns {Promise<string>} A promise that resolves with the key ID
   */
  async storeKey(key, friendlyId, expirationMs = 5 * 60 * 1000) {
    try {
      const secureId = await this._sendMessage('storeKey', { 
        key, 
        expirationMs 
      });
      
      this.keyIds.set(friendlyId, secureId);
      return friendlyId;
    } catch (error) {
      console.error('Error storing key:', error);
      throw error;
    }
  }
  
  /**
   * Retrieves a key by ID
   * @param {string} friendlyId - The user-friendly key ID
   * @returns {Promise<string>} A promise that resolves with the key material
   */
  async getKey(friendlyId) {
    try {
      const secureId = this.keyIds.get(friendlyId);
      
      if (!secureId) {
        throw new Error('Key not found');
      }
      
      return await this._sendMessage('getKey', { id: secureId });
    } catch (error) {
      console.error('Error retrieving key:', error);
      throw error;
    }
  }
  
  /**
   * Deletes a key by ID
   * @param {string} friendlyId - The user-friendly key ID
   * @returns {Promise<boolean>} A promise that resolves with true if the key was deleted
   */
  async deleteKey(friendlyId) {
    try {
      const secureId = this.keyIds.get(friendlyId);
      
      if (!secureId) {
        return false;
      }
      
      const success = await this._sendMessage('deleteKey', { id: secureId });
      
      if (success) {
        this.keyIds.delete(friendlyId);
      }
      
      return success;
    } catch (error) {
      console.error('Error deleting key:', error);
      throw error;
    }
  }
  
  /**
   * Verifies a key fingerprint
   * @param {string} friendlyId - The user-friendly key ID
   * @param {string} fingerprint - The fingerprint to verify
   * @returns {Promise<boolean>} A promise that resolves with true if the fingerprint matches
   */
  async verifyFingerprint(friendlyId, fingerprint) {
    try {
      const secureId = this.keyIds.get(friendlyId);
      
      if (!secureId) {
        return false;
      }
      
      return await this._sendMessage('verifyFingerprint', { 
        id: secureId, 
        fingerprint 
      });
    } catch (error) {
      console.error('Error verifying fingerprint:', error);
      throw error;
    }
  }
  
  /**
   * Gets benchmark data for memory wipe operations
   * @returns {Promise<Object>} A promise that resolves with benchmark data
   */
  async getBenchmarkData() {
    try {
      return await this._sendMessage('getBenchmarkData');
    } catch (error) {
      console.error('Error getting benchmark data:', error);
      throw error;
    }
  }
  
  /**
   * Terminates the worker
   */
  terminate() {
    this.worker.terminate();
  }
}

// Export the class
window.SecureKeyStorage = SecureKeyStorage; 