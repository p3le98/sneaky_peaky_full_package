/**
 * @fileoverview Quantum-Resistant Crypto Provider 
 * Implementation using WebCrypto API and CRYSTALS-Kyber for key exchange
 */

import { CryptoProvider, DiffieHellmanKeyPair, PqcKeyPair } from './crypto-provider';
import { KyberX448Hybrid, PqcHybridPublicKey, PqcHybridPrivateKey, PqcEncapsulatedData } from '../pqc';
import { CryptoCore } from '../crypto-core';
import { 
  EncryptionError, 
  DecryptionError, 
  KeyDerivationError,
  KeyExchangeError,
  QuantumResistanceError,
  UnsupportedOperationError
} from '../errors';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/**
 * Quantum-resistant crypto provider using Kyber for key exchange
 */
export class QuantumResistantProvider implements CryptoProvider {
  readonly name = 'quantum-resistant';
  readonly version = '1.0.0';
  
  private readonly kyberHybrid: KyberX448Hybrid;
  
  constructor() {
    this.kyberHybrid = new KyberX448Hybrid();
  }
  
  /**
   * Generate a key pair for the quantum-resistant Diffie-Hellman ratchet (legacy, maps to PQC)
   */
  async generateKeyPair(): Promise<DiffieHellmanKeyPair> {
    try {
      const keys = await this.kyberHybrid.generate();
      const serializedPublicKey = textEncoder.encode(JSON.stringify(keys.pqcPublicKey));
      const serializedPrivateKey = textEncoder.encode(JSON.stringify(keys.pqcPrivateKey));
      
      return {
        publicKey: serializedPublicKey,
        privateKey: serializedPrivateKey
      };
    } catch (error) {
      throw new QuantumResistanceError('Failed to generate quantum-resistant key pair (via DH compat)', error as Error);
    }
  }
  
  /**
   * Generate a key pair for PQC KEM operations.
   */
  async generatePqcKeyPair(): Promise<PqcKeyPair> {
    try {
      const keys = await this.kyberHybrid.generate(); // Returns { pqcPublicKey: PqcHybridPublicKey, pqcPrivateKey: PqcHybridPrivateKey }
      // Assuming PqcHybridPublicKey and PqcHybridPrivateKey are objects that need JSON stringification
      // to be stored as single Uint8Array, consistent with generateKeyPair.
      const serializedPqcPublicKey = textEncoder.encode(JSON.stringify(keys.pqcPublicKey));
      const serializedPqcPrivateKey = textEncoder.encode(JSON.stringify(keys.pqcPrivateKey));
      
      return {
        pqcPublicKey: serializedPqcPublicKey,
        pqcPrivateKey: serializedPqcPrivateKey
      };
    } catch (error) {
      throw new QuantumResistanceError('Failed to generate PQC key pair', error as Error);
    }
  }
  
  /**
   * Calculate a shared secret from a private key and a public key using Kyber
   * Note: For Kyber, we don't directly calculate shared secrets like in DH.
   * Instead, we derive a shared secret from our existing keys.
   */
  async calculateSharedSecret(privateKey: Uint8Array, publicKey: Uint8Array): Promise<Uint8Array> {
    // This DH-style method is not directly compatible with KEMs.
    // KEMs require encapsulate/decapsulate steps which have side effects (ciphertext).
    // Higher-level logic (e.g., RatchetSessionManager) should use dedicated KEM methods.
    throw new UnsupportedOperationError('calculateSharedSecret is not suitable for PQC KEM provider. Use encapsulate/decapsulate.');
  }
  
  public async encapsulate(peerPublicKeyBytes: Uint8Array): Promise<{ sharedSecret: Uint8Array, encapsulatedDataBytes: Uint8Array }> {
    try {
      const peerPublicKey: PqcHybridPublicKey = JSON.parse(textDecoder.decode(peerPublicKeyBytes));
      const result = await this.kyberHybrid.encapsulate(peerPublicKey);
      // Serialize encapsulatedData for transmission/storage if needed by the interface
      const encapsulatedDataBytes = textEncoder.encode(JSON.stringify(result.encapsulatedData));
      return { sharedSecret: result.sharedSecret, encapsulatedDataBytes };
    } catch (error) {
      throw new KeyExchangeError('PQC KEM encapsulation failed', error as Error);
    }
  }

  public async decapsulate(encapsulatedDataBytes: Uint8Array, ownPrivateKeyBytes: Uint8Array): Promise<Uint8Array> {
    try {
      const encapsulatedData: PqcEncapsulatedData = JSON.parse(textDecoder.decode(encapsulatedDataBytes));
      const ownPrivateKey: PqcHybridPrivateKey = JSON.parse(textDecoder.decode(ownPrivateKeyBytes));
      return await this.kyberHybrid.decapsulate(encapsulatedData, ownPrivateKey);
    } catch (error) {
      throw new KeyExchangeError('PQC KEM decapsulation failed', error as Error);
    }
  }
  
  /**
   * Derive a key from input key material using quantum-resistant parameters
   */
  async deriveKey(keyMaterial: Uint8Array, salt: Uint8Array, info: string): Promise<Uint8Array> {
    try {
      // Use SHA-512 for post-quantum security
      // Still leverage the shared CryptoCore with quantum-safe prefixed info
      return await CryptoCore.deriveKey(keyMaterial, salt, `quantum-${info}`);
    } catch (error) {
      throw new KeyDerivationError('Failed to derive quantum-resistant key', error as Error);
    }
  }
  
  /**
   * Encrypt a message using a key with quantum-resistant parameters
   */
  async encrypt(key: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array> {
    try {
      // Use the Kyber implementation directly for encryption
      return await this.kyberHybrid.encrypt(plaintext, key);
    } catch (error) {
      throw new EncryptionError('Failed to encrypt with quantum-resistant algorithm', error as Error);
    }
  }
  
  /**
   * Decrypt a message using a key with quantum-resistant parameters
   */
  async decrypt(key: Uint8Array, ciphertext: Uint8Array): Promise<Uint8Array> {
    try {
      return await this.kyberHybrid.decrypt(ciphertext, key);
    } catch (error) {
      throw new DecryptionError('Failed to decrypt with quantum-resistant algorithm', error as Error);
    }
  }
  
  /**
   * Calculate a message authentication code using quantum-resistant parameters
   */
  async calculateMAC(key: Uint8Array, message: Uint8Array): Promise<Uint8Array> {
    try {
      return await CryptoCore.calculateMAC(key, message);
    } catch (error) {
      throw new EncryptionError('Failed to calculate quantum-resistant MAC', error as Error);
    }
  }
  
  /**
   * Verify a message authentication code
   */
  async verifyMAC(key: Uint8Array, message: Uint8Array, mac: Uint8Array): Promise<boolean> {
    try {
      return await CryptoCore.verifyMAC(key, message, mac);
    } catch (error) {
      // Don't throw on verification failure, just return false
      console.warn('Quantum-resistant MAC verification failed:', error);
      return false;
    }
  }
  
  /**
   * Securely compare two byte arrays in constant time
   */
  constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
    return CryptoCore.constantTimeEqual(a, b);
  }
  
  /**
   * Securely wipe a byte array
   */
  secureWipe(data: Uint8Array): void {
    CryptoCore.secureWipe(data);
  }
  
  /**
   * Get a random byte array of the specified length
   */
  getRandomBytes(length: number): Uint8Array {
    return CryptoCore.getRandomBytes(length);
  }
} 