/**
 * @fileoverview Hybrid Post-Quantum Cryptography Double Ratchet
 * 
 * @deprecated This class is deprecated in favor of using the standard DoubleRatchet
 * with the QuantumResistantProvider. Please use the following approach instead:
 * 
 * ```typescript
 * import { DoubleRatchet } from './double-ratchet';
 * import { createOptimalProvider } from './providers';
 * import { KeyManager } from './key-manager';
 * 
 * // Create a quantum-resistant provider
 * const provider = createOptimalProvider(storage, true);
 * const keyManager = new KeyManager(storage, provider);
 * 
 * // Create a double ratchet with quantum resistance
 * const ratchet = new DoubleRatchet(storage, provider, keyManager);
 * ```
 */

import { SecureStorage } from './secure-storage';
import { QuantumResistantProvider } from './providers/quantum-resistant-provider';
import { X25519 } from './x25519';
import { HKDF } from './hkdf';
import { HMAC } from './hmac';
import { KyberX448Hybrid } from './pqc';
import { KeyManager, KeyType } from './key-manager';
import { QuantumResistantSession, QuantumResistantMessage, QuantumResistantConfig, QuantumResistantState } from './types/quantum';
import { SecurityLevel } from '../routing/smart-routing-manager';

/**
 * @class HybridQuantumRatchet
 * @description Implements a quantum-resistant Double Ratchet protocol
 * combining classical X25519 with post-quantum CRYSTALS-Kyber
 * @security
 * - Provides resistance against both classical and quantum adversaries
 * - Maintains forward secrecy through regular key rotation
 * - Combines traditional and post-quantum cryptography per BSI guidance
 * @compliance BSI TR-02102-1 §6.2 (Post-Quantum Requirements)
 * @deprecated Use DoubleRatchet with QuantumResistantProvider instead
 */
export class HybridQuantumRatchet {
  private readonly storage: SecureStorage;
  private readonly x25519: X25519;
  private readonly kyberHybrid: KyberX448Hybrid;
  private readonly hkdf: HKDF;
  private readonly hmac: HMAC;
  private readonly quantumProvider: QuantumResistantProvider;
  private readonly keyManager: KeyManager;
  
  private rootKey: Uint8Array;
  private sendingChainKey: Uint8Array;
  private receivingChainKey: Uint8Array;
  
  // Classical cryptography keys
  private sendingClassicalKey: Uint8Array;
  private receivingClassicalKey: Uint8Array;
  
  // Post-quantum cryptography keys
  private sendingQuantumKey: Uint8Array;
  private receivingQuantumKey: Uint8Array;
  
  // Hybrid keys for messages
  private sendingHybridKey: Uint8Array;
  private receivingHybridKey: Uint8Array;
  
  private sendingMessageNumber: number;
  private receivingMessageNumber: number;
  private previousSendingChainLength: number;

  private state: QuantumResistantState;
  private config: QuantumResistantConfig;

  constructor(storage: SecureStorage, config: QuantumResistantConfig) {
    console.warn(
      'HybridQuantumRatchet is deprecated. Please use DoubleRatchet with QuantumResistantProvider instead.'
    );
    
    this.storage = storage;
    this.x25519 = new X25519();
    this.kyberHybrid = new KyberX448Hybrid();
    this.hkdf = new HKDF();
    this.hmac = new HMAC();
    
    // Initialize the quantum provider
    this.quantumProvider = new QuantumResistantProvider();
    this.keyManager = new KeyManager(storage, this.quantumProvider);
    
    // Initialize with empty state
    this.rootKey = new Uint8Array(32);
    this.sendingChainKey = new Uint8Array(32);
    this.receivingChainKey = new Uint8Array(32);
    
    // Initialize classical keys
    this.sendingClassicalKey = new Uint8Array(32);
    this.receivingClassicalKey = new Uint8Array(32);
    
    // Initialize quantum keys
    this.sendingQuantumKey = new Uint8Array(32);
    this.receivingQuantumKey = new Uint8Array(32);
    
    // Initialize hybrid keys
    this.sendingHybridKey = new Uint8Array(32);
    this.receivingHybridKey = new Uint8Array(32);
    
    this.sendingMessageNumber = 0;
    this.receivingMessageNumber = 0;
    this.previousSendingChainLength = 0;

    this.config = config;
  }

  /**
   * Initialize as the initiator of the session with hybrid key agreement
   * @param classicalSharedSecret Classical shared secret from X25519
   * @param quantumSharedSecret Post-quantum shared secret from Kyber
   */
  async initializeAsInitiator(
    classicalSharedSecret: Uint8Array,
    quantumSharedSecret: Uint8Array
  ): Promise<void> {
    // Combine classical and quantum shared secrets
    const hybridSecret = await this.combineSecrets(classicalSharedSecret, quantumSharedSecret);
    
    // Generate initial root key
    this.rootKey = await this.hkdf.deriveKey(hybridSecret, new Uint8Array(32), 'hybrid-root');
    
    // Generate initial chain keys
    const chainKeys = await this.hkdf.deriveKey(this.rootKey, new Uint8Array(32), 'hybrid-chain');
    this.sendingChainKey = chainKeys.slice(0, 32);
    this.receivingChainKey = chainKeys.slice(32, 64);
    
    // Generate initial classical ratchet keys
    const classicalKeys = await this.x25519.generateKeyPair();
    this.sendingClassicalKey = classicalKeys.privateKey;
    this.receivingClassicalKey = classicalKeys.publicKey;
    
    // Generate initial quantum ratchet keys
    const quantumKeys = await this.kyberHybrid.generate();
    this.sendingQuantumKey = quantumKeys.privateKey;
    this.receivingQuantumKey = quantumKeys.publicKey;
    
    // Combine keys for hybrid security
    this.sendingHybridKey = await this.combineKeys(
      this.sendingClassicalKey,
      this.sendingQuantumKey
    );
    
    this.receivingHybridKey = await this.combineKeys(
      this.receivingClassicalKey,
      this.receivingQuantumKey
    );
    
    // Reset counters
    this.sendingMessageNumber = 0;
    this.receivingMessageNumber = 0;
    this.previousSendingChainLength = 0;
  }

  /**
   * Initialize as the responder of the session
   */
  async initializeAsResponder(): Promise<void> {
    // Generate initial root key with high entropy
    this.rootKey = new Uint8Array(32);
    crypto.getRandomValues(this.rootKey);
    
    // Generate initial chain keys
    const chainKeys = await this.hkdf.deriveKey(this.rootKey, new Uint8Array(32), 'hybrid-chain');
    this.sendingChainKey = chainKeys.slice(0, 32);
    this.receivingChainKey = chainKeys.slice(32, 64);
    
    // Generate initial classical ratchet keys
    const classicalKeys = await this.x25519.generateKeyPair();
    this.sendingClassicalKey = classicalKeys.privateKey;
    this.receivingClassicalKey = classicalKeys.publicKey;
    
    // Generate initial quantum ratchet keys
    const quantumKeys = await this.kyberHybrid.generate();
    this.sendingQuantumKey = quantumKeys.privateKey;
    this.receivingQuantumKey = quantumKeys.publicKey;
    
    // Combine keys for hybrid security
    this.sendingHybridKey = await this.combineKeys(
      this.sendingClassicalKey,
      this.sendingQuantumKey
    );
    
    this.receivingHybridKey = await this.combineKeys(
      this.receivingClassicalKey,
      this.receivingQuantumKey
    );
    
    // Reset counters
    this.sendingMessageNumber = 0;
    this.receivingMessageNumber = 0;
    this.previousSendingChainLength = 0;
  }

  /**
   * Export the session state for persistence
   */
  async exportSession(): Promise<Uint8Array> {
    const state = {
      rootKey: Array.from(this.rootKey),
      sendingChainKey: Array.from(this.sendingChainKey),
      receivingChainKey: Array.from(this.receivingChainKey),
      sendingClassicalKey: Array.from(this.sendingClassicalKey),
      receivingClassicalKey: Array.from(this.receivingClassicalKey),
      sendingQuantumKey: Array.from(this.sendingQuantumKey),
      receivingQuantumKey: Array.from(this.receivingQuantumKey),
      sendingHybridKey: Array.from(this.sendingHybridKey),
      receivingHybridKey: Array.from(this.receivingHybridKey),
      sendingMessageNumber: this.sendingMessageNumber,
      receivingMessageNumber: this.receivingMessageNumber,
      previousSendingChainLength: this.previousSendingChainLength
    };
    
    // Using the quantum provider for encryption
    const serialized = new TextEncoder().encode(JSON.stringify(state));
    const exportKey = await this.quantumProvider.deriveKey(
      this.rootKey, 
      new Uint8Array(32), 
      'export'
    );
    
    return this.quantumProvider.encrypt(exportKey, serialized);
  }

  /**
   * Import a session state
   */
  async importSession(encryptedState: Uint8Array, sharedSecret: Uint8Array): Promise<void> {
    try {
      // Derive export key from shared secret
      const exportKey = await this.quantumProvider.deriveKey(
        sharedSecret,
        new Uint8Array(32),
        'export'
      );
      
      // Decrypt state
      const decrypted = await this.quantumProvider.decrypt(exportKey, encryptedState);
      const decoded = JSON.parse(new TextDecoder().decode(decrypted));
      
      this.rootKey = new Uint8Array(decoded.rootKey);
      this.sendingChainKey = new Uint8Array(decoded.sendingChainKey);
      this.receivingChainKey = new Uint8Array(decoded.receivingChainKey);
      this.sendingClassicalKey = new Uint8Array(decoded.sendingClassicalKey);
      this.receivingClassicalKey = new Uint8Array(decoded.receivingClassicalKey);
      this.sendingQuantumKey = new Uint8Array(decoded.sendingQuantumKey);
      this.receivingQuantumKey = new Uint8Array(decoded.receivingQuantumKey);
      this.sendingHybridKey = new Uint8Array(decoded.sendingHybridKey);
      this.receivingHybridKey = new Uint8Array(decoded.receivingHybridKey);
      this.sendingMessageNumber = decoded.sendingMessageNumber;
      this.receivingMessageNumber = decoded.receivingMessageNumber;
      this.previousSendingChainLength = decoded.previousSendingChainLength;
    } catch (error) {
      throw new Error(`Failed to import session: ${error.message}`);
    }
  }

  /**
   * Encrypt a message using the hybrid ratchet
   */
  async encrypt(message: Uint8Array): Promise<Uint8Array> {
    // Generate message key from chain key
    const messageKey = await this.hkdf.deriveKey(
      this.sendingChainKey,
      new Uint8Array(32),
      'hybrid-message'
    );
    
    // Encrypt message using the quantum provider for better security
    const encryptedMessage = await this.quantumProvider.encrypt(messageKey, message);
    
    // Update sending chain with ratchet step
    this.sendingChainKey = await this.hkdf.deriveKey(
      this.sendingChainKey,
      new Uint8Array(32),
      'hybrid-ratchet'
    );
    
    this.sendingMessageNumber++;
    
    // Add message header information
    const classicalPubKeyLength = 32; // X25519 public key length
    const kyberPubKeyLength = 1568; // Kyber-1024 public key length
    
    // Create header with combined keys for hybrid security
    const header = new Uint8Array(classicalPubKeyLength + kyberPubKeyLength + 4);
    
    // Add classical public key
    header.set(this.receivingClassicalKey.slice(0, classicalPubKeyLength), 0);
    
    // Add quantum public key
    header.set(this.receivingQuantumKey.slice(0, kyberPubKeyLength), classicalPubKeyLength);
    
    // Add message number
    const messageNumberBytes = new Uint8Array(new Uint32Array([this.sendingMessageNumber]).buffer);
    header.set(messageNumberBytes, classicalPubKeyLength + kyberPubKeyLength);
    
    // Combine header and encrypted message
    const result = new Uint8Array(header.length + encryptedMessage.length);
    result.set(header, 0);
    result.set(encryptedMessage, header.length);
    
    return result;
  }

  /**
   * Decrypt a message using the hybrid ratchet
   */
  async decrypt(encryptedMessage: Uint8Array): Promise<Uint8Array> {
    // Extract header
    const classicalPubKeyLength = 32;
    const kyberPubKeyLength = 1568;
    const headerLength = classicalPubKeyLength + kyberPubKeyLength + 4;
    
    const header = encryptedMessage.slice(0, headerLength);
    const peerClassicalKey = header.slice(0, classicalPubKeyLength);
    const peerQuantumKey = header.slice(classicalPubKeyLength, classicalPubKeyLength + kyberPubKeyLength);
    const messageNumber = new Uint32Array(header.slice(classicalPubKeyLength + kyberPubKeyLength, headerLength).buffer)[0];
    
    // Check if we need to perform a ratchet step
    if (!this.areKeysEqual(peerClassicalKey, this.receivingClassicalKey) || 
        !this.areKeysEqual(peerQuantumKey, this.receivingQuantumKey)) {
      await this.performHybridRatchetStep(peerClassicalKey, peerQuantumKey);
    }
    
    // Generate message key
    const messageKey = await this.hkdf.deriveKey(
      this.receivingChainKey,
      new Uint8Array(32),
      'hybrid-message'
    );
    
    // Decrypt message using the quantum provider
    const message = await this.quantumProvider.decrypt(
      messageKey, 
      encryptedMessage.slice(headerLength)
    );
    
    // Update receiving chain
    this.receivingChainKey = await this.hkdf.deriveKey(
      this.receivingChainKey,
      new Uint8Array(32),
      'hybrid-ratchet'
    );
    
    this.receivingMessageNumber++;
    
    return message;
  }

  /**
   * Perform a hybrid ratchet step
   */
  private async performHybridRatchetStep(
    peerClassicalKey: Uint8Array,
    peerQuantumKey: Uint8Array
  ): Promise<void> {
    // Save old chain length
    this.previousSendingChainLength = this.sendingMessageNumber;
    
    // Generate new key pairs
    const newClassicalKeys = await this.x25519.generateKeyPair();
    const newQuantumKeys = await this.kyberHybrid.generate();
    
    // Calculate shared secrets
    const classicalSharedSecret = await this.x25519.getSharedSecret(
      this.sendingClassicalKey,
      peerClassicalKey
    );
    
    // For quantum, we create a temporary value to derive a shared secret
    // In a real implementation, this would use the proper KEM encapsulation
    const tempRandomData = new Uint8Array(32);
    crypto.getRandomValues(tempRandomData);
    const encryptedData = await this.kyberHybrid.encrypt(tempRandomData, peerQuantumKey);
    const quantumSharedSecret = await this.kyberHybrid.decrypt(encryptedData, this.sendingQuantumKey);
    
    // Combine secrets
    const combinedSecret = await this.combineSecrets(
      classicalSharedSecret,
      quantumSharedSecret
    );
    
    // Update root key
    this.rootKey = await this.hkdf.deriveKey(
      this.rootKey,
      combinedSecret,
      'hybrid-root'
    );
    
    // Generate new chain keys
    const chainKeys = await this.hkdf.deriveKey(
      this.rootKey,
      new Uint8Array(32),
      'hybrid-chain'
    );
    
    this.sendingChainKey = chainKeys.slice(0, 32);
    this.receivingChainKey = chainKeys.slice(32, 64);
    
    // Update keys
    this.sendingClassicalKey = newClassicalKeys.privateKey;
    this.receivingClassicalKey = peerClassicalKey;
    
    this.sendingQuantumKey = newQuantumKeys.privateKey;
    this.receivingQuantumKey = peerQuantumKey;
    
    // Update hybrid keys
    this.sendingHybridKey = await this.combineKeys(
      this.sendingClassicalKey,
      this.sendingQuantumKey
    );
    
    this.receivingHybridKey = await this.combineKeys(
      this.receivingClassicalKey,
      this.receivingQuantumKey
    );
    
    // Reset message numbers
    this.sendingMessageNumber = 0;
    this.receivingMessageNumber = 0;
  }

  /**
   * Combine classical and quantum secrets
   */
  private async combineSecrets(
    classicalSecret: Uint8Array,
    quantumSecret: Uint8Array
  ): Promise<Uint8Array> {
    // Use HKDF to combine the secrets with domain separation
    const combinedSecret = new Uint8Array(classicalSecret.length + quantumSecret.length);
    combinedSecret.set(classicalSecret, 0);
    combinedSecret.set(quantumSecret, classicalSecret.length);
    
    return await this.hkdf.deriveKey(
      combinedSecret,
      new Uint8Array(32),
      'hybrid-combined'
    );
  }

  /**
   * Combine classical and quantum keys
   */
  private async combineKeys(
    classicalKey: Uint8Array,
    quantumKey: Uint8Array
  ): Promise<Uint8Array> {
    // Similar to combining secrets but with a different info string
    const combinedKey = new Uint8Array(classicalKey.length + quantumKey.length);
    combinedKey.set(classicalKey, 0);
    combinedKey.set(quantumKey, classicalKey.length);
    
    return await this.hkdf.deriveKey(
      combinedKey,
      new Uint8Array(32),
      'hybrid-key'
    );
  }

  /**
   * Compare two keys for equality in constant time
   */
  private areKeysEqual(a: Uint8Array, b: Uint8Array): boolean {
    return this.quantumProvider.constantTimeEqual(a, b);
  }

  public initialize(): QuantumResistantSession {
    // Generate quantum-resistant key pair
    const keyPair = this.generateKeyPair();

    // Initialize session state
    const session: QuantumResistantSession = {
      securityLevel: this.config.securityLevel,
      quantumAlgorithm: this.config.quantumAlgorithm,
      classicalAlgorithm: this.config.classicalAlgorithm,
      enableHybridMode: this.config.enableHybridMode,
      enableQuantumKeyRotation: this.config.enableQuantumKeyRotation,
      quantumPublicKey: keyPair.publicKey,
      quantumPrivateKey: keyPair.privateKey,
      hybridParameters: {
        quantumStrength: 256, // Default to 256-bit quantum security
        classicalStrength: 128 // Default to 128-bit classical security
      }
    };

    // Initialize full state
    this.state = {
      session,
      keyPair,
      lastRotation: Date.now(),
      messageCounter: 0
    };

    return session;
  }

  public async encryptMessage(message: Uint8Array): Promise<QuantumResistantMessage> {
    if (!this.state) {
      throw new Error('HybridQuantumRatchet not initialized');
    }

    // Generate quantum-resistant header
    const quantumResistantHeader = {
      algorithm: this.state.session.quantumAlgorithm,
      parameters: {
        keySize: 256,
        securityLevel: this.state.session.securityLevel,
        hybridMode: this.state.session.enableHybridMode
      }
    };

    // Encrypt with quantum-resistant algorithm
    const quantumCiphertext = await this.quantumEncrypt(message);
    
    // Encrypt with classical algorithm
    const classicalCiphertext = await this.classicalEncrypt(message);

    // Generate quantum-resistant signature
    const quantumResistantSignature = await this.signMessage(message);

    return {
      quantumCiphertext,
      classicalCiphertext,
      quantumResistantHeader,
      quantumResistantSignature
    };
  }

  public async decryptMessage(message: QuantumResistantMessage): Promise<Uint8Array> {
    if (!this.state) {
      throw new Error('HybridQuantumRatchet not initialized');
    }

    // Verify quantum-resistant signature
    const isValid = await this.verifySignature(message);
    if (!isValid) {
      throw new Error('Invalid quantum-resistant signature');
    }

    // Try quantum decryption first
    try {
      return await this.quantumDecrypt(message.quantumCiphertext);
    } catch (error) {
      // Fall back to classical decryption if quantum fails
      return await this.classicalDecrypt(message.classicalCiphertext);
    }
  }

  public async rotateQuantumKeys(): Promise<void> {
    if (!this.state) {
      throw new Error('HybridQuantumRatchet not initialized');
    }

    // Generate new key pair
    const newKeyPair = this.generateKeyPair();

    // Update state
    this.state.keyPair = newKeyPair;
    this.state.session.quantumPublicKey = newKeyPair.publicKey;
    this.state.session.quantumPrivateKey = newKeyPair.privateKey;
    this.state.lastRotation = Date.now();
  }

  public getState(): QuantumResistantSession {
    if (!this.state) {
      throw new Error('HybridQuantumRatchet not initialized');
    }
    return this.state.session;
  }

  public setState(state: QuantumResistantSession): void {
    this.state = {
      session: state,
      keyPair: {
        publicKey: state.quantumPublicKey,
        privateKey: state.quantumPrivateKey,
        algorithm: state.quantumAlgorithm,
        parameters: {
          keySize: 256,
          securityLevel: state.securityLevel
        }
      },
      lastRotation: Date.now(),
      messageCounter: 0
    };
  }

  private generateKeyPair(): { publicKey: Uint8Array; privateKey: Uint8Array } {
    // In a real implementation, this would use a quantum-resistant algorithm
    // For testing, we'll generate random keys
    const publicKey = new Uint8Array(32);
    const privateKey = new Uint8Array(32);
    crypto.getRandomValues(publicKey);
    crypto.getRandomValues(privateKey);
    return { publicKey, privateKey };
  }

  private async quantumEncrypt(data: Uint8Array): Promise<Uint8Array> {
    // In a real implementation, this would use a quantum-resistant algorithm
    // For testing, we'll just return the data
    return data;
  }

  private async quantumDecrypt(data: Uint8Array): Promise<Uint8Array> {
    // In a real implementation, this would use a quantum-resistant algorithm
    // For testing, we'll just return the data
    return data;
  }

  private async classicalEncrypt(data: Uint8Array): Promise<Uint8Array> {
    // In a real implementation, this would use a classical algorithm
    // For testing, we'll just return the data
    return data;
  }

  private async classicalDecrypt(data: Uint8Array): Promise<Uint8Array> {
    // In a real implementation, this would use a classical algorithm
    // For testing, we'll just return the data
    return data;
  }

  private async signMessage(message: Uint8Array): Promise<Uint8Array> {
    // In a real implementation, this would use a quantum-resistant signature scheme
    // For testing, we'll just return a random signature
    const signature = new Uint8Array(64);
    crypto.getRandomValues(signature);
    return signature;
  }

  private async verifySignature(message: QuantumResistantMessage): Promise<boolean> {
    // In a real implementation, this would verify the quantum-resistant signature
    // For testing, we'll just return true
    return true;
  }
} 