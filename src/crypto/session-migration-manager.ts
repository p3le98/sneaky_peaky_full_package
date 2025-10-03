import { EventEmitter } from 'events';

export type MigrationReason = 
  | 'security_upgrade'
  | 'key_rotation'
  | 'protocol_upgrade'
  | 'user_requested';

export interface MigrationParameters {
  requireQuantumResistance: boolean;
  useHeaderEncryption: boolean;
  allowOutOfOrderMessages: boolean;
  maxMessageSize: number;
  protocolVersion: string;
  agreedExtensions: string[];
}

export interface SessionMigrationManager extends EventEmitter {
  /**
   * Initialize the migration manager
   */
  initialize(): Promise<void>;

  /**
   * Add a migration state listener
   */
  addMigrationStateListener(listener: (state: any) => void): void;

  /**
   * Remove a migration state listener
   */
  removeMigrationStateListener(listener: (state: any) => void): void;

  /**
   * Initiate a session migration
   */
  initiateMigration(
    chatId: string,
    peerId: string,
    targetParameters: MigrationParameters,
    reason: MigrationReason
  ): Promise<string>;

  /**
   * Accept a session migration
   */
  acceptMigration(migrationId: string): Promise<void>;

  /**
   * Reject a session migration
   */
  rejectMigration(migrationId: string, reason: string): Promise<void>;

  /**
   * Complete a session migration
   */
  completeMigration(migrationId: string): Promise<void>;
} 