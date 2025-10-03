/**
 * @fileoverview Key Rotation Utilities
 * Provides functionality for secure key rotation and management
 */

import { CryptoCore } from './crypto-core';
import { SecureStorage } from './secure-storage';
import { CryptoProvider } from './providers';
import { CryptoLogger } from './logging';
import { CryptoError, KeyDerivationError } from './errors';
import { CryptoPerformance } from './performance';

/**
 * Key metadata
 */
export interface KeyMetadata {
  id: string;
  version: number;
  createdAt: number;
  expiresAt: number | null;
  algorithm: string;
  usage: string[];
  rotationPolicy: RotationPolicy;
  previousKeyId?: string;
  nextKeyId?: string;
}

/**
 * Key rotation policy
 */
export interface RotationPolicy {
  intervalDays: number;
  gracePeriodDays: number;
  autoRotate: boolean;
}

/**
 * Default rotation policy: rotate every 90 days with 30 day grace period
 */
export const DEFAULT_ROTATION_POLICY: RotationPolicy = {
  intervalDays: 90,
  gracePeriodDays: 30,
  autoRotate: true
};

/**
 * Key rotation manager
 */
export class KeyRotationManager {
  private storage: SecureStorage;
  private provider: CryptoProvider;
  private logger = CryptoLogger.getInstance();
  private performance = CryptoPerformance.getInstance();
  private keyMetadata: Map<string, KeyMetadata> = new Map();
  private keyPrefix = 'key-rotation:';
  private metadataPrefix = 'key-rotation-meta:';

  constructor(storage: SecureStorage, provider: CryptoProvider) {
    this.storage = storage;
    this.provider = provider;
  }

  /**
   * Initialize the key rotation manager, loading all key metadata
   */
  public async initialize(): Promise<void> {
    try {
      // Load all key metadata from storage
      await this.loadAllKeyMetadata();
      
      // Check for keys that need rotation
      await this.checkForRotationNeeded();
      
      this.logger.info('KeyRotation', 'Key rotation manager initialized successfully');
    } catch (error) {
      this.logger.error('KeyRotation', 'Failed to initialize key rotation manager', error as Error);
      throw new CryptoError('Failed to initialize key rotation manager');
    }
  }

  /**
   * Generate a new key with associated metadata
   */
  public async generateKey(
    keyId: string,
    algorithm: string,
    usage: string[],
    rotationPolicy: RotationPolicy = DEFAULT_ROTATION_POLICY
  ): Promise<Uint8Array> {
    return this.performance.measure(
      'generateKey',
      async () => {
        // Check if key already exists
        if (this.keyMetadata.has(keyId)) {
          throw new CryptoError(`Key with ID ${keyId} already exists`);
        }

        // Generate new key material
        const keyMaterial = CryptoCore.getRandomBytes(32);

        // Create metadata
        const metadata: KeyMetadata = {
          id: keyId,
          version: 1,
          createdAt: Date.now(),
          expiresAt: rotationPolicy.intervalDays > 0 
            ? Date.now() + (rotationPolicy.intervalDays * 24 * 60 * 60 * 1000)
            : null,
          algorithm,
          usage,
          rotationPolicy
        };

        // Store key and metadata
        await this.storeKey(keyId, keyMaterial, metadata);

        this.logger.info('KeyRotation', `Generated new key: ${keyId}`, { algorithm, usage });
        return keyMaterial;
      },
      { keyId, algorithm, usage }
    );
  }

  /**
   * Retrieve a key by ID, handling rotation if needed
   */
  public async getKey(keyId: string): Promise<Uint8Array> {
    // Check if key exists
    const metadata = this.keyMetadata.get(keyId);
    if (!metadata) {
      throw new CryptoError(`Key with ID ${keyId} not found`);
    }

    // Check if key needs rotation
    if (this.shouldRotate(metadata)) {
      if (metadata.rotationPolicy.autoRotate) {
        this.logger.info('KeyRotation', `Key ${keyId} requires rotation, rotating automatically`);
        await this.rotateKey(keyId);
        return this.getKey(keyId); // Get the new key
      } else {
        this.logger.warn('KeyRotation', `Key ${keyId} requires rotation but auto-rotate is disabled`);
      }
    }

    // Retrieve key
    const keyHandle = `${this.keyPrefix}${keyId}`;
    const keyMaterial = await this.storage.retrieveKey(keyHandle);
    if (!keyMaterial) {
      throw new CryptoError(`Key data for ${keyId} not found in storage`);
    }

    return keyMaterial;
  }

  /**
   * Rotate a key, generating a new version and updating links
   */
  public async rotateKey(keyId: string): Promise<string> {
    return this.performance.measure(
      'rotateKey',
      async () => {
        // Get current key metadata
        const metadata = this.keyMetadata.get(keyId);
        if (!metadata) {
          throw new CryptoError(`Key with ID ${keyId} not found`);
        }

        // Get current key material
        const currentKeyMaterial = await this.getKey(keyId);

        // Generate new key ID for the rotated key
        const newKeyId = `${keyId}:v${metadata.version + 1}`;

        // Generate new key material using old key as entropy source
        const salt = CryptoCore.getRandomBytes(16);
        const newKeyMaterial = await CryptoCore.deriveKey(
          currentKeyMaterial,
          salt,
          `rotation:${keyId}:${metadata.version + 1}`
        );

        // Create new metadata
        const newMetadata: KeyMetadata = {
          id: newKeyId,
          version: metadata.version + 1,
          createdAt: Date.now(),
          expiresAt: metadata.rotationPolicy.intervalDays > 0 
            ? Date.now() + (metadata.rotationPolicy.intervalDays * 24 * 60 * 60 * 1000)
            : null,
          algorithm: metadata.algorithm,
          usage: metadata.usage,
          rotationPolicy: metadata.rotationPolicy,
          previousKeyId: keyId
        };

        // Update old metadata to point to new key
        metadata.nextKeyId = newKeyId;
        await this.updateKeyMetadata(keyId, metadata);

        // Store new key and metadata
        await this.storeKey(newKeyId, newKeyMaterial, newMetadata);

        this.logger.info('KeyRotation', `Rotated key ${keyId} to ${newKeyId}`, {
          oldVersion: metadata.version,
          newVersion: newMetadata.version
        });

        return newKeyId;
      },
      { keyId }
    );
  }

  /**
   * Delete a key and its metadata
   */
  public async deleteKey(keyId: string): Promise<void> {
    // Check if key exists
    const metadata = this.keyMetadata.get(keyId);
    if (!metadata) {
      throw new CryptoError(`Key with ID ${keyId} not found`);
    }

    // Delete key and metadata from storage
    const keyHandle = `${this.keyPrefix}${keyId}`;
    const metadataHandle = `${this.metadataPrefix}${keyId}`;
    
    await this.storage.deleteKey(keyHandle);
    await this.storage.deleteKey(metadataHandle);
    
    // Remove from local cache
    this.keyMetadata.delete(keyId);

    this.logger.info('KeyRotation', `Deleted key: ${keyId}`);
  }

  /**
   * Get key metadata
   */
  public getKeyMetadata(keyId: string): KeyMetadata | undefined {
    return this.keyMetadata.get(keyId);
  }

  /**
   * List all keys
   */
  public listKeys(): KeyMetadata[] {
    return Array.from(this.keyMetadata.values());
  }

  /**
   * List expired keys
   */
  public listExpiredKeys(): KeyMetadata[] {
    const now = Date.now();
    return this.listKeys().filter(
      metadata => metadata.expiresAt !== null && metadata.expiresAt < now
    );
  }

  /**
   * List keys requiring rotation
   */
  public listKeysNeedingRotation(): KeyMetadata[] {
    return this.listKeys().filter(metadata => this.shouldRotate(metadata));
  }

  /**
   * Store a key and its metadata
   */
  private async storeKey(keyId: string, keyMaterial: Uint8Array, metadata: KeyMetadata): Promise<void> {
    // Store key material
    const keyHandle = `${this.keyPrefix}${keyId}`;
    await this.storage.storeKey(keyMaterial);

    // Store metadata
    const metadataHandle = `${this.metadataPrefix}${keyId}`;
    const metadataBytes = new TextEncoder().encode(JSON.stringify(metadata));
    await this.storage.storeKey(metadataBytes);

    // Add to local cache
    this.keyMetadata.set(keyId, metadata);
  }

  /**
   * Update key metadata
   */
  private async updateKeyMetadata(keyId: string, metadata: KeyMetadata): Promise<void> {
    // Store updated metadata
    const metadataHandle = `${this.metadataPrefix}${keyId}`;
    const metadataBytes = new TextEncoder().encode(JSON.stringify(metadata));
    await this.storage.storeKey(metadataBytes);

    // Update local cache
    this.keyMetadata.set(keyId, metadata);
  }

  /**
   * Load all key metadata from storage
   */
  private async loadAllKeyMetadata(): Promise<void> {
    // This is a placeholder - in a real implementation, you would
    // enumerate all keys in storage with the metadata prefix
    // and load them into the map
    
    // For now, we'll just initialize an empty map
    this.keyMetadata = new Map();
    
    this.logger.info('KeyRotation', 'Loaded key metadata from storage');
  }

  /**
   * Check if keys need rotation
   */
  private async checkForRotationNeeded(): Promise<void> {
    const keysNeedingRotation = this.listKeysNeedingRotation();
    
    if (keysNeedingRotation.length > 0) {
      this.logger.warn('KeyRotation', `${keysNeedingRotation.length} keys need rotation`, {
        keys: keysNeedingRotation.map(m => m.id)
      });
      
      // Auto-rotate keys if policy allows
      for (const metadata of keysNeedingRotation) {
        if (metadata.rotationPolicy.autoRotate) {
          try {
            await this.rotateKey(metadata.id);
          } catch (error) {
            this.logger.error('KeyRotation', `Failed to auto-rotate key ${metadata.id}`, error as Error);
          }
        }
      }
    }
  }

  /**
   * Check if a key should be rotated based on its metadata
   */
  private shouldRotate(metadata: KeyMetadata): boolean {
    if (metadata.expiresAt === null) {
      return false; // No expiration, no rotation needed
    }
    
    const now = Date.now();
    // Get the rotation date, which is expiration date minus grace period
    const rotationDate = metadata.expiresAt - (metadata.rotationPolicy.gracePeriodDays * 24 * 60 * 60 * 1000);
    
    return now >= rotationDate;
  }

  /**
   * Derive a key from another key
   */
  public async deriveKeyFromKey(
    baseKeyId: string,
    derivationContext: string,
    algorithm: string,
    usage: string[]
  ): Promise<{ keyId: string, keyMaterial: Uint8Array }> {
    return this.performance.measure(
      'deriveKeyFromKey',
      async () => {
        // Get base key
        const baseKey = await this.getKey(baseKeyId);
        const baseMetadata = this.keyMetadata.get(baseKeyId);
        
        if (!baseMetadata) {
          throw new KeyDerivationError(`Base key metadata not found: ${baseKeyId}`);
        }
        
        // Create derived key ID
        const derivedKeyId = `${baseKeyId}:derived:${derivationContext}`;
        
        // Derive key material
        const salt = CryptoCore.getRandomBytes(16);
        const derivedKeyMaterial = await CryptoCore.deriveKey(
          baseKey,
          salt,
          `derive:${baseKeyId}:${derivationContext}`
        );
        
        // Create metadata for derived key
        const metadata: KeyMetadata = {
          id: derivedKeyId,
          version: 1,
          createdAt: Date.now(),
          expiresAt: baseMetadata.expiresAt, // Inherits expiration from base key
          algorithm,
          usage,
          rotationPolicy: {
            ...baseMetadata.rotationPolicy,
            autoRotate: false // Derived keys don't auto-rotate
          }
        };
        
        // Store derived key and metadata
        await this.storeKey(derivedKeyId, derivedKeyMaterial, metadata);
        
        this.logger.info('KeyRotation', `Derived key ${derivedKeyId} from ${baseKeyId}`);
        
        return {
          keyId: derivedKeyId,
          keyMaterial: derivedKeyMaterial
        };
      },
      { baseKeyId, derivationContext, algorithm, usage }
    );
  }
} 