/**
 * @fileoverview Crypto Provider Interface
 * Defines the core interfaces for cryptographic operations used by the Double Ratchet
 */

/**
 * Protocol version information
 */
export interface ProtocolVersion {
  /**
   * Major version number (incompatible changes)
   */
  major: number;
  
  /**
   * Minor version number (backwards-compatible changes)
   */
  minor: number;
  
  /**
   * Patch version number (bug fixes)
   */
  patch: number;
  
  /**
   * Features supported by this version
   */
  features: Set<string>;
}

/**
 * Key pair for Diffie-Hellman operations
 */
export interface DiffieHellmanKeyPair {
  /**
   * Public key
   */
  publicKey: Uint8Array;
  
  /**
   * Private key
   */
  privateKey: Uint8Array;
}

/**
 * Key pair for PQC KEM operations (e.g., Kyber)
 */
export interface PqcKeyPair {
  pqcPublicKey: Uint8Array;  // Serialized PQC public key components
  pqcPrivateKey: Uint8Array; // Serialized PQC private key components
}

/**
 * Interface for all cryptographic operations required by the Double Ratchet
 */
export interface CryptoProvider {
  /**
   * Name of the provider
   */
  readonly name: string;
  
  /**
   * Version of the provider implementation
   */
  readonly version: string;
  
  /**
   * Generate a key pair for the Diffie-Hellman ratchet
   */
  generateKeyPair(): Promise<DiffieHellmanKeyPair>;
  
  /**
   * Generate a key pair for PQC KEM operations
   */
  generatePqcKeyPair(): Promise<PqcKeyPair>;
  
  /**
   * Calculate a shared secret from a private key and a public key
   */
  calculateSharedSecret(privateKey: Uint8Array, publicKey: Uint8Array): Promise<Uint8Array>;
  
  /**
   * Derive a key from input key material
   */
  deriveKey(keyMaterial: Uint8Array, salt: Uint8Array, info: string): Promise<Uint8Array>;
  
  /**
   * Encrypt a message using a key
   */
  encrypt(key: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array>;
  
  /**
   * Decrypt a message using a key
   */
  decrypt(key: Uint8Array, ciphertext: Uint8Array): Promise<Uint8Array>;
  
  /**
   * Calculate a message authentication code
   */
  calculateMAC(key: Uint8Array, message: Uint8Array): Promise<Uint8Array>;
  
  /**
   * Verify a message authentication code
   */
  verifyMAC(key: Uint8Array, message: Uint8Array, mac: Uint8Array): Promise<boolean>;
  
  /**
   * Securely compare two byte arrays in constant time
   */
  constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean;
  
  /**
   * Securely wipe a byte array
   */
  secureWipe(data: Uint8Array): void;
  
  /**
   * Get a random byte array of the specified length
   */
  getRandomBytes(length: number): Uint8Array;
  
  /**
   * Check if hardware security is available on this device
   * Optional method that providers may implement
   */
  isHardwareSecurityAvailable?(): Promise<boolean>;
}

/**
 * Crypto provider factory to create provider instances
 */
export class CryptoProviderFactory {
  private static providers: Map<string, new () => CryptoProvider> = new Map();
  
  /**
   * Register a crypto provider implementation
   */
  static registerProvider(name: string, providerClass: new () => CryptoProvider): void {
    this.providers.set(name, providerClass);
  }
  
  /**
   * Create a crypto provider instance by name
   */
  static createProvider(name: string): CryptoProvider {
    const ProviderClass = this.providers.get(name);
    if (!ProviderClass) {
      throw new Error(`Crypto provider '${name}' not found`);
    }
    return new ProviderClass();
  }
  
  /**
   * Get all registered provider names
   */
  static getProviderNames(): string[] {
    return Array.from(this.providers.keys());
  }
} 