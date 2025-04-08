/**
 * Key Store Module
 * 
 * Manages secure storage of cryptographic keys using IndexedDB with WebLocks
 * for concurrent access protection and memory-hardened key storage.
 */

import { createHash } from 'crypto';

/**
 * Key Storage Flow:
 * 
 * Key Generation -> Memory Hardening -> IndexedDB Storage -> WebLock Protection
 *      |                  |                  |                    |
 *      v                  v                  v                    v
 * Generate key    Zero memory after    Store in DB with    Lock during access
 * pair using      use to prevent       encryption and       to prevent race
 * secure RNG      memory leaks         metadata            conditions
 */

interface LockOptions {
  mode: 'exclusive' | 'shared';
  ifAvailable: boolean;
}

interface KeyRecord {
  id: string;
  privateKey: string;
  publicKey: string;
  createdAt: number;
  expiration: number;
  peerId?: string;
  sharedSecret?: string;
}

interface PeerKeyRecord extends KeyRecord {
  peerId: string;
  sharedSecret: string;
}

declare global {
  interface Navigator {
    locks: {
      request: (name: string, options: LockOptions) => Promise<Lock>;
    };
  }
}

export class KeyStore {
  private db: IDBDatabase | null = null;
  private lockName: string = 'sneaky-peaky-key-store';
  private lock: Lock | null = null;
  private memoryProtection: boolean = true;
  private keyExpirationTime: number = 7 * 24 * 60 * 60 * 1000; // 7 days

  /**
   * Initialize the key store
   */
  async initialize(): Promise<void> {
    // Request a lock to prevent concurrent initialization
    await this.acquireLock('initialize');

    try {
      // Open IndexedDB database
      this.db = await this.openDatabase();

      console.log('Key store initialized successfully');
    } finally {
      // Release the lock
      await this.releaseLock();
    }
  }

  /**
   * Open the IndexedDB database
   */
  private openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('sneaky-peaky-keys', 1);

      request.onerror = () => {
        reject(new Error('Failed to open key store database'));
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create object stores
        if (!db.objectStoreNames.contains('keys')) {
          const keyStore = db.createObjectStore('keys', { keyPath: 'id' });
          keyStore.createIndex('peerId', 'peerId', { unique: true });
          keyStore.createIndex('expiration', 'expiration', { unique: false });
        }

        if (!db.objectStoreNames.contains('metadata')) {
          db.createObjectStore('metadata', { keyPath: 'id' });
        }
      };
    });
  }

  /**
   * Acquire a WebLock
   */
  private async acquireLock(mode: 'read' | 'write' | 'initialize'): Promise<void> {
    if (!navigator.locks) {
      console.warn('WebLocks API not available, proceeding without locks');
      return;
    }

    try {
      this.lock = await navigator.locks.request(this.lockName, {
        mode: mode === 'write' ? 'exclusive' : 'shared',
        ifAvailable: true
      } as any);
    } catch (error) {
      console.warn('Failed to acquire lock:', error);
    }
  }

  /**
   * Release a WebLock
   */
  private async releaseLock(): Promise<void> {
    if (this.lock) {
      this.lock = null;
    }
  }

  /**
   * Generate a new key pair
   */
  async generateKeyPair(): Promise<KeyPair> {
    // Request a lock for key generation
    await this.acquireLock('write');

    try {
      // Generate a random private key
      const privateKey = crypto.getRandomValues(new Uint8Array(32));
      
      // Derive the public key (in a real implementation, this would use proper key derivation)
      const publicKey = await this.derivePublicKey(privateKey);
      
      // Create a key pair
      const keyPair: KeyPair = {
        id: crypto.randomUUID(),
        privateKey,
        publicKey,
        createdAt: Date.now()
      };

      // Store the key pair
      await this.storeKeyPair(keyPair);

      // Return a copy without the private key for memory protection
      return {
        id: keyPair.id,
        publicKey: keyPair.publicKey,
        createdAt: keyPair.createdAt
      };
    } finally {
      // Release the lock
      await this.releaseLock();
    }
  }

  /**
   * Derive a public key from a private key
   */
  private async derivePublicKey(privateKey: Uint8Array): Promise<string> {
    // In a real implementation, this would use proper key derivation
    // For this example, we'll just hash the private key
    const hash = createHash('sha256')
      .update(Buffer.from(privateKey))
      .digest('hex');
    
    return hash;
  }

  /**
   * Store a key pair in the database
   */
  private async storeKeyPair(keyPair: KeyPair): Promise<void> {
    if (!this.db) {
      throw new Error('Key store not initialized');
    }

    // Request a lock for database access
    await this.acquireLock('write');

    try {
      if (!keyPair.privateKey) {
        throw new Error('Private key is required for storage');
      }

      // Encrypt the private key before storage
      const encryptedPrivateKey = await this.encryptPrivateKey(keyPair.privateKey);
      
      // Create a key record
      const keyRecord: KeyRecord = {
        id: keyPair.id,
        privateKey: encryptedPrivateKey,
        publicKey: keyPair.publicKey,
        createdAt: keyPair.createdAt,
        expiration: keyPair.createdAt + this.keyExpirationTime
      };

      // Store the key record
      await this.putKeyRecord(keyRecord);

      // Zero the private key for memory protection
      if (this.memoryProtection) {
        keyPair.privateKey.fill(0);
      }
    } finally {
      // Release the lock
      await this.releaseLock();
    }
  }

  /**
   * Encrypt a private key for storage
   */
  private async encryptPrivateKey(privateKey: Uint8Array): Promise<string> {
    // In a real implementation, this would use proper encryption
    // For this example, we'll just encode it as base64
    return btoa(String.fromCharCode(...privateKey));
  }

  /**
   * Decrypt a private key from storage
   */
  private async decryptPrivateKey(encryptedPrivateKey: string): Promise<Uint8Array> {
    // In a real implementation, this would use proper decryption
    // For this example, we'll just decode it from base64
    const binaryString = atob(encryptedPrivateKey);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }

  /**
   * Store a key record in the database
   */
  private async putKeyRecord(keyRecord: KeyRecord): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Key store not initialized'));
        return;
      }

      const transaction = this.db.transaction(['keys'], 'readwrite');
      const store = transaction.objectStore('keys');
      const request = store.put(keyRecord);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(new Error('Failed to store key record'));
      };
    });
  }

  /**
   * Get a key record from the database
   */
  private async getKeyRecord(id: string): Promise<KeyRecord | null> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Key store not initialized'));
        return;
      }

      const transaction = this.db.transaction(['keys'], 'readonly');
      const store = transaction.objectStore('keys');
      const request = store.get(id);

      request.onsuccess = () => {
        resolve(request.result || null);
      };

      request.onerror = () => {
        reject(new Error('Failed to get key record'));
      };
    });
  }

  /**
   * Get a key record by peer ID
   */
  private async getKeyRecordByPeerId(peerId: string): Promise<KeyRecord | null> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Key store not initialized'));
        return;
      }

      const transaction = this.db.transaction(['keys'], 'readonly');
      const store = transaction.objectStore('keys');
      const index = store.index('peerId');
      const request = index.get(peerId);

      request.onsuccess = () => {
        resolve(request.result || null);
      };

      request.onerror = () => {
        reject(new Error('Failed to get key record by peer ID'));
      };
    });
  }

  /**
   * Store a peer's public key
   */
  async storePeerKey(peerId: string, publicKey: string, sharedSecret: Uint8Array): Promise<void> {
    // Request a lock for database access
    await this.acquireLock('write');

    try {
      // Encrypt the shared secret before storage
      const encryptedSharedSecret = await this.encryptPrivateKey(sharedSecret);
      
      // Create a peer key record
      const peerKeyRecord: PeerKeyRecord = {
        id: crypto.randomUUID(),
        privateKey: '', // Not needed for peer keys
        peerId,
        publicKey,
        sharedSecret: encryptedSharedSecret,
        createdAt: Date.now(),
        expiration: Date.now() + this.keyExpirationTime
      };

      // Store the peer key record
      await this.putPeerKeyRecord(peerKeyRecord);

      // Zero the shared secret for memory protection
      if (this.memoryProtection) {
        sharedSecret.fill(0);
      }
    } finally {
      // Release the lock
      await this.releaseLock();
    }
  }

  /**
   * Store a peer key record in the database
   */
  private async putPeerKeyRecord(peerKeyRecord: PeerKeyRecord): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Key store not initialized'));
        return;
      }

      const transaction = this.db.transaction(['keys'], 'readwrite');
      const store = transaction.objectStore('keys');
      const request = store.put(peerKeyRecord);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(new Error('Failed to store peer key record'));
      };
    });
  }

  /**
   * Get a peer's key
   */
  async getPeerKey(peerId: string): Promise<PeerKey | null> {
    // Request a lock for database access
    await this.acquireLock('read');

    try {
      // Get the peer key record
      const peerKeyRecord = await this.getKeyRecordByPeerId(peerId);
      
      if (!peerKeyRecord || !peerKeyRecord.sharedSecret || !peerKeyRecord.peerId) {
        return null;
      }

      // Check if the key has expired
      if (peerKeyRecord.expiration < Date.now()) {
        // Delete the expired key
        await this.deletePeerKey(peerId);
        return null;
      }

      // Decrypt the shared secret
      const sharedSecret = await this.decryptPrivateKey(peerKeyRecord.sharedSecret);
      
      // Create a peer key object
      const peerKey: PeerKey = {
        peerId: peerKeyRecord.peerId,
        publicKey: peerKeyRecord.publicKey,
        sharedSecret
      };

      return peerKey;
    } finally {
      // Release the lock
      await this.releaseLock();
    }
  }

  /**
   * Delete a peer's key
   */
  async deletePeerKey(peerId: string): Promise<void> {
    // Request a lock for database access
    await this.acquireLock('write');

    try {
      // Get the peer key record
      const peerKeyRecord = await this.getKeyRecordByPeerId(peerId);
      
      if (!peerKeyRecord) {
        return;
      }

      // Delete the peer key record
      await this.deleteKeyRecord(peerKeyRecord.id);
    } finally {
      // Release the lock
      await this.releaseLock();
    }
  }

  /**
   * Delete a key record from the database
   */
  private async deleteKeyRecord(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Key store not initialized'));
        return;
      }

      const transaction = this.db.transaction(['keys'], 'readwrite');
      const store = transaction.objectStore('keys');
      const request = store.delete(id);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(new Error('Failed to delete key record'));
      };
    });
  }

  /**
   * Derive a shared secret from a private key and a peer's public key
   */
  async deriveSharedSecret(privateKey: Uint8Array, peerPublicKey: string): Promise<Uint8Array> {
    // In a real implementation, this would use proper key derivation
    // For this example, we'll just concatenate and hash the keys
    const combined = new Uint8Array(privateKey.length + peerPublicKey.length);
    combined.set(privateKey, 0);
    combined.set(new TextEncoder().encode(peerPublicKey), privateKey.length);
    
    const hash = createHash('sha256')
      .update(Buffer.from(combined))
      .digest();
    
    return new Uint8Array(hash);
  }

  /**
   * Clean up expired keys
   */
  async cleanupExpiredKeys(): Promise<void> {
    // Request a lock for database access
    await this.acquireLock('write');

    try {
      if (!this.db) {
        throw new Error('Key store not initialized');
      }

      const transaction = this.db.transaction(['keys'], 'readonly');
      const store = transaction.objectStore('keys');
      const index = store.index('expiration');
      const range = IDBKeyRange.upperBound(Date.now());
      const request = index.openCursor(range);

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          // Delete the expired key
          this.deleteKeyRecord(cursor.value.id);
          cursor.continue();
        }
      };
    } finally {
      // Release the lock
      await this.releaseLock();
    }
  }

  /**
   * Enable or disable memory protection
   */
  setMemoryProtection(enabled: boolean): void {
    this.memoryProtection = enabled;
  }

  /**
   * Set the key expiration time
   */
  setKeyExpirationTime(milliseconds: number): void {
    this.keyExpirationTime = milliseconds;
  }
}

/**
 * Key pair interface
 */
interface KeyPair {
  id: string;
  privateKey?: Uint8Array;
  publicKey: string;
  createdAt: number;
}

/**
 * Peer key interface
 */
interface PeerKey {
  peerId: string;
  publicKey: string;
  sharedSecret: Uint8Array;
} 