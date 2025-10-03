import { SecureStorageInterface, SecurityLevel, HardwareKeyStorage } from './secure-storage-interface';
import { ErrorInfo, ErrorSeverity, RecoveryAction } from '../error/error-mapping';
import { RateLimiter } from '../utils/rate-limiter';
import { MFAProvider } from '../utils/mfa-provider';
import { AuditLogger } from '../utils/audit-logger';

/**
 * Recovery method types supported by the system
 */
export enum RecoveryMethod {
  TOKEN = 'token',           // Recovery using a single token
  SHARDS = 'shards',        // Shamir's Secret Sharing based recovery
  BACKUP = 'backup',        // Encrypted backup based recovery
  HARDWARE = 'hardware'     // Hardware-based recovery (TPM/SE)
}

/**
 * Interface for recovery tokens
 */
interface RecoveryAttempt {
  timestamp: number;
  ip: string;
  success: boolean;
  method: string;
}

interface RecoveryToken {
  id: string;
  keyId: string;
  expiresAt: number;
  maxAttempts: number;
  attempts: RecoveryAttempt[];
  mfaRequired: boolean;
  mfaVerified: boolean;
}

/**
 * Interface for key shards
 */
interface KeyShard {
  id: string;
  shard: Uint8Array;
  hash: string;
  index: number;
  timestamp: number;
  metadata: {
    threshold: number;
    totalShards: number;
    keyId: string;
  };
}

/**
 * Interface for key backups
 */
interface KeyBackup {
  id: string;
  encryptedData: string;
  iv: string;
  salt: string;
  metadata: {
    timestamp: number;
    version: string;
    method: string;
    keyId: string;
  };
}

interface BackupLocation {
  id: string;
  type: 'local' | 'remote' | 'hardware';
  path: string;
  lastVerified: number;
  status: 'active' | 'failed' | 'pending';
  metadata: {
    encryption: string;
    compression: string;
    version: string;
  };
}

interface BackupVerification {
  timestamp: number;
  success: boolean;
  location: string;
  error?: string;
  hash: string;
}

/**
 * Comprehensive key recovery system supporting multiple recovery methods
 */
export class KeyRecoverySystem {
  private readonly secureStorage: SecureStorageInterface;
  private readonly recoveryTokens: Map<string, RecoveryToken>;
  private readonly keyShards: Map<string, Set<KeyShard>>;
  private readonly keyBackups: Map<string, KeyBackup>;
  private readonly rateLimiter: RateLimiter;
  private readonly mfaProvider: MFAProvider;
  private readonly auditLogger: AuditLogger;
  
  private readonly maxRecoveryAttempts: number = 3;
  private readonly tokenExpiration: number = 24 * 60 * 60 * 1000; // 24 hours
  private readonly minShardThreshold: number = 3;
  private readonly defaultNumShards: number = 5;
  private readonly backupLocations: Map<string, BackupLocation>;
  private readonly backupVerifications: Map<string, BackupVerification[]>;
  private readonly backupRotationInterval: number = 7 * 24 * 60 * 60 * 1000; // 7 days
  
  constructor(
    secureStorage: SecureStorageInterface,
    mfaProvider: MFAProvider,
    auditLogger: AuditLogger
  ) {
    this.secureStorage = secureStorage;
    this.recoveryTokens = new Map();
    this.keyShards = new Map();
    this.keyBackups = new Map();
    this.rateLimiter = new RateLimiter({
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxAttempts: 5
    });
    this.mfaProvider = mfaProvider;
    this.auditLogger = auditLogger;
    this.backupLocations = new Map();
    this.backupVerifications = new Map();
  }

  /**
   * Generate a recovery token with privacy-preserving features
   */
  async generateRecoveryToken(
    keyId: string,
    options: {
      mfaRequired?: boolean;
      expiresIn?: number;
      maxAttempts?: number;
    } = {}
  ): Promise<{ tokenId: string; expiresAt: number }> {
    const tokenId = crypto.randomUUID();
    const expiresAt = Date.now() + (options.expiresIn || 24 * 60 * 60 * 1000); // Default 24 hours

    const token: RecoveryToken = {
      id: tokenId,
        keyId,
      expiresAt,
      maxAttempts: options.maxAttempts || 3,
      attempts: [],
      mfaRequired: options.mfaRequired || false,
      mfaVerified: false
    };

    this.recoveryTokens.set(tokenId, token);
    await this.auditLogger.log('recovery_token_generated', {
      tokenId,
      keyId,
      expiresAt
    });

    return { tokenId, expiresAt };
  }

  /**
   * Verify recovery token with privacy-preserving checks
   */
  private async verifyRecoveryToken(
    tokenId: string,
    ip: string
  ): Promise<{ valid: boolean; error?: string }> {
    const token = this.recoveryTokens.get(tokenId);
    if (!token) {
      return { valid: false, error: 'Invalid recovery token' };
    }

    if (Date.now() > token.expiresAt) {
      await this.auditLogger.log('recovery_token_expired', { tokenId });
      return { valid: false, error: 'Recovery token expired' };
    }

    if (token.attempts.length >= token.maxAttempts) {
      await this.auditLogger.log('recovery_attempts_exceeded', { tokenId });
      return { valid: false, error: 'Maximum recovery attempts exceeded' };
    }

    const rateLimitResult = await this.rateLimiter.checkLimit(ip);
    if (!rateLimitResult.allowed) {
      await this.auditLogger.log('recovery_rate_limited', { tokenId, ip });
      return { valid: false, error: 'Too many recovery attempts' };
    }

    return { valid: true };
  }

  /**
   * Recover a key with privacy-preserving authentication
   */
  async recoverKey(
    tokenId: string,
    password: string,
    ip: string,
    mfaCode?: string
  ): Promise<{ success: boolean; key?: Uint8Array; error?: string }> {
    try {
      // Verify token
      const tokenVerification = await this.verifyRecoveryToken(tokenId, ip);
      if (!tokenVerification.valid) {
        return { success: false, error: tokenVerification.error };
      }

      const token = this.recoveryTokens.get(tokenId)!;

      // Record attempt
      token.attempts.push({
        timestamp: Date.now(),
        ip,
        success: false,
        method: 'password'
      });

      // Verify MFA if required
      if (token.mfaRequired && !token.mfaVerified) {
        if (!mfaCode) {
          return { success: false, error: 'MFA code required' };
      }

        const mfaValid = await this.mfaProvider.verifyCode(mfaCode, tokenId);
        if (!mfaValid) {
          await this.auditLogger.log('recovery_mfa_failed', { tokenId });
          return { success: false, error: 'Invalid MFA code' };
        }

        token.mfaVerified = true;
      }

      // Get backup
      const backup = this.keyBackups.get(token.keyId);
      if (!backup) {
        await this.auditLogger.log('recovery_backup_not_found', { tokenId });
        return { success: false, error: 'Backup not found' };
      }

      // Derive encryption key from password
      const salt = new Uint8Array(Buffer.from(backup.salt, 'base64'));
      const encryptionKey = await this.deriveKey(password, salt);

      // Decrypt the key
      const iv = new Uint8Array(Buffer.from(backup.iv, 'base64'));
      const encryptedData = new Uint8Array(Buffer.from(backup.encryptedData, 'base64'));
      
      const decryptedKey = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        encryptionKey,
        encryptedData
      );

      // Update attempt record
      token.attempts[token.attempts.length - 1].success = true;
      await this.auditLogger.log('recovery_successful', { tokenId });

      return { success: true, key: new Uint8Array(decryptedKey) };
    } catch (error) {
      await this.auditLogger.log('recovery_failed', {
        tokenId,
        error: error.message
      });
      return { success: false, error: error.message };
    }
  }

  /**
   * Revoke a recovery token
   */
  async revokeRecoveryToken(tokenId: string): Promise<void> {
    const token = this.recoveryTokens.get(tokenId);
    if (token) {
      this.recoveryTokens.delete(tokenId);
      await this.auditLogger.log('recovery_token_revoked', { tokenId });
    }
  }

  /**
   * Get recovery token status (without exposing sensitive data)
   */
  async getRecoveryTokenStatus(tokenId: string): Promise<{
    valid: boolean;
    expiresAt: number;
    attemptsRemaining: number;
    mfaRequired: boolean;
    mfaVerified: boolean;
  }> {
    const token = this.recoveryTokens.get(tokenId);
    if (!token) {
      return {
        valid: false,
        expiresAt: 0,
        attemptsRemaining: 0,
        mfaRequired: false,
        mfaVerified: false
      };
    }

    return {
      valid: Date.now() <= token.expiresAt,
      expiresAt: token.expiresAt,
      attemptsRemaining: token.maxAttempts - token.attempts.length,
      mfaRequired: token.mfaRequired,
      mfaVerified: token.mfaVerified
    };
  }

  /**
   * Generate key shards using Shamir's Secret Sharing
   */
  async generateKeyShards(
    keyId: string,
    key: Uint8Array,
    numShards: number = this.defaultNumShards,
    threshold: number = this.minShardThreshold
  ): Promise<KeyShard[]> {
    try {
      // Validate parameters
      if (threshold > numShards) {
        throw new Error('Threshold cannot be greater than number of shards');
      }
      if (threshold < this.minShardThreshold) {
        throw new Error(`Threshold must be at least ${this.minShardThreshold}`);
      }

      // Convert key to hex for sharing
      const keyHex = Buffer.from(key).toString('hex');
      
      // Generate shards using Shamir's Secret Sharing
      const shards = this.generateShares(keyHex, numShards, threshold);
      
      // Create key shards with metadata
      const keyShards: KeyShard[] = await Promise.all(
        shards.map(async (shard, index) => {
          const shardStr = new TextDecoder().decode(shard);
          const shardObj: KeyShard = {
            id: crypto.randomUUID(),
            shard,
            hash: await this.calculateHash(shard),
            index,
            timestamp: Date.now(),
            metadata: {
              threshold,
              totalShards: numShards,
              keyId
            }
          };
          return shardObj;
        })
      );

      // Store shards
      const shardSet = new Set(keyShards);
      this.keyShards.set(keyId, shardSet);

      // Store each shard securely
      await Promise.all(keyShards.map(shard => {
        const shardData = new TextEncoder().encode(JSON.stringify({
          ...shard,
          shard: Buffer.from(shard.shard).toString('base64')  // Convert Uint8Array to base64 for storage
        }));
        return this.secureStorage.storeKey(
          `key_shard_${shard.id}`,
          shardData
        );
      }));

      return keyShards;
    } catch (error) {
      throw new Error(`Failed to generate key shards: ${error.message}`);
    }
  }

  /**
   * Recover a key using shards
   */
  async recoverWithShards(shards: KeyShard[]): Promise<{ success: boolean; key?: Uint8Array; error?: string }> {
    try {
      // Validate shards
      if (!this.validateShards(shards)) {
        throw new Error('Invalid or corrupted shards');
      }

      // Check if we have enough shards
      const { threshold } = shards[0].metadata;
      if (shards.length < threshold) {
        throw new Error(`Not enough shards. Need at least ${threshold}`);
      }

      // Verify shard integrity
      for (const shard of shards) {
        const hash = await this.calculateHash(shard.shard);
        if (hash !== shard.hash) {
          throw new Error(`Shard integrity check failed for shard ${shard.id}`);
        }
      }

      // Convert shards back to strings for combining
      const shardStrings = shards.map(s => 
        new TextDecoder().decode(s.shard)
      );

      // Combine shards to recover the key
      const keyHex = this.combineShares(shardStrings);
      const key = Buffer.from(keyHex, 'hex');

      return { success: true, key: new Uint8Array(key) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Create an encrypted backup of a key
   */
  async createKeyBackup(
    keyId: string,
    key: Uint8Array,
    password: string,
    options: {
      locations?: string[];
      verifyAfterBackup?: boolean;
    } = {}
  ): Promise<{ success: boolean; backupId?: string; error?: string }> {
    try {
      // Generate backup
      const backupResult = await this.createSingleBackup(keyId, key, password);
      if (!backupResult.success) {
        return backupResult;
      }

      const backupId = backupResult.backupId!;
      const backup = this.keyBackups.get(backupId)!;
      
      // Store in all specified locations
      const locations = options.locations || Array.from(this.backupLocations.keys());
      const backupPromises = locations.map(async locationId => {
        const location = this.backupLocations.get(locationId);
        if (!location) {
          await this.auditLogger.log('backup_location_not_found', { locationId });
          return;
        }

        try {
          await this.storeBackupInLocation(backup, location);
          location.status = 'active';
          location.lastVerified = Date.now();
        } catch (error) {
          location.status = 'failed';
          await this.auditLogger.log('backup_storage_failed', {
            locationId,
            error: error.message
          });
        }
      });

      await Promise.all(backupPromises);

      // Verify backup if requested
      if (options.verifyAfterBackup) {
        await this.verifyBackup(backupId);
      }

      return { success: true, backupId };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Store backup in a specific location
   */
  private async storeBackupInLocation(
    backup: KeyBackup,
    location: BackupLocation
  ): Promise<void> {
    const backupData = new TextEncoder().encode(JSON.stringify(backup));
    
    switch (location.type) {
      case 'local':
        await this.secureStorage.storeKey(
          `${location.path}/backup_${backup.id}`,
          backupData
        );
        break;
      case 'remote':
        // Implement remote storage (e.g., cloud storage)
        // This would typically involve encrypting the backup again
        // with a location-specific key before storage
        throw new Error('Remote backup not implemented');
      case 'hardware':
        // Implement hardware storage (e.g., TPM)
        // This would involve secure hardware operations
        throw new Error('Hardware backup not implemented');
      default:
        throw new Error(`Unsupported backup location type: ${location.type}`);
    }
  }

  /**
   * Verify a backup's integrity
   */
  async verifyBackup(backupId: string): Promise<{
    success: boolean;
    verifiedLocations: string[];
    failedLocations: string[];
  }> {
      const backup = this.keyBackups.get(backupId);
      if (!backup) {
        throw new Error('Backup not found');
      }

    const verifiedLocations: string[] = [];
    const failedLocations: string[] = [];

    for (const [locationId, location] of this.backupLocations) {
      try {
        const verification = await this.verifyBackupInLocation(backup, location);
        
        // Store verification result
        const verifications = this.backupVerifications.get(backupId) || [];
        verifications.push(verification);
        this.backupVerifications.set(backupId, verifications);

        if (verification.success) {
          verifiedLocations.push(locationId);
          location.status = 'active';
          location.lastVerified = Date.now();
        } else {
          failedLocations.push(locationId);
          location.status = 'failed';
        }
      } catch (error) {
        failedLocations.push(locationId);
        location.status = 'failed';
        await this.auditLogger.log('backup_verification_failed', {
          backupId,
          locationId,
          error: error.message
        });
      }
    }

    return {
      success: verifiedLocations.length > 0,
      verifiedLocations,
      failedLocations
    };
  }

  /**
   * Verify backup in a specific location
   */
  private async verifyBackupInLocation(
    backup: KeyBackup,
    location: BackupLocation
  ): Promise<BackupVerification> {
    let storedBackup: KeyBackup;
    
    try {
      switch (location.type) {
        case 'local':
          const data = await this.secureStorage.get(
            `${location.path}/backup_${backup.id}`
          );
          if (!data) {
            throw new Error('Backup not found in location');
          }
          storedBackup = JSON.parse(new TextDecoder().decode(data)) as KeyBackup;
          break;
        default:
          throw new Error(`Unsupported location type: ${location.type}`);
      }

      // Verify backup integrity
      const isEqual = this.compareBackups(backup, storedBackup);
      const hash = await this.calculateHash(
        new TextEncoder().encode(JSON.stringify(storedBackup))
      );

      return {
        timestamp: Date.now(),
        success: isEqual,
        location: location.id,
        hash,
        ...(isEqual ? {} : { error: 'Backup verification failed' })
      };
    } catch (error) {
      return {
        timestamp: Date.now(),
        success: false,
        location: location.id,
        hash: '',
        error: error.message
      };
    }
  }

  /**
   * Compare two backups for equality
   */
  private compareBackups(backup1: KeyBackup, backup2: KeyBackup): boolean {
    return (
      backup1.id === backup2.id &&
      backup1.encryptedData === backup2.encryptedData &&
      backup1.iv === backup2.iv &&
      backup1.salt === backup2.salt &&
      backup1.metadata.version === backup2.metadata.version
    );
  }

  /**
   * Rotate backups
   */
  async rotateBackups(): Promise<void> {
    const now = Date.now();
    
    for (const [backupId, backup] of this.keyBackups) {
      // Check if backup needs rotation
      if (now - backup.metadata.timestamp > this.backupRotationInterval) {
        try {
          // Restore the key from backup
          const restoreResult = await this.restoreFromBackup(backupId, 'rotation');
          if (!restoreResult.success || !restoreResult.key) {
            throw new Error('Failed to restore key for rotation');
    }

          // Create new backup
          const newBackup = await this.createSingleBackup(
            backup.metadata.keyId,
            restoreResult.key,
            'rotation'
          );

          if (newBackup.success) {
            // Verify new backup
            await this.verifyBackup(newBackup.backupId!);

            // Delete old backup
            this.keyBackups.delete(backupId);
            await this.auditLogger.log('backup_rotated', {
              oldBackupId: backupId,
              newBackupId: newBackup.backupId
            });
          }
        } catch (error) {
          await this.auditLogger.log('backup_rotation_failed', {
            backupId,
            error: error.message
          });
        }
      }
    }
  }

  /**
   * Get backup status
   */
  async getBackupStatus(backupId: string): Promise<{
    exists: boolean;
    locations: BackupLocation[];
    lastVerified: number;
    verificationStatus: {
      success: boolean;
      verifiedLocations: string[];
      failedLocations: string[];
    };
  }> {
    const backup = this.keyBackups.get(backupId);
    if (!backup) {
      return {
        exists: false,
        locations: [],
        lastVerified: 0,
        verificationStatus: {
          success: false,
          verifiedLocations: [],
          failedLocations: []
        }
      };
    }

    const verifications = this.backupVerifications.get(backupId) || [];
    const lastVerification = verifications[verifications.length - 1];

    return {
      exists: true,
      locations: Array.from(this.backupLocations.values()),
      lastVerified: lastVerification?.timestamp || 0,
      verificationStatus: {
        success: lastVerification?.success || false,
        verifiedLocations: verifications
          .filter(v => v.success)
          .map(v => v.location),
        failedLocations: verifications
          .filter(v => !v.success)
          .map(v => v.location)
      }
    };
  }

  /**
   * Utility method to derive an encryption key from a password
   */
  private async deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const passwordBuffer = encoder.encode(password);

    // Import password as key material
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      passwordBuffer,
      'PBKDF2',
      false,
      ['deriveBits', 'deriveKey']
    );

    // Derive key using PBKDF2
    return await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  /**
   * Utility method to calculate hash of data
   */
  private async calculateHash(data: Uint8Array): Promise<string> {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Buffer.from(new Uint8Array(hashBuffer)).toString('hex');
  }

  /**
   * Validate a set of key shards
   */
  private validateShards(shards: KeyShard[]): boolean {
    if (!shards.length) return false;
    
    const firstShard = shards[0];
    const { threshold, totalShards, keyId } = firstShard.metadata;
    
    return shards.every(shard => 
      shard.metadata.threshold === threshold &&
      shard.metadata.totalShards === totalShards &&
      shard.metadata.keyId === keyId &&
      shard.index < totalShards &&
      shard.shard instanceof Uint8Array  // Verify shard data type
    );
  }

  /**
   * Generate shares using Shamir's Secret Sharing
   * Note: This is a simplified version. In production, use a well-tested SSS library
   */
  private generateShares(secret: string, numShares: number, threshold: number): Uint8Array[] {
    // Placeholder for actual SSS implementation
    // In production, use a library like secrets.js-grempe
    const shares: Uint8Array[] = [];
    for (let i = 0; i < numShares; i++) {
      const shareStr = `share_${i}_${secret.slice(0, 10)}`;
      shares.push(new TextEncoder().encode(shareStr));
    }
    return shares;
  }

  /**
   * Combine shares to recover the secret
   * Note: This is a simplified version. In production, use a well-tested SSS library
   */
  private combineShares(shares: string[]): string {
    // Placeholder for actual SSS implementation
    // In production, use a library like secrets.js-grempe
    const firstShare = shares[0];
    return firstShare.split('_')[2];
  }

  /**
   * Create a single backup
   */
  private async createSingleBackup(
    keyId: string,
    key: Uint8Array,
    password: string
  ): Promise<{ success: boolean; backupId?: string; error?: string }> {
    try {
      // Generate salt for key derivation
      const salt = crypto.getRandomValues(new Uint8Array(16));
      
      // Derive encryption key from password
      const encryptionKey = await this.deriveKey(password, salt);
      
      // Generate IV for encryption
      const iv = crypto.getRandomValues(new Uint8Array(12));
      
      // Encrypt the key
      const encryptedData = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        encryptionKey,
        key
      );

      // Create backup object
      const backup: KeyBackup = {
        id: crypto.randomUUID(),
        encryptedData: Buffer.from(new Uint8Array(encryptedData)).toString('base64'),
        iv: Buffer.from(iv).toString('base64'),
        salt: Buffer.from(salt).toString('base64'),
        metadata: {
          timestamp: Date.now(),
          version: '1.0',
          method: 'AES-GCM',
          keyId
        }
      };

      // Store backup
      this.keyBackups.set(backup.id, backup);
      const backupData = new TextEncoder().encode(JSON.stringify(backup));
      await this.secureStorage.storeKey(
        `key_backup_${backup.id}`,
        backupData
      );

      return { success: true, backupId: backup.id };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Restore a key from backup
   */
  async restoreFromBackup(
    backupId: string,
    password: string
  ): Promise<{ success: boolean; key?: Uint8Array; error?: string }> {
    try {
      // Get backup
      const backup = this.keyBackups.get(backupId);
      if (!backup) {
        throw new Error('Backup not found');
      }

      // Derive encryption key from password
      const salt = new Uint8Array(Buffer.from(backup.salt, 'base64'));
      const encryptionKey = await this.deriveKey(password, salt);

      // Decrypt the key
      const iv = new Uint8Array(Buffer.from(backup.iv, 'base64'));
      const encryptedData = new Uint8Array(Buffer.from(backup.encryptedData, 'base64'));
      
      const decryptedKey = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        encryptionKey,
        encryptedData
      );

      return { success: true, key: new Uint8Array(decryptedKey) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
} 