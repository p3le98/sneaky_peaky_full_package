/**
 * Hybrid Post-Quantum / Classical Encryption Module
 * 
 * This module implements hybrid encryption using:
 * - Kyber for post-quantum key encapsulation
 * - SPHINCS+ for post-quantum signatures
 * - RSA for classical encryption/signatures
 * - Custom hybrid packet format
 */

import { performance } from 'perf_hooks';
import { KyberAlgorithm } from './kyber';
import { SphincsAlgorithm } from './sphincs';
import { ClassicalCrypto } from './classical';

// Constants for packet layout
const PACKET_VERSION = 0x01;
const KYBER_CT_SIZE = 32; // Size of Kyber ciphertext in bytes
const SPHINCS_SIG_SIZE = 32; // Size of SPHINCS+ signature in bytes

// Type definitions
export interface HybridCryptoMetrics {
  kyberKeyGen: number;
  sphincsKeyGen: number;
  kyberEncrypt: number;
  kyberDecrypt: number;
  sphincsSign: number;
  sphincsVerify: number;
  classicEncrypt: number;
  classicDecrypt: number;
}

export interface KyberCiphertext {
  version: number; // For future compatibility
  kyberCiphertext: Uint8Array;
  classicCiphertext: Uint8Array;
}

export interface SphincsSignature {
  version: number; // For future compatibility
  sphincsSignature: Uint8Array;
  classicSignature: Uint8Array;
}

/**
 * Hybrid encryption using Kyber + Classical crypto
 */
export class HybridEncryption {
  private readonly kyber: KyberAlgorithm;
  private readonly sphincs: SphincsAlgorithm;
  private readonly classical: ClassicalCrypto;
  
  public metrics: HybridCryptoMetrics = {
    kyberKeyGen: 0,
    sphincsKeyGen: 0,
    kyberEncrypt: 0,
    kyberDecrypt: 0,
    sphincsSign: 0,
    sphincsVerify: 0,
    classicEncrypt: 0,
    classicDecrypt: 0
  };

  constructor() {
    this.kyber = new KyberAlgorithm();
    this.sphincs = new SphincsAlgorithm();
    this.classical = new ClassicalCrypto();
  }

  /**
   * Generate Kyber key pair
   * @returns {Promise<{publicKey: Uint8Array, secretKey: Uint8Array}>}
   */
  async generateKyberKeyPair(): Promise<{
    publicKey: Uint8Array;
    secretKey: Uint8Array;
  }> {
    const start = performance.now();
    
    // Generate Kyber key pair
    const keyPair = await this.kyber.generateKeyPair();
    
    const end = performance.now();
    this.metrics.kyberKeyGen = end - start;
    
    return keyPair;
  }

  /**
   * Generate SPHINCS+ key pair
   * @returns {Promise<{publicKey: Uint8Array, secretKey: Uint8Array}>}
   */
  async generateSphincsKeyPair(): Promise<{
    publicKey: Uint8Array;
    secretKey: Uint8Array;
  }> {
    const start = performance.now();
    
    // Generate SPHINCS+ key pair
    const keyPair = await this.sphincs.generateKeyPair();
    
    const end = performance.now();
    this.metrics.sphincsKeyGen = end - start;
    
    return keyPair;
  }

  /**
   * Generate hybrid key pair (both Kyber and SPHINCS+)
   * @returns {Promise<{kyberKeys: {publicKey: Uint8Array, secretKey: Uint8Array}, sphincsKeys: {publicKey: Uint8Array, secretKey: Uint8Array}}>}
   */
  async generateHybridKeyPair(): Promise<{
    kyberKeys: {
      publicKey: Uint8Array;
      secretKey: Uint8Array;
    };
    sphincsKeys: {
      publicKey: Uint8Array;
      secretKey: Uint8Array;
    };
  }> {
    // Generate both key pairs in parallel
    const [kyberKeys, sphincsKeys] = await Promise.all([
      this.generateKyberKeyPair(),
      this.generateSphincsKeyPair()
    ]);
    
    return {
      kyberKeys,
      sphincsKeys
    };
  }

  /**
   * Encrypt data using hybrid encryption (Kyber + Classical)
   * @param {Uint8Array} data - Data to encrypt
   * @param {Uint8Array} kyberPublicKey - Kyber public key
   * @returns {Promise<KyberCiphertext>} - Hybrid ciphertext
   */
  async encrypt(
    data: Uint8Array,
    kyberPublicKey: Uint8Array
  ): Promise<KyberCiphertext> {
    const start = performance.now();
    
    // 1. Encapsulate with Kyber to get shared secret and ciphertext
    const { sharedSecret, ciphertext } = await this.kyber.encapsulate(kyberPublicKey);
    
    // Use shared secret as session key for data encryption
    const sessionKey = sharedSecret;
    
    // 2. Encrypt data with classical encryption
    const classicCiphertext = await this.classicEncrypt(data, sessionKey);
    
    // 3. Construct hybrid packet
    const hybridPacket: KyberCiphertext = {
      version: 1, // Initial version
      kyberCiphertext: ciphertext,
      classicCiphertext
    };
    
    const end = performance.now();
    this.metrics.kyberEncrypt = end - start;
    
    return hybridPacket;
  }

  /**
   * Decrypt data using hybrid decryption (Kyber + Classical)
   * @param {KyberCiphertext} hybridPacket - Hybrid ciphertext
   * @param {Uint8Array} kyberSecretKey - Kyber secret key
   * @returns {Promise<Uint8Array>} - Decrypted data
   */
  async decrypt(
    hybridPacket: KyberCiphertext,
    kyberSecretKey: Uint8Array
  ): Promise<Uint8Array> {
    const start = performance.now();
    
    // Verify version
    if (hybridPacket.version !== 1) {
      throw new Error(`Unsupported hybrid packet version: ${hybridPacket.version}`);
    }
    
    // 1. Decapsulate with Kyber to recover shared secret
    const kyberSharedSecret = await this.kyber.decapsulate(
      hybridPacket.kyberCiphertext,
      kyberSecretKey
    );
    
    // Use shared secret as session key for data decryption
    const sessionKey = kyberSharedSecret;
    
    // 2. Decrypt data with classical decryption
    const decryptedData = await this.classicDecrypt(hybridPacket.classicCiphertext, kyberSharedSecret);
    
    const end = performance.now();
    this.metrics.kyberDecrypt = end - start;
    
    return decryptedData;
  }

  /**
   * Sign data using hybrid signature scheme (SPHINCS+ + Classical)
   * @param {Uint8Array} data - Data to sign
   * @param {Uint8Array} sphincsSecretKey - SPHINCS+ secret key
   * @returns {Promise<SphincsSignature>} - Hybrid signature
   */
  async sign(
    data: Uint8Array,
    sphincsSecretKey: Uint8Array
  ): Promise<SphincsSignature> {
    const start = performance.now();
    
    // 1. Sign with SPHINCS+
    const sphincsSignature = await this.sphincs.sign(data, sphincsSecretKey);
    
    // 2. Sign the data using classical crypto
    const classicSignature = await this.classicSign(data, sphincsSecretKey);
    
    // 3. Construct hybrid signature
    const hybridSignature: SphincsSignature = {
      version: 1, // Initial version
      sphincsSignature,
      classicSignature
    };
    
    const end = performance.now();
    this.metrics.sphincsSign = end - start;
    
    return hybridSignature;
  }

  /**
   * Verify a hybrid signature
   * @param {Uint8Array} data - The signed data
   * @param {SphincsSignature} signaturePacket - The hybrid signature
   * @param {Uint8Array} sphincsPublicKey - SPHINCS+ public key
   * @returns {Promise<boolean>} - Whether the signature is valid
   */
  async verify(
    data: Uint8Array,
    signaturePacket: SphincsSignature,
    sphincsPublicKey: Uint8Array
  ): Promise<boolean> {
    const start = performance.now();
    
    // Verify version
    if (signaturePacket.version !== 1) {
      throw new Error(`Unsupported signature packet version: ${signaturePacket.version}`);
    }
    
    // 1. Verify SPHINCS+ signature
    const sphincsValid = await this.sphincs.verify(
      data,
      signaturePacket.sphincsSignature,
      sphincsPublicKey
    );
    
    // 2. Verify the signature using classical crypto
    const classicValid = await this.classicVerify(data, signaturePacket.classicSignature, sphincsPublicKey);
    
    const end = performance.now();
    this.metrics.sphincsVerify = end - start;
    
    // Both signatures must be valid
    return sphincsValid && classicValid;
  }

  /**
   * Encrypt data using classical cryptography
   * @param {Uint8Array} data - Data to encrypt
   * @param {Uint8Array} key - Encryption key
   * @returns {Promise<Uint8Array>} - Encrypted data
   */
  private async classicEncrypt(data: Uint8Array, key: Uint8Array): Promise<Uint8Array> {
    const start = performance.now();
    
    // Use the classical crypto module
    const result = await this.classical.encrypt(data, key);
    
    const end = performance.now();
    this.metrics.classicEncrypt = end - start;
    
    return result;
  }

  /**
   * Decrypt data using classical cryptography
   * @param {Uint8Array} encryptedData - Encrypted data
   * @param {Uint8Array} key - Decryption key
   * @returns {Promise<Uint8Array>} - Decrypted data
   */
  private async classicDecrypt(encryptedData: Uint8Array, key: Uint8Array): Promise<Uint8Array> {
    const start = performance.now();
    
    // Use the classical crypto module
    const result = await this.classical.decrypt(encryptedData, key);
    
    const end = performance.now();
    this.metrics.classicDecrypt = end - start;
    
    return result;
  }

  /**
   * Sign data using classical cryptography
   * @param {Uint8Array} data - Data to sign
   * @param {Uint8Array} key - Signing key
   * @returns {Promise<Uint8Array>} - Signature
   */
  private async classicSign(data: Uint8Array, key: Uint8Array): Promise<Uint8Array> {
    // In a real implementation, this would use a classical crypto library
    // For this example, we'll simulate classical signing
    return this.classical.sign(data, key);
  }

  /**
   * Verify a classical signature
   * @param {Uint8Array} data - The signed data
   * @param {Uint8Array} signature - The signature
   * @param {Uint8Array} key - Verification key
   * @returns {Promise<boolean>} - Whether the signature is valid
   */
  private async classicVerify(data: Uint8Array, signature: Uint8Array, key: Uint8Array): Promise<boolean> {
    // In a real implementation, this would use a classical crypto library
    // For this example, we'll simulate classical verification
    return this.classical.verify(data, signature, key);
  }

  /**
   * Serialize a Kyber ciphertext packet to binary
   * @param {KyberCiphertext} packet - The Kyber ciphertext packet
   * @returns {Uint8Array} - Serialized packet
   */
  serializeKyberCiphertext(packet: KyberCiphertext): Uint8Array {
    // Calculate total size
    const totalSize = 1 + packet.kyberCiphertext.length + packet.classicCiphertext.length;
    
    // Create output buffer
    const serialized = new Uint8Array(totalSize);
    
    // Write version
    serialized[0] = packet.version;
    
    // Write Kyber ciphertext
    serialized.set(packet.kyberCiphertext, 1);
    
    // Write classical ciphertext
    const offset = 1 + packet.kyberCiphertext.length;
    serialized.set(packet.classicCiphertext, offset);
    
    return serialized;
  }

  /**
   * Deserialize a Kyber ciphertext packet from binary
   * @param {Uint8Array} data - Serialized packet
   * @returns {KyberCiphertext} - Deserialized packet
   */
  deserializeKyberCiphertext(data: Uint8Array): KyberCiphertext {
    // Read version
    const version = data[0];
    
    // Read Kyber ciphertext (fixed size of 32 bytes)
    const kyberCiphertext = data.slice(1, 1 + 32);
    
    // Read classical ciphertext
    const offset = 1 + kyberCiphertext.length;
    const classicCiphertext = data.slice(offset);
    
    return {
      version,
      kyberCiphertext,
      classicCiphertext
    };
  }

  /**
   * Serialize a SPHINCS+ signature packet to binary
   * @param {SphincsSignature} packet - The SPHINCS+ signature packet
   * @returns {Uint8Array} - Serialized packet
   */
  serializeSphincsSignature(packet: SphincsSignature): Uint8Array {
    // Calculate total size
    const totalSize = 1 + packet.sphincsSignature.length + packet.classicSignature.length;
    
    // Create output buffer
    const serialized = new Uint8Array(totalSize);
    
    // Write version
    serialized[0] = packet.version;
    
    // Write SPHINCS+ signature
    serialized.set(packet.sphincsSignature, 1);
    
    // Write classical signature
    const offset = 1 + packet.sphincsSignature.length;
    serialized.set(packet.classicSignature, offset);
    
    return serialized;
  }

  /**
   * Deserialize a SPHINCS+ signature packet from binary
   * @param {Uint8Array} data - Serialized packet
   * @returns {SphincsSignature} - Deserialized packet
   */
  deserializeSphincsSignature(data: Uint8Array): SphincsSignature {
    // Read version
    const version = data[0];
    
    // Read SPHINCS+ signature (fixed size for specific parameter sets)
    // Here we use a placeholder size of 32 bytes
    const sphincsSignature = data.slice(1, 1 + 32);
    
    // Read classical signature
    const offset = 1 + sphincsSignature.length;
    const classicSignature = data.slice(offset);
    
    return {
      version,
      sphincsSignature,
      classicSignature
    };
  }
} 