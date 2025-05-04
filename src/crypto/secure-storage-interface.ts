/**
 * Interface for secure storage operations
 */
export interface SecureStorageInterface {
  /**
   * Store a key with the given ID
   * @param keyId The unique identifier for the key
   * @param keyData The key data to store
   * @returns Promise that resolves when the key is stored
   */
  storeKey(keyId: string, keyData: Uint8Array): Promise<void>;

  /**
   * Retrieve a key by its ID
   * @param keyId The unique identifier for the key
   * @returns Promise that resolves to the key data, or undefined if not found
   */
  retrieveKey(keyId: string): Promise<Uint8Array | undefined>;

  /**
   * Delete a key by its ID
   * @param keyId The unique identifier for the key
   * @returns Promise that resolves when the key is deleted
   */
  deleteKey(keyId: string): Promise<void>;

  /**
   * Check if a key exists
   * @param keyId The unique identifier for the key
   * @returns Promise that resolves to true if the key exists
   */
  hasKey(keyId: string): Promise<boolean>;

  /**
   * List all stored key IDs
   * @returns Promise that resolves to an array of key IDs
   */
  listKeys(): Promise<string[]>;

  /**
   * Clear all stored keys
   * @returns Promise that resolves when all keys are cleared
   */
  clear(): Promise<void>;

  /**
   * Get the total number of stored keys
   * @returns Promise that resolves to the number of keys
   */
  size(): Promise<number>;

  /**
   * Get metadata for a key
   * @param keyId The unique identifier for the key
   * @returns Promise that resolves to the key metadata, or undefined if not found
   */
  getKeyMetadata(keyId: string): Promise<Record<string, any> | undefined>;

  /**
   * Update metadata for a key
   * @param keyId The unique identifier for the key
   * @param metadata The metadata to update
   * @returns Promise that resolves when the metadata is updated
   */
  updateKeyMetadata(keyId: string, metadata: Record<string, any>): Promise<void>;

  /**
   * Securely wipe memory containing sensitive data
   * @param data The data to wipe
   * @returns Promise that resolves when the data is wiped
   */
  secureWipe(data: Uint8Array): Promise<void>;

  /**
   * Perform constant-time comparison of two arrays
   * @param a First array
   * @param b Second array
   * @returns True if arrays are equal
   */
  constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean;

  /**
   * Get the storage type/implementation name
   * @returns The storage type name
   */
  getStorageType(): string;

  /**
   * Get the storage capacity in bytes
   * @returns Promise that resolves to the storage capacity
   */
  getCapacity(): Promise<number>;

  /**
   * Get the available storage space in bytes
   * @returns Promise that resolves to the available space
   */
  getAvailableSpace(): Promise<number>;

  /**
   * Check if the storage is encrypted
   * @returns True if the storage is encrypted
   */
  isEncrypted(): boolean;

  /**
   * Get the encryption algorithm used
   * @returns The encryption algorithm name
   */
  getEncryptionAlgorithm(): string;

  /**
   * Get the key derivation function used
   * @returns The key derivation function name
   */
  getKeyDerivationFunction(): string;

  /**
   * Get the storage security level
   * @returns The security level
   */
  getSecurityLevel(): SecurityLevel;
}

/**
 * Security level for storage implementations
 */
export enum SecurityLevel {
  HIGH = 'high',     // Hardware-backed where available
  MEDIUM = 'medium', // WebCrypto backed
  LOW = 'low'        // Memory-hardened only
}

/**
 * Interface for hardware-backed key storage
 */
export interface HardwareKeyStorage {
  /**
   * Check if hardware security is available
   * @returns Promise that resolves to true if hardware security is available
   */
  isHardwareSecurityAvailable(): Promise<boolean>;

  /**
   * Generate a hardware-backed key
   * @param keyId Unique identifier for the key
   * @returns Promise resolving to the key handle
   */
  generateKey(keyId: string): Promise<string>;

  /**
   * Sign data using a hardware-backed key
   * @param keyHandle Handle of the key to use
   * @param data Data to sign
   * @returns Promise resolving to the signature
   */
  sign(keyHandle: string, data: Uint8Array): Promise<Uint8Array>;

  /**
   * Verify a signature using a hardware-backed key
   * @param keyHandle Handle of the key to use
   * @param data Original data
   * @param signature Signature to verify
   * @returns Promise resolving to true if signature is valid
   */
  verify(keyHandle: string, data: Uint8Array, signature: Uint8Array): Promise<boolean>;
} 