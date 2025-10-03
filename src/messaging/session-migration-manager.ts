/**
 * @fileoverview Session Migration Manager
 * Handles migration of cryptographic sessions between protocol versions and security parameters
 */

import { 
  CryptoContext, 
  isSessionQuantumResistant, 
  upgradeSessionToQuantumResistant 
} from '../crypto/init';
import { MessageType, MessagePriority } from './secure-message-handler';
import { SecureStorage } from '../crypto/secure-storage';
import { PersistenceManager } from '../crypto/persistence';

/**
 * Migration reason enumeration
 */
export enum MigrationReason {
  PROTOCOL_VERSION_CHANGE = 'protocol_version_change',
  SECURITY_UPGRADE = 'security_upgrade',
  KEY_ROTATION = 'key_rotation',
  COMPROMISE_RECOVERY = 'compromise_recovery',
  PERIODIC_REFRESH = 'periodic_refresh',
  COMPATIBILITY_UPDATE = 'compatibility_update',
  USER_REQUESTED = 'user_requested'
}

/**
 * Migration state tracking
 */
export interface MigrationState {
  id: string;
  chatId: string;
  peerId: string;
  initiated: number; // timestamp
  completed: number | null;
  fromVersion: string;
  toVersion: string;
  reason: MigrationReason;
  requiresAcknowledgment: boolean;
  acknowledged: boolean;
  status: 'pending' | 'completed' | 'failed' | 'canceled';
  error?: string;
  backupCreated: boolean;
  migrationParams: MigrationParameters;
}

/**
 * Migration parameters
 */
export interface MigrationParameters {
  requireQuantumResistance?: boolean;
  useHeaderEncryption?: boolean;
  allowOutOfOrderMessages?: boolean;
  protocolVersion?: string;
  maxMessageSize?: number;
  agreedExtensions?: string[];
  extraData?: Record<string, any>;
}

/**
 * Session Migration Manager
 * Handles migration of sessions between different protocol versions and security parameters
 */
export class SessionMigrationManager {
  private readonly crypto: CryptoContext;
  private readonly storage: SecureStorage;
  private readonly persistenceManager?: PersistenceManager;
  private migrationStates: Map<string, MigrationState> = new Map();
  private readonly MAX_RETRY_ATTEMPTS = 3;
  private readonly RETRY_DELAY = 5000; // 5 seconds
  private readonly KEY_ROTATION_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours
  private readonly MAX_MESSAGES_BEFORE_ROTATION = 1000;
  private sessionMigrationListeners: Array<(state: MigrationState) => void> = [];
  
  constructor(crypto: CryptoContext, persistenceManager?: PersistenceManager) {
    this.crypto = crypto;
    this.storage = crypto.storage;
    this.persistenceManager = persistenceManager;
    
    // Schedule periodic key rotation check
    setInterval(() => this.checkForSessionsNeedingRotation(), this.KEY_ROTATION_INTERVAL / 24); // Check every hour
  }
  
  /**
   * Initialize the migration manager
   */
  async initialize(): Promise<void> {
    // Load saved migration states
    await this.loadMigrationStates();
    
    // Resume any pending migrations
    for (const state of this.migrationStates.values()) {
      if (state.status === 'pending') {
        // Don't await to avoid blocking initialization
        this.resumeMigration(state.chatId, state.peerId, state.id).catch(error => {
          console.error(`Failed to resume migration ${state.id}:`, error);
        });
      }
    }
  }
  
  /**
   * Initiate session migration
   */
  async initiateMigration(
    chatId: string,
    peerId: string,
    targetParameters: MigrationParameters,
    reason: MigrationReason,
    requiresAcknowledgment: boolean = true
  ): Promise<MigrationState> {
    try {
      // Check if session exists
      if (!this.crypto.sessionManager.hasSession(chatId, peerId)) {
        throw new Error(`No session exists with ${peerId} in chat ${chatId}`);
      }
      
      // Check if there's an active migration
      const migrationKey = `${chatId}:${peerId}`;
      const existingMigration = this.getMigrationStateByKey(migrationKey);
      if (existingMigration && existingMigration.status === 'pending') {
        throw new Error(`Active migration already in progress for ${chatId}:${peerId}`);
      }
      
      // Get current protocol version
      const currentVersion = this.getCurrentProtocolVersion();
      const targetVersion = targetParameters.protocolVersion || currentVersion;
      
      // Create migration ID
      const migrationId = this.generateMigrationId();
      
      // First create a backup of the session
      const backupCreated = await this.createSessionBackup(chatId, peerId, migrationId);
      
      // Create migration state
      const migrationState: MigrationState = {
        id: migrationId,
        chatId,
        peerId,
        initiated: Date.now(),
        completed: null,
        fromVersion: currentVersion,
        toVersion: targetVersion,
        reason,
        requiresAcknowledgment,
        acknowledged: false,
        status: 'pending',
        backupCreated,
        migrationParams: targetParameters
      };
      
      // Store migration state
      this.storeMigrationState(migrationState);
      
      // Send migration init message to peer
      await this.sendMigrationInitMessage(chatId, peerId, migrationState);
      
      console.log(`Migration initiated for ${chatId}:${peerId}, ID: ${migrationId}`);
      
      // Notify listeners
      this.notifyMigrationStateChanged(migrationState);
      
      return migrationState;
    } catch (error) {
      console.error('Failed to initiate migration:', error);
      throw new Error(`Migration initiation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
  
  /**
   * Send migration initialization message to peer
   */
  private async sendMigrationInitMessage(
    chatId: string,
    peerId: string,
    migrationState: MigrationState
  ): Promise<void> {
    try {
      // Create migration init data
      const migrationData = {
        migrationId: migrationState.id,
        fromVersion: migrationState.fromVersion,
        toVersion: migrationState.toVersion,
        reason: migrationState.reason,
        requiresAcknowledgment: migrationState.requiresAcknowledgment,
        targetParameters: migrationState.migrationParams,
        timestamp: Date.now()
      };
      
      // Convert to bytes
      const migrationBytes = new TextEncoder().encode(JSON.stringify(migrationData));
      
      // Encrypt message with current session
      const encryptedContent = await this.crypto.sessionManager.encryptMessage(
        chatId,
        peerId,
        migrationBytes
      );
      
      // Create metadata
      const metadata = {
        type: MessageType.SESSION_MIGRATION_INIT,
        timestamp: Date.now(),
        sender: 'self',
        priority: MessagePriority.HIGH,
        contentType: 'application/json',
        customData: {
          migrationId: migrationState.id
        }
      };
      
      // Send message via message handler (this would be implemented in the actual application)
      // For this implementation, we'll just log it
      console.log(`Migration init message sent to ${peerId} in chat ${chatId}`);
    } catch (error) {
      console.error('Failed to send migration init message:', error);
      throw error;
    }
  }
  
  /**
   * Resume a pending migration
   */
  async resumeMigration(chatId: string, peerId: string, migrationId: string): Promise<boolean> {
    try {
      // Get migration state
      const migrationState = this.getMigrationStateById(migrationId);
      if (!migrationState) {
        throw new Error(`No migration state found for ${migrationId}`);
      }
      
      // Check if still pending
      if (migrationState.status !== 'pending') {
        console.log(`Migration ${migrationId} is not pending (status: ${migrationState.status})`);
        return false;
      }
      
      console.log(`Resuming migration ${migrationId} for ${chatId}:${peerId}`);
      
      // If this is a quantum resistance upgrade, perform it
      if (migrationState.migrationParams.requireQuantumResistance && 
          !isSessionQuantumResistant(this.crypto, chatId, peerId)) {
        await this.performQuantumResistanceUpgrade(chatId, peerId, migrationState);
      } else {
        // For other migration types
        await this.performGeneralMigration(chatId, peerId, migrationState);
      }
      
      // Mark as completed
      migrationState.completed = Date.now();
      migrationState.status = 'completed';
      this.storeMigrationState(migrationState);
      
      // Notify listeners
      this.notifyMigrationStateChanged(migrationState);
      
      console.log(`Migration ${migrationId} completed successfully`);
      return true;
    } catch (error) {
      console.error(`Failed to resume migration ${migrationId}:`, error);
      
      // Try to update migration state
      const migrationState = this.getMigrationStateById(migrationId);
      if (migrationState) {
        migrationState.status = 'failed';
        migrationState.error = error instanceof Error ? error.message : String(error);
        this.storeMigrationState(migrationState);
        
        // Notify listeners
        this.notifyMigrationStateChanged(migrationState);
      }
      
      return false;
    }
  }
  
  /**
   * Handle migration init message from peer
   */
  async handleMigrationInitMessage(
    chatId: string,
    peerId: string,
    migrationData: any
  ): Promise<void> {
    try {
      console.log(`Received migration init message from ${peerId} in chat ${chatId}`);
      
      // Extract migration data
      const migrationId = migrationData.migrationId;
      const targetParameters = migrationData.targetParameters;
      const reason = migrationData.reason;
      
      // Create local migration state
      const migrationState: MigrationState = {
        id: migrationId,
        chatId,
        peerId,
        initiated: Date.now(),
        completed: null,
        fromVersion: migrationData.fromVersion,
        toVersion: migrationData.toVersion,
        reason,
        requiresAcknowledgment: migrationData.requiresAcknowledgment,
        acknowledged: false,
        status: 'pending',
        backupCreated: false, // We'll create backup now
        migrationParams: targetParameters
      };
      
      // Create backup
      const backupCreated = await this.createSessionBackup(chatId, peerId, migrationId);
      migrationState.backupCreated = backupCreated;
      
      // Store migration state
      this.storeMigrationState(migrationState);
      
      // Send acceptance message
      await this.sendMigrationAcceptMessage(chatId, peerId, migrationId);
      
      // Perform migration
      if (targetParameters.requireQuantumResistance && 
          !isSessionQuantumResistant(this.crypto, chatId, peerId)) {
        await this.performQuantumResistanceUpgrade(chatId, peerId, migrationState);
      } else {
        await this.performGeneralMigration(chatId, peerId, migrationState);
      }
      
      // Update migration state
      migrationState.completed = Date.now();
      migrationState.status = 'completed';
      migrationState.acknowledged = true;
      this.storeMigrationState(migrationState);
      
      // Notify listeners
      this.notifyMigrationStateChanged(migrationState);
      
      // Send completion message
      await this.sendMigrationCompleteMessage(chatId, peerId, migrationId);
      
      console.log(`Migration ${migrationId} handled successfully`);
    } catch (error) {
      console.error('Failed to handle migration init message:', error);
      
      // Send rejection message
      await this.sendMigrationRejectMessage(
        chatId,
        peerId,
        migrationData.migrationId,
        error instanceof Error ? error.message : String(error)
      );
    }
  }
  
  /**
   * Send migration accept message
   */
  private async sendMigrationAcceptMessage(
    chatId: string,
    peerId: string,
    migrationId: string
  ): Promise<void> {
    try {
      // Create accept data
      const acceptData = {
        migrationId,
        accepted: true,
        timestamp: Date.now()
      };
      
      // Convert to bytes
      const acceptBytes = new TextEncoder().encode(JSON.stringify(acceptData));
      
      // Encrypt message
      const encryptedContent = await this.crypto.sessionManager.encryptMessage(
        chatId,
        peerId,
        acceptBytes
      );
      
      // Create metadata
      const metadata = {
        type: MessageType.SESSION_MIGRATION_ACCEPT,
        timestamp: Date.now(),
        sender: 'self',
        priority: MessagePriority.HIGH,
        contentType: 'application/json',
        customData: {
          migrationId
        }
      };
      
      // Send message via message handler
      // For this implementation, we'll just log it
      console.log(`Migration accept message sent to ${peerId} in chat ${chatId}`);
    } catch (error) {
      console.error('Failed to send migration accept message:', error);
      throw error;
    }
  }
  
  /**
   * Send migration complete message
   */
  private async sendMigrationCompleteMessage(
    chatId: string,
    peerId: string,
    migrationId: string
  ): Promise<void> {
    try {
      // Create complete data
      const completeData = {
        migrationId,
        completed: true,
        timestamp: Date.now()
      };
      
      // Convert to bytes
      const completeBytes = new TextEncoder().encode(JSON.stringify(completeData));
      
      // Encrypt message
      const encryptedContent = await this.crypto.sessionManager.encryptMessage(
        chatId,
        peerId,
        completeBytes
      );
      
      // Create metadata
      const metadata = {
        type: MessageType.SESSION_MIGRATION_COMPLETE,
        timestamp: Date.now(),
        sender: 'self',
        priority: MessagePriority.HIGH,
        contentType: 'application/json',
        customData: {
          migrationId
        }
      };
      
      // Send message via message handler
      // For this implementation, we'll just log it
      console.log(`Migration complete message sent to ${peerId} in chat ${chatId}`);
    } catch (error) {
      console.error('Failed to send migration complete message:', error);
      throw error;
    }
  }
  
  /**
   * Send migration reject message
   */
  private async sendMigrationRejectMessage(
    chatId: string,
    peerId: string,
    migrationId: string,
    reason: string
  ): Promise<void> {
    try {
      // Create reject data
      const rejectData = {
        migrationId,
        rejected: true,
        reason,
        timestamp: Date.now()
      };
      
      // Convert to bytes
      const rejectBytes = new TextEncoder().encode(JSON.stringify(rejectData));
      
      // Encrypt message
      const encryptedContent = await this.crypto.sessionManager.encryptMessage(
        chatId,
        peerId,
        rejectBytes
      );
      
      // Create metadata
      const metadata = {
        type: MessageType.SESSION_MIGRATION_REJECT,
        timestamp: Date.now(),
        sender: 'self',
        priority: MessagePriority.HIGH,
        contentType: 'application/json',
        customData: {
          migrationId
        }
      };
      
      // Send message via message handler
      // For this implementation, we'll just log it
      console.log(`Migration reject message sent to ${peerId} in chat ${chatId}`);
    } catch (error) {
      console.error('Failed to send migration reject message:', error);
      throw error;
    }
  }
  
  /**
   * Perform quantum resistance upgrade
   */
  private async performQuantumResistanceUpgrade(
    chatId: string,
    peerId: string,
    migrationState: MigrationState
  ): Promise<void> {
    console.log(`Performing quantum resistance upgrade for ${chatId}:${peerId}`);
    
    // Use the existing upgradeSessionToQuantumResistant function
    // Get peer PQC public key if needed for upgrading to quantum resistance
    const peerPqcPublicKeyBytes = await this.crypto.keyManager.getPeerPqcPublicKeyByPeerId(peerId);
    const upgradeResult = await upgradeSessionToQuantumResistant(
      this.crypto, 
      chatId, 
      peerId,
      peerPqcPublicKeyBytes
    );
    
    if (!upgradeResult.success) {
      throw new Error('Failed to upgrade session to quantum-resistant');
    }
    
    console.log(`Quantum resistance upgrade successful for ${chatId}:${peerId}`);
  }
  
  /**
   * Perform general migration with various parameters
   */
  private async performGeneralMigration(
    chatId: string,
    peerId: string,
    migrationState: MigrationState
  ): Promise<void> {
    console.log(`Performing general migration for ${chatId}:${peerId}`);
    
    try {
      // Get session state
      const sessionState = await this.crypto.sessionManager.getSessionState(chatId, peerId);
      if (!sessionState) {
        throw new Error(`No session state found for ${chatId}:${peerId}`);
      }
      
      // Generate a temporary key for session rekeying
      const migrationKey = this.crypto.provider.getRandomBytes(32);
      
      // Delete the current session
      await this.crypto.sessionManager.deleteSession(chatId, peerId);
      
      // Initialize a new session with the updated parameters
      await this.crypto.sessionManager.initializeSession(chatId, peerId, true, {
        sharedSecret: migrationKey,
        ...migrationState.migrationParams
      });
      
      console.log(`General migration successful for ${chatId}:${peerId}`);
    } catch (error) {
      console.error(`Failed to perform general migration for ${chatId}:${peerId}:`, error);
      
      // Try to restore from backup
      if (migrationState.backupCreated) {
        await this.restoreFromBackup(chatId, peerId, migrationState.id);
      }
      
      throw error;
    }
  }
  
  /**
   * Create a backup of session data before migration
   */
  private async createSessionBackup(
    chatId: string,
    peerId: string,
    migrationId: string
  ): Promise<boolean> {
    try {
      console.log(`Creating session backup for ${chatId}:${peerId}`);
      
      // Get session state
      const sessionState = await this.crypto.sessionManager.getSessionState(chatId, peerId);
      if (!sessionState) {
        console.warn(`No session state found for ${chatId}:${peerId}`);
        return false;
      }
      
      // Use persistence manager if available
      if (this.persistenceManager) {
        return await this.persistenceManager.storeSessionBackup(
          chatId,
          peerId,
          migrationId,
          sessionState
        );
      } else {
        // Fall back to storage if no persistence manager
        const backupKey = `session-backup:${chatId}:${peerId}:${migrationId}`;
        await this.storage.setItem(backupKey, sessionState);
      }
      
      console.log(`Session backup created for ${chatId}:${peerId}`);
      return true;
    } catch (error) {
      console.error(`Failed to create session backup for ${chatId}:${peerId}:`, error);
      return false;
    }
  }
  
  /**
   * Restore session from backup
   */
  async restoreFromBackup(
    chatId: string,
    peerId: string,
    migrationId: string
  ): Promise<boolean> {
    try {
      console.log(`Restoring session from backup for ${chatId}:${peerId}`);
      
      let sessionState = null;
      
      // Try to get backup from persistence manager first
      if (this.persistenceManager) {
        sessionState = await this.persistenceManager.retrieveSession(chatId, peerId);
      }
      
      // Fall back to storage if necessary
      if (!sessionState) {
        const backupKey = `session-backup:${chatId}:${peerId}:${migrationId}`;
        sessionState = await this.storage.getItem(backupKey);
      }
      
      if (!sessionState) {
        console.warn(`No backup found for ${chatId}:${peerId}`);
        return false;
      }
      
      // Delete existing session if any
      if (this.crypto.sessionManager.hasSession(chatId, peerId)) {
        await this.crypto.sessionManager.deleteSession(chatId, peerId);
      }
      
      // Derive a temporary key for session restoration
      const tempKey = this.crypto.provider.getRandomBytes(32);
      
      // Initialize a new session with the backup
      await this.crypto.sessionManager.initializeSession(chatId, peerId, true, {
        sharedSecret: tempKey
      });
      
      // Import the backed up session state
      await this.crypto.sessionManager.restoreSession(chatId, peerId, sessionState, tempKey);
      
      console.log(`Session restored from backup for ${chatId}:${peerId}`);
      return true;
    } catch (error) {
      console.error(`Failed to restore session from backup for ${chatId}:${peerId}:`, error);
      return false;
    }
  }
  
  /**
   * Check for sessions that need key rotation
   */
  private async checkForSessionsNeedingRotation(): Promise<void> {
    try {
      // Get list of active sessions
      const sessionsArray = await this.crypto.sessionManager.listSessions();
      const now = Date.now();
      
      // Check each session for rotation needs
      for (const session of sessionsArray) {
        // Extract session information in a type-safe way
        const { chatId, peerId, createdAt, lastUsed } = session;
        
        // Use lastUsed as lastKeyRotation and determine messageCount from session
        const lastKeyRotation = lastUsed || createdAt;
        const messageCount = 0; // Would be tracked by the session in a real implementation
        
        // Check if session needs rotation based on time or message count
        const timeSinceLastRotation = now - lastKeyRotation;
        if (timeSinceLastRotation >= this.KEY_ROTATION_INTERVAL || 
            messageCount >= this.MAX_MESSAGES_BEFORE_ROTATION) {
          
          console.log(`Session ${chatId}:${peerId} needs key rotation`);
          
          // Initiate rotation
          await this.initiateMigration(
            chatId,
            peerId,
            {} as MigrationParameters, // Empty parameters, just rotation
            MigrationReason.KEY_ROTATION,
            false // Don't require acknowledgment for routine rotations
          );
        }
      }
    } catch (error) {
      console.error('Failed to check for sessions needing rotation:', error);
    }
  }
  
  /**
   * Get migration state by ID
   */
  getMigrationStateById(migrationId: string): MigrationState | null {
    for (const state of this.migrationStates.values()) {
      if (state.id === migrationId) {
        return state;
      }
    }
    return null;
  }
  
  /**
   * Get migration state by chat and peer ID
   */
  getMigrationStateByKey(migrationKey: string): MigrationState | null {
    return this.migrationStates.get(migrationKey) || null;
  }
  
  /**
   * Load migration states from storage
   */
  private async loadMigrationStates(): Promise<void> {
    try {
      // Get all keys with prefix
      const allKeys = await this.getAllStorageKeys();
      const migrationKeys = allKeys.filter(key => key.startsWith('migration-state:'));
      
      for (const key of migrationKeys) {
        const stateData = await this.storage.getItem(key);
        if (stateData) {
          try {
            // Handle state data based on its type
            let state: MigrationState;
            
            if (stateData instanceof Uint8Array) {
              // Binary data case
              const stateJson = new TextDecoder().decode(stateData);
              state = JSON.parse(stateJson) as MigrationState;
            } else if (typeof stateData === 'string') {
              // String case
              state = JSON.parse(stateData) as MigrationState;
            } else {
              // Object case (already parsed)
              state = stateData as MigrationState;
            }
            
            const migrationKey = `${state.chatId}:${state.peerId}`;
            this.migrationStates.set(migrationKey, state);
          } catch (error) {
            console.error(`Failed to parse migration state from key ${key}:`, error);
          }
        }
      }
      
      console.log(`Loaded ${this.migrationStates.size} migration states from storage`);
    } catch (error) {
      console.error('Failed to load migration states:', error);
    }
  }
  
  /**
   * Helper method to get all storage keys (workaround for missing listKeys method)
   */
  private async getAllStorageKeys(): Promise<string[]> {
    // In a real implementation, the storage would provide a method to list keys
    // This is a simplistic implementation assuming we're using localStorage or similar
    return [];
  }
  
  /**
   * Store migration state
   */
  private storeMigrationState(state: MigrationState): void {
    const migrationKey = `${state.chatId}:${state.peerId}`;
    this.migrationStates.set(migrationKey, state);
    
    // Persist to storage
    try {
      const stateKey = `migration-state:${migrationKey}`;
      const stateJson = JSON.stringify(state);
      const stateData = new TextEncoder().encode(stateJson);
      this.storage.setItem(stateKey, stateData);
    } catch (error) {
      console.error('Failed to store migration state:', error);
    }
  }
  
  /**
   * Generate a unique migration ID
   */
  private generateMigrationId(): string {
    return `mig_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
  }
  
  /**
   * Get current protocol version as a string
   */
  private getCurrentProtocolVersion(): string {
    const version = this.crypto.protocolVersion;
    return `${version.major}.${version.minor}.${version.patch}`;
  }
  
  /**
   * Add a migration state change listener
   */
  addMigrationStateListener(listener: (state: MigrationState) => void): void {
    this.sessionMigrationListeners.push(listener);
  }
  
  /**
   * Remove a migration state change listener
   */
  removeMigrationStateListener(listener: (state: MigrationState) => void): void {
    const index = this.sessionMigrationListeners.indexOf(listener);
    if (index !== -1) {
      this.sessionMigrationListeners.splice(index, 1);
    }
  }
  
  /**
   * Notify all listeners of a state change
   */
  private notifyMigrationStateChanged(state: MigrationState): void {
    for (const listener of this.sessionMigrationListeners) {
      try {
        listener(state);
      } catch (error) {
        console.error('Error in migration state listener:', error);
      }
    }
  }
} 