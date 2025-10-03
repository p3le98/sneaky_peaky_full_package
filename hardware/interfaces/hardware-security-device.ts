/**
 * Interface for hardware security devices that can be used with Sneaky Peaky Chat
 * This provides a common abstraction for various hardware security devices like
 * FIDO2 keys, smart cards, TPMs, and HSMs.
 */

export enum SecurityLevel {
  MAXIMUM = 'MAXIMUM',
  HIGH = 'HIGH',
  STANDARD = 'STANDARD',
  BASIC = 'BASIC'
}

export enum KeyType {
  SIGNING = 'SIGNING',
  ENCRYPTION = 'ENCRYPTION',
  AUTHENTICATION = 'AUTHENTICATION',
  ATTESTATION = 'ATTESTATION'
}

export enum StorageLocation {
  SECURE_ELEMENT = 'SECURE_ELEMENT',
  TPM = 'TPM',
  HSM = 'HSM',
  SOFTWARE = 'SOFTWARE'
}

export interface KeyAttributes {
  id: string;
  type: KeyType;
  algorithm: string;
  location: StorageLocation;
  createdAt: Date;
  exportable: boolean;
  metadata?: Record<string, any>;
}

export interface AttestationResult {
  isValid: boolean;
  level: SecurityLevel;
  attestationData?: ArrayBuffer;
  certificateChain?: string[];
  error?: string;
}

export interface HardwareSecurityDevice {
  /**
   * Get the device information
   * @returns Promise with device details
   */
  getDeviceInfo(): Promise<{
    name: string;
    manufacturer: string;
    serialNumber?: string;
    firmwareVersion?: string;
    isEnabled: boolean;
    supportedAlgorithms: string[];
    securityLevel: SecurityLevel;
  }>;

  /**
   * Check if the device is available and ready
   * @returns Promise resolving to boolean indicating availability
   */
  isAvailable(): Promise<boolean>;

  /**
   * Generate a new key pair on the device
   * @param type Type of key to generate
   * @param algorithm Cryptographic algorithm to use
   * @param options Additional key generation options
   * @returns Promise with the key ID and attributes
   */
  generateKey(
    type: KeyType,
    algorithm: string,
    options?: {
      exportable?: boolean;
      userVerification?: boolean;
      keyName?: string;
      metadata?: Record<string, any>;
    }
  ): Promise<KeyAttributes>;

  /**
   * Sign data using a key stored on the device
   * @param keyId ID of the key to use for signing
   * @param data Data to sign
   * @param options Additional signing options
   * @returns Promise with the signature as ArrayBuffer
   */
  sign(
    keyId: string,
    data: ArrayBuffer,
    options?: {
      algorithm?: string;
      userVerification?: boolean;
    }
  ): Promise<ArrayBuffer>;

  /**
   * Verify a signature using a key stored on the device
   * @param keyId ID of the key to use for verification
   * @param data Original data that was signed
   * @param signature Signature to verify
   * @param options Additional verification options
   * @returns Promise resolving to boolean indicating if signature is valid
   */
  verify(
    keyId: string,
    data: ArrayBuffer,
    signature: ArrayBuffer,
    options?: {
      algorithm?: string;
    }
  ): Promise<boolean>;

  /**
   * Encrypt data using a key stored on the device
   * @param keyId ID of the key to use for encryption
   * @param data Data to encrypt
   * @param options Additional encryption options
   * @returns Promise with the encrypted data as ArrayBuffer
   */
  encrypt?(
    keyId: string,
    data: ArrayBuffer,
    options?: {
      algorithm?: string;
      iv?: ArrayBuffer;
      aad?: ArrayBuffer;
    }
  ): Promise<ArrayBuffer>;

  /**
   * Decrypt data using a key stored on the device
   * @param keyId ID of the key to use for decryption
   * @param data Data to decrypt
   * @param options Additional decryption options
   * @returns Promise with the decrypted data as ArrayBuffer
   */
  decrypt?(
    keyId: string,
    data: ArrayBuffer,
    options?: {
      algorithm?: string;
      iv?: ArrayBuffer;
      aad?: ArrayBuffer;
    }
  ): Promise<ArrayBuffer>;

  /**
   * Get attestation for the device or a specific key
   * @param keyId Optional ID of the key to attest
   * @param challenge Optional challenge to include in attestation
   * @returns Promise with attestation information
   */
  getAttestation(
    keyId?: string,
    challenge?: ArrayBuffer
  ): Promise<AttestationResult>;

  /**
   * List all keys stored on the device
   * @returns Promise with array of key attributes
   */
  listKeys(): Promise<KeyAttributes[]>;

  /**
   * Delete a key from the device
   * @param keyId ID of the key to delete
   * @returns Promise resolving to boolean indicating success
   */
  deleteKey(keyId: string): Promise<boolean>;

  /**
   * Close the connection to the device
   * @returns Promise resolving when connection is closed
   */
  close(): Promise<void>;
} 