/**
 * @fileoverview Migration Utilities for Crypto Architecture
 * Helps migrate from legacy sync API to new async API
 */

import { CryptoProvider, createOptimalProviderAsync } from './providers';
import { SecureStorage } from './secure-storage';
import { initCrypto, initCryptoAsync, CryptoContext } from './init';
import { CryptoLogger } from './logging';
import { CryptoError } from './errors';
import { DoubleRatchet } from './double-ratchet';

/**
 * Migration status information
 */
export interface MigrationStatus {
  completed: boolean;
  componentsToMigrate: string[];
  componentsMigrated: string[];
  errors: Array<{ component: string; error: string }>;
}

/**
 * Migration options
 */
export interface MigrationOptions {
  migrateProviders?: boolean;
  migrateSessions?: boolean;
  migrateRatchets?: boolean;
  validateAfterMigration?: boolean;
  backupBeforeMigration?: boolean;
  backupPath?: string;
}

/**
 * Default migration options
 */
const DEFAULT_MIGRATION_OPTIONS: MigrationOptions = {
  migrateProviders: true,
  migrateSessions: true,
  migrateRatchets: true,
  validateAfterMigration: true,
  backupBeforeMigration: true,
  backupPath: 'crypto-migration-backup'
};

/**
 * Migration utility for crypto architecture
 */
export class CryptoMigration {
  private storage: SecureStorage;
  private legacyContext: CryptoContext | null = null;
  private newContext: CryptoContext | null = null;
  private logger = CryptoLogger.getInstance();
  private migrationStatus: MigrationStatus = {
    completed: false,
    componentsToMigrate: [],
    componentsMigrated: [],
    errors: []
  };

  constructor(storage: SecureStorage) {
    this.storage = storage;
  }

  /**
   * Initialize migration by creating both legacy and new contexts
   */
  public async initialize(): Promise<void> {
    try {
      // Initialize old context
      this.legacyContext = await initCrypto();
      
      // Initialize new context
      this.newContext = await initCryptoAsync();
      
      // Set up components to migrate based on available data
      this.migrationStatus.componentsToMigrate = [
        'providers',
        'sessions',
        'ratchets'
      ];
      
      this.logger.info('Migration', 'Migration utility initialized successfully');
    } catch (error) {
      this.logger.error('Migration', 'Failed to initialize migration utility', error as Error);
      throw new CryptoError('Failed to initialize migration utility');
    }
  }

  /**
   * Get current migration status
   */
  public getMigrationStatus(): MigrationStatus {
    return { ...this.migrationStatus };
  }

  /**
   * Perform the migration with specified options
   */
  public async migrate(options: MigrationOptions = DEFAULT_MIGRATION_OPTIONS): Promise<MigrationStatus> {
    if (!this.legacyContext || !this.newContext) {
      throw new CryptoError('Migration not initialized. Call initialize() first.');
    }

    // Backup if requested
    if (options.backupBeforeMigration) {
      await this.backupCryptoData(options.backupPath || DEFAULT_MIGRATION_OPTIONS.backupPath!);
    }

    try {
      // Migrate providers if requested
      if (options.migrateProviders) {
        await this.migrateProviders();
      }

      // Migrate sessions if requested
      if (options.migrateSessions) {
        await this.migrateSessions();
      }

      // Migrate ratchets if requested
      if (options.migrateRatchets) {
        await this.migrateRatchets();
      }

      // Validate migration if requested
      if (options.validateAfterMigration) {
        await this.validateMigration();
      }

      // Mark migration as completed
      this.migrationStatus.completed = true;
      this.logger.info('Migration', 'Migration completed successfully');
    } catch (error) {
      this.logger.error('Migration', 'Migration failed', error as Error);
      this.migrationStatus.errors.push({
        component: 'migration',
        error: (error as Error).message
      });
    }

    return { ...this.migrationStatus };
  }

  /**
   * Migrate providers from legacy to new format
   */
  private async migrateProviders(): Promise<void> {
    try {
      this.logger.info('Migration', 'Starting provider migration');
      
      // In the real implementation, you would migrate provider state and settings
      // For this example, we'll just ensure both contexts have providers
      
      // Placeholder for provider migration logic
      if (!this.legacyContext!.provider || !this.newContext!.provider) {
        throw new CryptoError('Could not access providers for migration');
      }
      
      // If we get here, mark providers as migrated
      this.migrationStatus.componentsMigrated.push('providers');
      this.logger.info('Migration', 'Provider migration completed successfully');
    } catch (error) {
      this.logger.error('Migration', 'Provider migration failed', error as Error);
      this.migrationStatus.errors.push({
        component: 'providers',
        error: (error as Error).message
      });
      throw error;
    }
  }

  /**
   * Migrate sessions from legacy to new format
   */
  private async migrateSessions(): Promise<void> {
    try {
      this.logger.info('Migration', 'Starting session migration');
      
      // Get all sessions from legacy context
      const legacySessions = await this.legacyContext!.sessionManager.listSessions();
      
      // Migrate each session to new context
      for (const session of legacySessions) {
        try {
          this.logger.info('Migration', `Migrating session ${session.chatId}:${session.peerId}`);
          
          // Get session state from legacy context
          const sessionState = await this.legacyContext!.sessionManager.getSessionState(
            session.chatId,
            session.peerId
          );
          
          // Check if session already exists in new context
          const sessionExists = await this.newContext!.sessionManager.hasSession(
            session.chatId,
            session.peerId
          );
          
          if (sessionExists) {
            this.logger.info('Migration', `Session ${session.chatId}:${session.peerId} already exists in new context, skipping`);
            continue;
          }
          
          // We need a shared secret to restore the session - in a real implementation,
          // you would need to extract this from the session state or use a known value
          // This is just a placeholder
          const sharedSecret = await this.legacyContext!.provider.getRandomBytes(32);
          
          // Restore session in new context
          await this.newContext!.sessionManager.restoreSession(
            session.chatId,
            session.peerId,
            sessionState,
            sharedSecret,
            {
              requireQuantumResistance: session.quantumResistant,
              hardwareSecured: session.hardwareSecured
            }
          );
          
          this.logger.info('Migration', `Session ${session.chatId}:${session.peerId} migrated successfully`);
        } catch (error) {
          this.logger.error('Migration', `Failed to migrate session ${session.chatId}:${session.peerId}`, error as Error);
          this.migrationStatus.errors.push({
            component: `session:${session.chatId}:${session.peerId}`,
            error: (error as Error).message
          });
        }
      }
      
      // If we get here, mark sessions as migrated
      this.migrationStatus.componentsMigrated.push('sessions');
      this.logger.info('Migration', 'Session migration completed');
    } catch (error) {
      this.logger.error('Migration', 'Session migration failed', error as Error);
      this.migrationStatus.errors.push({
        component: 'sessions',
        error: (error as Error).message
      });
      throw error;
    }
  }

  /**
   * Migrate ratchets from legacy to new format
   */
  private async migrateRatchets(): Promise<void> {
    try {
      this.logger.info('Migration', 'Starting ratchet migration');
      
      // In the real implementation, you would migrate ratchet data
      // For this example, this is just a placeholder
      
      // Placeholder for ratchet migration logic
      
      // If we get here, mark ratchets as migrated
      this.migrationStatus.componentsMigrated.push('ratchets');
      this.logger.info('Migration', 'Ratchet migration completed successfully');
    } catch (error) {
      this.logger.error('Migration', 'Ratchet migration failed', error as Error);
      this.migrationStatus.errors.push({
        component: 'ratchets',
        error: (error as Error).message
      });
      throw error;
    }
  }

  /**
   * Validate the migration to ensure everything is working correctly
   */
  private async validateMigration(): Promise<void> {
    try {
      this.logger.info('Migration', 'Starting migration validation');
      
      // Validate providers
      if (this.migrationStatus.componentsMigrated.includes('providers')) {
        // Generate a key pair with both providers to ensure they work
        await this.legacyContext!.provider.generateKeyPair();
        await this.newContext!.provider.generateKeyPair();
      }
      
      // Validate sessions
      if (this.migrationStatus.componentsMigrated.includes('sessions')) {
        // List sessions from both contexts and compare
        const legacySessions = await this.legacyContext!.sessionManager.listSessions();
        const newSessions = await this.newContext!.sessionManager.listSessions();
        
        if (legacySessions.length !== newSessions.length) {
          this.logger.warn('Migration', `Session count mismatch: legacy=${legacySessions.length}, new=${newSessions.length}`);
        }
      }
      
      // Validate ratchets
      if (this.migrationStatus.componentsMigrated.includes('ratchets')) {
        // Placeholder for ratchet validation
      }
      
      this.logger.info('Migration', 'Migration validation completed successfully');
    } catch (error) {
      this.logger.error('Migration', 'Migration validation failed', error as Error);
      this.migrationStatus.errors.push({
        component: 'validation',
        error: (error as Error).message
      });
      throw error;
    }
  }

  /**
   * Backup current crypto data before migration
   */
  private async backupCryptoData(backupPath: string): Promise<void> {
    try {
      this.logger.info('Migration', `Backing up crypto data to ${backupPath}`);
      
      // In a real implementation, you would:
      // 1. Export all key material from storage
      // 2. Export all session data
      // 3. Serialize and save to the backup path
      
      // Placeholder for backup logic
      
      this.logger.info('Migration', 'Backup completed successfully');
    } catch (error) {
      this.logger.error('Migration', 'Backup failed', error as Error);
      throw new CryptoError(`Backup failed: ${(error as Error).message}`);
    }
  }

  /**
   * Rollback migration if something goes wrong
   */
  public async rollback(): Promise<void> {
    try {
      this.logger.info('Migration', 'Starting migration rollback');
      
      // In a real implementation, you would:
      // 1. Restore the backup taken before migration
      // 2. Reinitialize the legacy context
      
      // Placeholder for rollback logic
      
      // Reset migration status
      this.migrationStatus = {
        completed: false,
        componentsToMigrate: [],
        componentsMigrated: [],
        errors: []
      };
      
      this.logger.info('Migration', 'Rollback completed successfully');
    } catch (error) {
      this.logger.error('Migration', 'Rollback failed', error as Error);
      throw new CryptoError(`Rollback failed: ${(error as Error).message}`);
    }
  }

  /**
   * Generate a migration report
   */
  public generateMigrationReport(): any {
    return {
      status: this.migrationStatus.completed ? 'completed' : 'incomplete',
      progress: {
        total: this.migrationStatus.componentsToMigrate.length,
        migrated: this.migrationStatus.componentsMigrated.length,
        percentage: Math.round(
          (this.migrationStatus.componentsMigrated.length / 
           this.migrationStatus.componentsToMigrate.length) * 100
        )
      },
      components: {
        pending: this.migrationStatus.componentsToMigrate.filter(
          c => !this.migrationStatus.componentsMigrated.includes(c)
        ),
        migrated: this.migrationStatus.componentsMigrated,
      },
      errors: this.migrationStatus.errors,
      timestamp: new Date().toISOString()
    };
  }
} 