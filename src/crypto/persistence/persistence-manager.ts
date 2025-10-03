/**
 * @fileoverview Persistence Manager
 * Provides a facade for the SecureStorageAdapter and handles different types of data persistence
 */

import { SecurityLevel } from '../../core/security-levels';
import { SecureStorage } from '../secure-storage';
import { SecureStorageAdapter, StorageOptions, SensitivityLevel, CachePolicy } from './secure-storage-adapter';

/**
 * Data categories for persistence
 */
export enum PersistenceCategory {
  SESSION = 'session',
  MESSAGE = 'message',
  KEY = 'key',
  CONTACT = 'contact',
  SETTINGS = 'settings',
  USER_DATA = 'user_data',
  SYSTEM = 'system',
  TEMP = 'temp'
}

/**
 * Message persistence options
 */
export interface MessagePersistenceOptions {
  isEphemeral?: boolean;
  selfDestruct?: boolean;
  destructionTimeMs?: number;
  isOffline?: boolean;
  retentionPeriodMs?: number;
}

/**
 * Session persistence options
 */
export interface SessionPersistenceOptions {
  isBackup?: boolean;
  isQuantumResistant?: boolean;
  isRatcheted?: boolean;
  migrationId?: string;
}

/**
 * User data persistence options
 */
export interface UserDataPersistenceOptions {
  isPrivate?: boolean;
  isEncrypted?: boolean;
  backupEnabled?: boolean;
}

/**
 * Persistence Manager
 * Manages storage operations with category-specific handling
 */
export class PersistenceManager {
  private adapter: SecureStorageAdapter;
  
  constructor(storage: SecureStorage, securityLevel: SecurityLevel) {
    this.adapter = new SecureStorageAdapter(storage, securityLevel);
  }
  
  /**
   * Set security level
   * @param level The security level to set
   */
  setSecurityLevel(level: SecurityLevel): void {
    this.adapter.setSecurityLevel(level);
  }
  
  /**
   * Get the current security level
   * @returns Current security level
   */
  getSecurityLevel(): SecurityLevel {
    return this.adapter.getSecurityLevel();
  }
  
  /**
   * Store a message
   * @param messageId Message ID
   * @param data Message data
   * @param options Message persistence options
   * @returns Promise resolving to true if successful
   */
  async storeMessage(
    messageId: string,
    data: any,
    options: MessagePersistenceOptions = {}
  ): Promise<boolean> {
    const key = this.generateKey(PersistenceCategory.MESSAGE, messageId);
    const tags = ['message'];
    
    if (options.isEphemeral) {
      tags.push('ephemeral');
    }
    
    if (options.isOffline) {
      tags.push('offline');
    }
    
    const storageOptions: StorageOptions = {
      sensitivity: SensitivityLevel.HIGH,
      cachePolicy: options.isEphemeral ? CachePolicy.NEVER_CACHE : CachePolicy.CACHE_UNTIL_EXPIRED,
      tags
    };
    
    // Set expiration for self-destructing messages
    if (options.selfDestruct && options.destructionTimeMs) {
      storageOptions.expiresIn = options.destructionTimeMs;
    } else if (options.retentionPeriodMs) {
      storageOptions.expiresIn = options.retentionPeriodMs;
    }
    
    return this.adapter.set(key, data, storageOptions);
  }
  
  /**
   * Retrieve a message
   * @param messageId Message ID
   * @returns Promise resolving to message data or null if not found
   */
  async retrieveMessage<T>(messageId: string): Promise<T | null> {
    const key = this.generateKey(PersistenceCategory.MESSAGE, messageId);
    return this.adapter.get<T>(key);
  }
  
  /**
   * Delete a message
   * @param messageId Message ID
   * @returns Promise resolving to true if successful
   */
  async deleteMessage(messageId: string): Promise<boolean> {
    const key = this.generateKey(PersistenceCategory.MESSAGE, messageId);
    return this.adapter.remove(key);
  }
  
  /**
   * Store a session
   * @param chatId Chat ID
   * @param peerId Peer ID
   * @param data Session data
   * @param options Session persistence options
   * @returns Promise resolving to true if successful
   */
  async storeSession(
    chatId: string,
    peerId: string,
    data: any,
    options: SessionPersistenceOptions = {}
  ): Promise<boolean> {
    const id = `${chatId}:${peerId}`;
    const key = this.generateKey(PersistenceCategory.SESSION, id);
    const tags = ['session'];
    
    if (options.isBackup) {
      tags.push('backup');
    }
    
    if (options.isQuantumResistant) {
      tags.push('quantum-resistant');
    }
    
    if (options.isRatcheted) {
      tags.push('ratcheted');
    }
    
    if (options.migrationId) {
      tags.push(`migration:${options.migrationId}`);
    }
    
    const storageOptions: StorageOptions = {
      sensitivity: SensitivityLevel.CRITICAL,
      cachePolicy: CachePolicy.CACHE_WITH_REFRESH,
      useHardwareSecurity: true,
      tags
    };
    
    return this.adapter.set(key, data, storageOptions);
  }
  
  /**
   * Retrieve a session
   * @param chatId Chat ID
   * @param peerId Peer ID
   * @returns Promise resolving to session data or null if not found
   */
  async retrieveSession<T>(chatId: string, peerId: string): Promise<T | null> {
    const id = `${chatId}:${peerId}`;
    const key = this.generateKey(PersistenceCategory.SESSION, id);
    return this.adapter.get<T>(key);
  }
  
  /**
   * Store a session backup
   * @param chatId Chat ID
   * @param peerId Peer ID
   * @param migrationId Migration ID
   * @param data Session data
   * @returns Promise resolving to true if successful
   */
  async storeSessionBackup(
    chatId: string,
    peerId: string,
    migrationId: string,
    data: any
  ): Promise<boolean> {
    return this.storeSession(chatId, peerId, data, {
      isBackup: true,
      migrationId
    });
  }
  
  /**
   * Store cryptographic key material
   * @param keyId Key ID
   * @param keyData Key data
   * @param expiresIn Optional expiration time in milliseconds
   * @returns Promise resolving to true if successful
   */
  async storeKeyMaterial(keyId: string, keyData: Uint8Array, expiresIn?: number): Promise<boolean> {
    const key = this.generateKey(PersistenceCategory.KEY, keyId);
    
    const storageOptions: StorageOptions = {
      sensitivity: SensitivityLevel.CRITICAL,
      cachePolicy: CachePolicy.NEVER_CACHE,
      useHardwareSecurity: true,
      expiresIn,
      tags: ['key']
    };
    
    return this.adapter.set(key, Array.from(keyData), storageOptions);
  }
  
  /**
   * Retrieve cryptographic key material
   * @param keyId Key ID
   * @returns Promise resolving to key data or null if not found
   */
  async retrieveKeyMaterial(keyId: string): Promise<Uint8Array | null> {
    const key = this.generateKey(PersistenceCategory.KEY, keyId);
    const data = await this.adapter.get<number[]>(key);
    
    if (!data) return null;
    
    return new Uint8Array(data);
  }
  
  /**
   * Delete cryptographic key material
   * @param keyId Key ID
   * @returns Promise resolving to true if successful
   */
  async deleteKeyMaterial(keyId: string): Promise<boolean> {
    const key = this.generateKey(PersistenceCategory.KEY, keyId);
    return this.adapter.remove(key);
  }
  
  /**
   * Store user data
   * @param dataId Data ID
   * @param data User data
   * @param options User data persistence options
   * @returns Promise resolving to true if successful
   */
  async storeUserData(
    dataId: string,
    data: any,
    options: UserDataPersistenceOptions = {}
  ): Promise<boolean> {
    const key = this.generateKey(PersistenceCategory.USER_DATA, dataId);
    const tags = ['user-data'];
    
    if (options.isPrivate) {
      tags.push('private');
    }
    
    if (options.isEncrypted) {
      tags.push('encrypted');
    }
    
    if (options.backupEnabled) {
      tags.push('backupable');
    }
    
    const storageOptions: StorageOptions = {
      sensitivity: options.isPrivate ? SensitivityLevel.HIGH : SensitivityLevel.MEDIUM,
      cachePolicy: CachePolicy.CACHE_WITH_REFRESH,
      tags
    };
    
    return this.adapter.set(key, data, storageOptions);
  }
  
  /**
   * Retrieve user data
   * @param dataId Data ID
   * @returns Promise resolving to user data or null if not found
   */
  async retrieveUserData<T>(dataId: string): Promise<T | null> {
    const key = this.generateKey(PersistenceCategory.USER_DATA, dataId);
    return this.adapter.get<T>(key);
  }
  
  /**
   * Store temporary data with automatic expiration
   * @param tempId Temporary data ID
   * @param data Temporary data
   * @param expiresInMs Expiration time in milliseconds
   * @returns Promise resolving to true if successful
   */
  async storeTemporaryData(tempId: string, data: any, expiresInMs: number): Promise<boolean> {
    const key = this.generateKey(PersistenceCategory.TEMP, tempId);
    
    const storageOptions: StorageOptions = {
      sensitivity: SensitivityLevel.LOW,
      cachePolicy: CachePolicy.CACHE_UNTIL_EXPIRED,
      expiresIn: expiresInMs,
      tags: ['temp']
    };
    
    return this.adapter.set(key, data, storageOptions);
  }
  
  /**
   * Generate a storage key from category and ID
   * @param category Persistence category
   * @param id Item ID
   * @returns Storage key
   */
  private generateKey(category: PersistenceCategory, id: string): string {
    return `${category}:${id}`;
  }
  
  /**
   * Get all items matching a category
   * @param category Persistence category
   * @returns Promise resolving to array of item IDs
   */
  async getItemsByCategory(category: PersistenceCategory): Promise<string[]> {
    const items = await this.adapter.getItemsByTag(category);
    
    // Extract IDs from full keys
    return items.map(key => {
      const parts = key.split(':');
      return parts.slice(1).join(':');
    });
  }
  
  /**
   * Clear all data
   * @returns Promise resolving to true if successful
   */
  async clearAll(): Promise<boolean> {
    return this.adapter.clear();
  }
  
  /**
   * Clear specific category of data
   * @param category Persistence category to clear
   * @returns Promise resolving to true if successful
   */
  async clearCategory(category: PersistenceCategory): Promise<boolean> {
    const items = await this.adapter.getItemsByTag(category);
    
    // Delete each item in the category
    for (const key of items) {
      await this.adapter.remove(key);
    }
    
    return true;
  }
  
  /**
   * Clean up expired messages
   * @returns Promise resolving to true if successful
   */
  async cleanupMessages(): Promise<boolean> {
    try {
      // Get all message items
      const items = await this.adapter.getItemsByTag('message');
      const now = Date.now();
      
      // Check each message for expiration
      for (const key of items) {
        const data = await this.adapter.get<{ expiresIn?: number }>(key);
        if (data?.expiresIn && now > data.expiresIn) {
          await this.adapter.remove(key);
        }
      }
      
      return true;
    } catch (error) {
      console.error('Failed to cleanup messages:', error);
      return false;
    }
  }
} 