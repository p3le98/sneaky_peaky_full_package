import { SecureStorageInterface, SecurityLevel, HardwareKeyStorage } from './secure-storage-interface';
import { ErrorInfo, ErrorSeverity, RecoveryAction } from '../error/error-mapping';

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
interface RecoveryToken {
  id: string;
  token: string;
  keyId: string;
  createdAt: number;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  metadata: Record<string, any>;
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

/**
 * Comprehensive key recovery system supporting multiple recovery methods
 */
export class KeyRecoverySystem {
  private readonly secureStorage: SecureStorageInterface;
  private readonly recoveryTokens: Map<string, RecoveryToken>;
  private readonly keyShards: Map<string, Set<KeyShard>>;
  private readonly keyBackups: Map<string, KeyBackup>;
  
  private readonly maxRecoveryAttempts: number = 3;
  private readonly tokenExpiration: number = 24 * 60 * 60 * 1000; // 24 hours
  private readonly minShardThreshold: number = 3;
  private readonly defaultNumShards: number = 5;
  
  constructor(secureStorage: SecureStorageInterface) {
    this.secureStorage = secureStorage;
    this.recoveryTokens = new Map();
    this.keyShards = new Map();
    this.keyBackups = new Map();
  }

  /**
   * Generate a recovery token for a key
   */
  async generateRecoveryToken(keyId: string, metadata: Record<string, any> = {}): Promise<string> {
    try {
      // Generate cryptographically secure token
      const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
      const token = Buffer.from(tokenBytes).toString('base64url');
      
      // Create recovery token with metadata
      const recoveryToken: RecoveryToken = {
        id: crypto.randomUUID(),
        token,
        keyId,
        createdAt: Date.now(),
        expiresAt: Date.now() + this.tokenExpiration,
        attempts: 0,
        maxAttempts: this.maxRecoveryAttempts,
        metadata
      };
      
      // Store token securely
      this.recoveryTokens.set(token, recoveryToken);
      const tokenData = new TextEncoder().encode(JSON.stringify(recoveryToken));
      await this.secureStorage.storeKey(
        `recovery_token_${recoveryToken.id}`,
        tokenData
      );
      
      return token;
    } catch (error) {
      throw new Error(`Failed to generate recovery token: ${error.message}`);
    }
  }

  /**
   * Recover a key using a recovery token
   */
  async recoverWithToken(token: string): Promise<{ success: boolean; key?: Uint8Array; newToken?: string; error?: string }> {
    try {
      // Validate and get recovery token
      const recoveryToken = this.recoveryTokens.get(token);
      if (!recoveryToken) {
        throw new Error('Invalid recovery token');
      }

      // Check expiration
      if (Date.now() > recoveryToken.expiresAt) {
        throw new Error('Recovery token has expired');
      }

      // Check attempts
      if (recoveryToken.attempts >= recoveryToken.maxAttempts) {
        throw new Error('Maximum recovery attempts exceeded');
      }

      // Increment attempts
      recoveryToken.attempts++;
      this.recoveryTokens.set(token, recoveryToken);

      // Retrieve the key
      const key = await this.secureStorage.retrieveKey(recoveryToken.keyId);
      if (!key) {
        throw new Error('Key not found');
      }

      // Generate new recovery token
      const newToken = await this.generateRecoveryToken(recoveryToken.keyId, recoveryToken.metadata);

      // Delete old token
      this.recoveryTokens.delete(token);
      await this.secureStorage.deleteKey(`recovery_token_${recoveryToken.id}`);

      return { success: true, key, newToken };
    } catch (error) {
      return { success: false, error: error.message };
    }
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
} 