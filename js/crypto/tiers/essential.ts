// Define interfaces for the imported modules
interface AES {
  encrypt(message: string, publicKey: string, options?: any): Promise<string>;
  decrypt(message: string, privateKey: string, passphrase?: string): Promise<string>;
  encryptWithKey(data: string, key: CryptoKey, iv?: ArrayBuffer): Promise<ArrayBuffer>;
  decryptWithKey(encryptedData: ArrayBuffer, key: CryptoKey, iv: ArrayBuffer): Promise<string>;
}

interface SHA256 {
  hash(message: string | ArrayBuffer): Promise<ArrayBuffer>;
  hashToHex(message: string | ArrayBuffer): Promise<string>;
  hashToBase64(message: string | ArrayBuffer): Promise<string>;
}

interface PBKDF2 {
  deriveKey(password: string, salt: Uint8Array | string, iterations?: number, hash?: string, keyLength?: number): Promise<ArrayBuffer>;
  deriveEncryptionKey(password: string, salt: Uint8Array | string, algorithm?: string, keyLength?: number, iterations?: number, hash?: string): Promise<CryptoKey>;
  generateSalt(length?: number): Uint8Array;
}

// Add interfaces for HKDF and HMAC
interface HKDF {
  deriveKey(key: Uint8Array, salt: Uint8Array, info: string): Promise<Uint8Array>;
  deriveKeys(key: Uint8Array, salt: Uint8Array, info: string, count: number): Promise<Uint8Array[]>;
}

interface HMAC {
  create(key: Uint8Array, message: Uint8Array): Promise<Uint8Array>;
  verify(key: Uint8Array, message: Uint8Array, signature: Uint8Array): Promise<boolean>;
}

// Interface for Double Ratchet
interface DoubleRatchet {
  initializeAsInitiator(sharedSecret: Uint8Array): Promise<void>;
  initializeAsResponder(peerRatchetKey: Uint8Array, sharedSecret: Uint8Array): Promise<void>;
  encrypt(message: Uint8Array): Promise<Uint8Array>;
  decrypt(encryptedMessage: Uint8Array): Promise<Uint8Array>;
  exportSession(): Promise<Uint8Array>;
  importSession(encryptedState: Uint8Array, sharedSecret: Uint8Array): Promise<void>;
  destroy(): Promise<void>;
  getProtocolVersion(): any;
  setProtocolVersion(version: any): void;
  cleanupSkippedKeys(): Promise<void>;
}

// Add interface for RatchetSessionManager to manage Double Ratchet sessions
interface RatchetSessionManager {
  initialize(): Promise<boolean>;
  initializeSession(chatId: string, peerId: string, isInitiator: boolean, options?: any): Promise<void>;
  hasSession(chatId: string, peerId: string): boolean;
  getSession(chatId: string, peerId: string): DoubleRatchet;
  encryptMessage(chatId: string, peerId: string, message: Uint8Array): Promise<Uint8Array>;
  decryptMessage(chatId: string, peerId: string, encryptedMessage: Uint8Array): Promise<Uint8Array>;
  deleteSession(chatId: string, peerId: string): Promise<void>;
}

// Interface for distribution layer
interface DistributionLayer {
  initialize(config?: any): Promise<boolean>;
  publishMessage(message: Uint8Array, recipientIds: string[]): Promise<{messageId: string}>;
  subscribeToMessages(callback: (message: any) => void): Promise<void>;
  getMessageById(messageId: string): Promise<Uint8Array>;
}

// Define interfaces for metadata protection, key ratcheting and secure storage
interface MetadataProtection {
  initialize(): Promise<void>;
  protectMessage(options: {
    content: string;
    metadata?: Record<string, any>;
  }): Promise<{
    content: string;
    paddedLength: number;
    messageId: string;
  }>;
  unprotectMessage(options: {
    content: string;
    messageId: string;
  }): Promise<{
    content: string;
    metadata: Record<string, any>;
  }>;
  destroy(): Promise<void>;
}

interface KeyRatcheting {
  initialize(): Promise<void>;
  createRatchetForRecipient(recipientId: string): Promise<void>;
  getEncryptionKey(recipientId: string): Promise<{
    sharedKey: CryptoKey;
    messageKey: CryptoKey;
  }>;
  getDecryptionKey(options: {
    senderId: string;
    messageId: string;
    dhKey?: CryptoKey;
    sequenceNumber?: number;
  }): Promise<{
    messageKey: CryptoKey;
  }>;
  advanceRatchet(recipientId: string): Promise<void>;
  deleteRatchet(recipientId: string): Promise<void>;
  destroy(): Promise<void>;
}

interface SecureStorage {
  initialize(): Promise<void>;
  store(options: {
    key: string;
    data: any;
    keySensitivity?: 'normal' | 'high' | 'critical';
    expirationTime?: number;
  }): Promise<void>;
  retrieve(options: {
    key: string;
  }): Promise<any>;
  delete(options: {
    key: string;
    secureDelete?: boolean;
  }): Promise<void>;
  destroy(): Promise<void>;
}

// Import directly with type casting to avoid circular dependencies
// @ts-ignore - Ignore type errors for these imports
import MetadataProtectionModule from './essential/metadata-protection';
// @ts-ignore - Ignore type errors for these imports 
import KeyRatchetingModule from './essential/key-ratcheting';
// @ts-ignore - Ignore type errors for these imports
import SecureStorageModule from './essential/secure-storage';
// @ts-ignore - Ignore type errors for these imports
import DistributionAdapterModule from './essential/distribution-adapter';

type MetadataProtectionType = typeof MetadataProtectionModule.prototype;
type KeyRatchetingType = typeof KeyRatchetingModule.prototype;
type SecureStorageType = typeof SecureStorageModule.prototype;
type DistributionAdapterType = typeof DistributionAdapterModule.prototype;

/**
 * Essential Level Crypto Module
 * 
 * Provides core cryptographic functionality for the Essential security level.
 */
export class EssentialCrypto {
  private readonly aes: AES;
  private readonly sha256: SHA256;
  private readonly pbkdf2: PBKDF2;
  private readonly hkdf: HKDF;
  private readonly hmac: HMAC;
  private readonly doubleRatchet: DoubleRatchet;
  private readonly ratchetSessionManager: RatchetSessionManager;
  private readonly distributionLayer: DistributionLayer;
  private readonly metadataProtection: MetadataProtection;
  private readonly keyRatcheting: KeyRatcheting;
  private readonly secureStorage: SecureStorage;
  private readonly defaultChatId: string = 'default-chat';
  private readonly activeSessions: Map<string, boolean> = new Map();

  constructor() {
    // Dynamic imports for the TypeScript modules first to avoid circular dependencies
    const { MetadataProtection } = require('./essential/metadata-protection');
    const { KeyRatcheting } = require('./essential/key-ratcheting');
    const { SecureStorage } = require('./essential/secure-storage');
    const { DistributionAdapter } = require('./essential/distribution-adapter');
    
    // Initialize these components first
    this.metadataProtection = new MetadataProtection();
    this.keyRatcheting = new KeyRatcheting();
    this.secureStorage = new SecureStorage();
    this.distributionLayer = new DistributionAdapter();

    // Load basic crypto algorithms
    this.aes = require('../algorithms/aes').AES ? new (require('../algorithms/aes').AES)() : {};
    this.sha256 = require('../algorithms/sha256').SHA256 ? new (require('../algorithms/sha256').SHA256)() : {};
    this.pbkdf2 = require('../algorithms/pbkdf2').PBKDF2 ? new (require('../algorithms/pbkdf2').PBKDF2)() : {};
    this.hkdf = require('../algorithms/hkdf').HKDF ? new (require('../algorithms/hkdf').HKDF)() : {};
    this.hmac = require('../algorithms/hmac').HMAC ? new (require('../algorithms/hmac').HMAC)() : {};
    
    // Load Double Ratchet and its dependencies
    const DoubleRatchetImpl = require('../double-ratchet').DoubleRatchet;
    const { createOptimalProvider } = require('../providers');
    const { KeyManager } = require('../key-manager');
    
    // Create provider and key manager for double ratchet
    const provider = createOptimalProvider ? createOptimalProvider(this.secureStorage) : null;
    const keyManager = KeyManager ? new KeyManager(this.secureStorage, provider) : null;
    
    // Initialize Double Ratchet with proper dependencies
    this.doubleRatchet = DoubleRatchetImpl && provider && keyManager 
      ? new DoubleRatchetImpl(this.secureStorage, provider, keyManager) 
      : {};
    
    // Initialize session manager with our adapter
    const { RatchetSessionManager } = require('../ratchet-session-manager');
    this.ratchetSessionManager = RatchetSessionManager && provider && keyManager
      ? new RatchetSessionManager(this.secureStorage, keyManager, provider)
      : {};
  }

  /**
   * Initialize essential crypto features
   */
  async initialize(): Promise<void> {
    try {
      // Check if all required modules are available
      this.validateModules();
      
      await this.metadataProtection.initialize();
      await this.keyRatcheting.initialize();
      await this.secureStorage.initialize();
      
      // Initialize double ratchet components if available
      if (this.ratchetSessionManager && typeof this.ratchetSessionManager.initialize === 'function') {
        await this.ratchetSessionManager.initialize();
      }
      
      // Initialize distribution layer with default configuration
      await this.distributionLayer.initialize({
        ipfs: {
          host: 'ipfs.infura.io',
          port: 5001,
          protocol: 'https'
        }
      });
      
      // Subscribe to incoming messages
      await this.distributionLayer.subscribeToMessages(this.handleIncomingMessage.bind(this));
    } catch (error) {
      console.error('Error initializing Essential Crypto:', error);
      throw error;
    }
  }

  /**
   * Validate that all required modules are available
   * @throws Error if any required modules are missing
   */
  private validateModules(): void {
    const requiredProps = [
      { name: 'aes', methods: ['encrypt', 'decrypt', 'encryptWithKey', 'decryptWithKey'] },
      { name: 'sha256', methods: ['hash', 'hashToHex', 'hashToBase64'] },
      { name: 'pbkdf2', methods: ['deriveKey', 'deriveEncryptionKey'] },
      { name: 'hkdf', methods: ['deriveKey'] },
      { name: 'hmac', methods: ['create', 'verify'] },
      { name: 'doubleRatchet', methods: ['encrypt', 'decrypt'] },
      { name: 'metadataProtection', methods: ['protectMessage', 'unprotectMessage'] },
      { name: 'keyRatcheting', methods: ['getEncryptionKey', 'getDecryptionKey'] },
      { name: 'secureStorage', methods: ['store', 'retrieve', 'delete'] },
      { name: 'distributionLayer', methods: ['initialize', 'publishMessage', 'subscribeToMessages'] }
    ];
    
    for (const prop of requiredProps) {
      const module = this[prop.name as keyof this];
      
      if (!module) {
        throw new Error(`Required module ${prop.name} is missing`);
      }
      
      for (const method of prop.methods) {
        if (typeof (module as any)[method] !== 'function') {
          throw new Error(`Required method ${prop.name}.${method} is missing or not a function`);
        }
      }
    }
  }
  
  /**
   * Handle incoming messages from distribution layer
   */
  private async handleIncomingMessage(message: {
    senderId: string;
    messageId: string;
    encryptedContent: ArrayBuffer;
    metadata?: Record<string, any>;
  }): Promise<void> {
    try {
      const { senderId, messageId, encryptedContent } = message;
      
      // Check if we have an initialized session with this sender
      if (!this.activeSessions.has(senderId)) {
        console.warn(`Received message from unknown sender ${senderId}, skipping decryption`);
        return;
      }
      
      // Decrypt using Double Ratchet via session manager
      const decryptedContent = await this.ratchetSessionManager.decryptMessage(
        this.defaultChatId,
        senderId,
        new Uint8Array(encryptedContent)
      );
      
      // Process the decrypted message
      // (Implementation depends on the message format and handling)
      console.log(`Decrypted message from ${senderId}: ${new TextDecoder().decode(decryptedContent)}`);
    } catch (error) {
      console.error('Failed to handle incoming message:', error);
    }
  }

  /**
   * Encrypt and send a message with customizable security options
   * Unified method that replaces multiple encryption methods with different options
   */
  async encryptAndSend(options: {
    // Message content
    message: string;
    
    // Either recipientId (for secure messaging) or publicKey (for basic encryption)
    recipientId?: string;
    publicKey?: string;
    
    // Security options
    security?: {
      // Message format
      armor?: boolean;
      
      // Metadata protection
      protectMetadata?: boolean;
      metadata?: Record<string, any>;
      
      // Encryption type
      useDoubleRatchet?: boolean;
      useLegacyRatchet?: boolean;
      
      // Delivery options
      sendMessage?: boolean;
      deliveryOptions?: {
        useTor?: boolean;
        useMesh?: boolean;
        replicationFactor?: number;
      };
    };
  }): Promise<{
    // Encrypted data (if not sending)
    ciphertext?: string;
    
    // Message tracking
    messageId?: string;
    paddedLength?: number;
  }> {
    try {
      const security = options.security || {};
      
      // Basic encryption with AES and HMAC (no forward secrecy)
      if (options.publicKey) {
        const encrypted = await this.aes.encrypt(options.message, options.publicKey);
        
        // Add message authentication
        const messageBytes = new TextEncoder().encode(options.message);
        const keyBytes = new TextEncoder().encode(options.publicKey);
        const hmacSignature = await this.hmac.create(keyBytes, messageBytes);
        
        // Combine encrypted message with HMAC
        const combinedMessage = this.combineMessageAndHmac(encrypted, hmacSignature);
        
        return {
          ciphertext: security.armor ? this.armor(combinedMessage) : combinedMessage
        };
      }
      
      // Secure messaging requires a recipient ID
      if (!options.recipientId) {
        throw new Error('Either publicKey or recipientId must be provided');
      }
      
      // Determine if we should protect metadata
      const shouldProtectMetadata = security.protectMetadata !== false;
      
      // Apply metadata protection if needed
      let content = options.message;
      let protectedMessage = { content: options.message, messageId: '', paddedLength: 0 };
      
      if (shouldProtectMetadata) {
        protectedMessage = await this.metadataProtection.protectMessage({
          content: options.message,
          metadata: security.metadata || {}
        });
        content = protectedMessage.content;
      }
      
      // Secure messaging with Double Ratchet
      if (options.recipientId && security) {
        if (security.useDoubleRatchet !== false && !security.useLegacyRatchet) {
          // Ensure we have a session with this recipient
          if (!this.hasSecureSession(options.recipientId)) {
            throw new Error(`No secure session established with ${options.recipientId}. Call initializeSecureSession first.`);
          }
          
          try {
            // Encode message to bytes
            const messageBytes = new TextEncoder().encode(content);
            
            // Encrypt with Double Ratchet
            const encryptedMessage = await this.ratchetSessionManager.encryptMessage(
              this.defaultChatId,
              options.recipientId,
              messageBytes
            );
            
            // Send message if requested
            if (security.sendMessage !== false) {
              const result = await this.distributionLayer.publishMessage(
                encryptedMessage,
                [options.recipientId]
              );
              
              return {
                messageId: result.messageId,
                paddedLength: protectedMessage.paddedLength
              };
            }
            
            // Return encrypted content if not sending
            return {
              ciphertext: this.arrayBufferToBase64(encryptedMessage.buffer || encryptedMessage),
              messageId: protectedMessage.messageId,
              paddedLength: protectedMessage.paddedLength
            };
          } catch (error) {
            throw new Error(`Failed to encrypt message: ${error.message}`);
          }
        }
      }
      
      // Use legacy key ratcheting (for backward compatibility)
      const { sharedKey, messageKey } = await this.keyRatcheting.getEncryptionKey(options.recipientId);
      const ciphertext = await this.aes.encryptWithKey(content, messageKey);
      const ciphertextBase64 = this.arrayBufferToBase64(ciphertext);
      
      // Advance the ratchet
      await this.keyRatcheting.advanceRatchet(options.recipientId);
      
      return {
        ciphertext: ciphertextBase64,
        messageId: protectedMessage.messageId,
        paddedLength: protectedMessage.paddedLength
      };
    } catch (error) {
      console.error('Error encrypting message:', error);
      throw error;
    }
  }

  /**
   * Decrypt a message with flexible options
   */
  async decryptMessage(options: {
    // Encrypted message
    message?: string;
    ciphertext?: string;
    
    // Either senderId and messageId (for secure messaging) or privateKey (for basic decryption)
    senderId?: string;
    messageId?: string;
    privateKey?: string;
    
    // Decryption options
    passphrase?: string;
    isDoubleRatchet?: boolean;
    metadata?: Record<string, any>;
  }): Promise<{
    plaintext: string;
    metadata?: Record<string, any>;
  }> {
    try {
      // Basic decryption with AES
      if (options.privateKey && options.message) {
        const message = this.isArmored(options.message) ? this.dearmor(options.message) : options.message;
        
        // Split message and HMAC
        const { encryptedMessage, hmacSignature } = this.splitMessageAndHmac(message);
        
        // Decrypt the message
        const decrypted = await this.aes.decrypt(encryptedMessage, options.privateKey, options.passphrase);
        
        // Verify HMAC (in real implementation)
        // const keyBytes = new TextEncoder().encode(options.privateKey);
        // const messageBytes = new TextEncoder().encode(decrypted);
        // const hmacValid = await this.hmac.verify(keyBytes, messageBytes, hmacSignature);
        // if (!hmacValid) throw new Error('Message authentication failed');
        
        return { plaintext: decrypted };
      }
      
      // Secure messaging requires senderId and messageId
      if (!options.senderId || !(options.messageId || options.ciphertext)) {
        throw new Error('Either privateKey or senderId and messageId/ciphertext must be provided');
      }
      
      // Secure messaging with Double Ratchet
      if (options.isDoubleRatchet && options.ciphertext && options.senderId) {
        // Ensure we have a session with this sender
        if (!this.hasSecureSession(options.senderId)) {
          throw new Error(`No secure session established with ${options.senderId}`);
        }
        
        try {
          // Convert ciphertext to bytes
          const encryptedBytes = this.base64ToArrayBuffer(options.ciphertext);
          
          // Decrypt with Double Ratchet
          const decryptedContent = await this.ratchetSessionManager.decryptMessage(
            this.defaultChatId,
            options.senderId,
            new Uint8Array(encryptedBytes)
          );
          
          // Decode the decrypted content
          const plaintext = new TextDecoder().decode(decryptedContent);
          
          return {
            plaintext,
            metadata: options.metadata || {}
          };
        } catch (error) {
          throw new Error(`Failed to decrypt message: ${error.message}`);
        }
      }
      
      // Legacy decryption with key ratcheting
      if (options.senderId && options.messageId && options.ciphertext) {
        // Get the appropriate message key
        const { messageKey } = await this.keyRatcheting.getDecryptionKey({
          senderId: options.senderId,
          messageId: options.messageId
        });
        
        // Decrypt the message
        const ciphertextBuffer = this.base64ToArrayBuffer(options.ciphertext);
        const decrypted = await this.aes.decryptWithKey(
          ciphertextBuffer,
          messageKey,
          new Uint8Array(12) // IV should be included in the ciphertext in real implementation
        );
        
        // Unprotect the message
        const unprotected = await this.metadataProtection.unprotectMessage({
          content: decrypted,
          messageId: options.messageId
        });
        
        return {
          plaintext: unprotected.content,
          metadata: unprotected.metadata
        };
      }
      
      throw new Error('Invalid decryption options');
    } catch (error) {
      console.error('Error decrypting message:', error);
      throw error;
    }
  }

  /**
   * @deprecated Use encryptAndSend with publicKey option instead
   * Encrypt a message with essential protection
   */
  async encryptMessage(options: {
    message: string;
    publicKey: string;
    armor?: boolean;
  }): Promise<string> {
    return this.encryptAndSend({
      message: options.message,
      publicKey: options.publicKey,
      security: {
        armor: options.armor
      }
    }).then(result => result.ciphertext || '');
  }

  /**
   * @deprecated Use decryptMessage with options instead
   * Legacy decrypt method with only privateKey
   */
  async decryptBasicMessage(options: {
    message: string;
    privateKey: string;
    passphrase?: string;
  }): Promise<string> {
    const result = await this.decryptMessage({
      message: options.message,
      privateKey: options.privateKey,
      passphrase: options.passphrase
    });
    
    return result.plaintext;
  }

  /**
   * @deprecated Use decryptMessage with senderId and messageId option instead
   * Decrypt a message with metadata protection and forward secrecy
   * Legacy method maintained for backward compatibility
   */
  async decryptMessageSecure(options: {
    ciphertext: string;
    senderId: string;
    messageId: string;
  }): Promise<{
    plaintext: string;
    metadata: Record<string, any>;
  }> {
    const result = await this.decryptMessage({
      ciphertext: options.ciphertext,
      senderId: options.senderId,
      messageId: options.messageId
    });
    
    return {
      plaintext: result.plaintext,
      metadata: result.metadata || {}
    };
  }

  /**
   * @deprecated Use encryptAndSend with recipientId and security.useLegacyRatchet option instead
   * Encrypt a message with metadata protection and forward secrecy
   * Legacy method maintained for backward compatibility
   */
  async encryptMessageSecure(options: {
    message: string;
    recipientId: string;
    metadata?: Record<string, any>;
  }): Promise<{
    ciphertext: string;
    paddedLength: number;
    messageId: string;
  }> {
    const result = await this.encryptAndSend({
      message: options.message,
      recipientId: options.recipientId,
      security: {
        useLegacyRatchet: true,
        metadata: options.metadata,
        sendMessage: false
      }
    });
    
    return {
      ciphertext: result.ciphertext || '',
      paddedLength: result.paddedLength || 0,
      messageId: result.messageId || ''
    };
  }

  /**
   * @deprecated Use encryptAndSend with recipientId and security.useDoubleRatchet and security.sendMessage options instead
   * Encrypt a message with metadata protection, double ratchet, and forward secrecy
   * Also sends the message through the distribution layer
   */
  async encryptAndSendSecure(options: {
    message: string;
    recipientId: string;
    metadata?: Record<string, any>;
    deliveryOptions?: {
      useTor?: boolean;
      useMesh?: boolean;
      replicationFactor?: number;
    };
  }): Promise<{
    messageId: string;
  }> {
    const result = await this.encryptAndSend({
      message: options.message,
      recipientId: options.recipientId,
      security: {
        useDoubleRatchet: true,
        metadata: options.metadata,
        sendMessage: true,
        deliveryOptions: options.deliveryOptions
      }
    });
    
    return {
      messageId: result.messageId || ''
    };
  }

  /**
   * Derive a key using HKDF (HMAC-based Key Derivation Function)
   */
  async deriveKey(options: {
    key: Uint8Array | string;
    salt?: Uint8Array | string;
    info: string;
  }): Promise<Uint8Array> {
    try {
      const keyBytes = typeof options.key === 'string' ? 
        new TextEncoder().encode(options.key) : options.key;
      
      const saltBytes = options.salt ? 
        (typeof options.salt === 'string' ? new TextEncoder().encode(options.salt) : options.salt) : 
        new Uint8Array(32); // Default salt
      
      return this.hkdf.deriveKey(keyBytes, saltBytes, options.info);
    } catch (error) {
      console.error('Error deriving key:', error);
      throw error;
    }
  }

  /**
   * Store encrypted data securely in local storage
   */
  async storeSecurely(options: {
    key: string;
    data: any;
    keySensitivity?: 'normal' | 'high' | 'critical';
    expirationTime?: number;
  }): Promise<void> {
    try {
    await this.secureStorage.store(options);
    } catch (error) {
      console.error('Error storing data securely:', error);
      throw error;
    }
  }

  /**
   * Retrieve encrypted data from local storage
   */
  async retrieveSecurely(options: {
    key: string;
  }): Promise<any> {
    try {
    return this.secureStorage.retrieve(options);
    } catch (error) {
      console.error('Error retrieving data securely:', error);
      throw error;
    }
  }

  /**
   * Delete data from local storage securely
   */
  async deleteSecurely(options: {
    key: string;
    secureDelete?: boolean;
  }): Promise<void> {
    try {
    await this.secureStorage.delete(options);
    } catch (error) {
      console.error('Error deleting data securely:', error);
      throw error;
    }
  }

  /**
   * Combine message and HMAC signature
   */
  private combineMessageAndHmac(message: string, hmac: Uint8Array): string {
    const hmacBase64 = this.arrayBufferToBase64(hmac);
    return `${message}::${hmacBase64}`;
  }

  /**
   * Split message and HMAC signature
   */
  private splitMessageAndHmac(combined: string): { encryptedMessage: string, hmacSignature: Uint8Array } {
    const parts = combined.split('::');
    if (parts.length !== 2) {
      // If no HMAC is found, return the original message with an empty HMAC
      return {
        encryptedMessage: combined,
        hmacSignature: new Uint8Array(0)
      };
    }
    
    return {
      encryptedMessage: parts[0],
      hmacSignature: new Uint8Array(this.base64ToArrayBuffer(parts[1]))
    };
  }

  /**
   * Armor binary data as Base64
   */
  private armor(data: string): string {
    return `-----BEGIN ENCRYPTED MESSAGE-----\n${window.btoa(data)}\n-----END ENCRYPTED MESSAGE-----`;
  }

  /**
   * Dearmor Base64 data
   */
  private dearmor(armored: string): string {
    const match = armored.match(/-----BEGIN ENCRYPTED MESSAGE-----\n([\s\S]*?)\n-----END ENCRYPTED MESSAGE-----/);
    return match ? window.atob(match[1]) : armored;
  }

  /**
   * Check if a message is armored
   */
  private isArmored(message: string): boolean {
    return message.startsWith('-----BEGIN ENCRYPTED MESSAGE-----');
  }
  
  /**
   * Convert ArrayBuffer to Base64 string
   */
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }
  
  /**
   * Convert Base64 string to ArrayBuffer
   */
  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary_string = window.atob(base64);
    const len = binary_string.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary_string.charCodeAt(i);
    }
    return bytes.buffer;
  }

  /**
   * Clean up resources
   */
  async destroy(): Promise<void> {
    try {
    await this.metadataProtection.destroy();
    await this.keyRatcheting.destroy();
    await this.secureStorage.destroy();
    } catch (error) {
      console.error('Error destroying Essential Crypto:', error);
      throw error;
    }
  }

  // Add methods to manage Double Ratchet sessions

  /**
   * Initialize a secure session with a recipient
   */
  async initializeSecureSession(
    recipientId: string, 
    sharedSecret: Uint8Array, 
    isInitiator: boolean = true,
    peerRatchetKey?: Uint8Array
  ): Promise<void> {
    try {
      const options: any = {
        sharedSecret
      };
      
      if (!isInitiator && peerRatchetKey) {
        options.peerRatchetKey = peerRatchetKey;
      }
      
      await this.ratchetSessionManager.initializeSession(
        this.defaultChatId, 
        recipientId, 
        isInitiator, 
        options
      );
      
      // Mark session as active
      this.activeSessions.set(recipientId, true);
    } catch (error) {
      console.error(`Failed to initialize secure session with ${recipientId}:`, error);
      throw error;
    }
  }

  /**
   * Check if a secure session exists with a recipient
   */
  hasSecureSession(recipientId: string): boolean {
    return this.ratchetSessionManager.hasSession(this.defaultChatId, recipientId);
  }

  /**
   * Delete a secure session with a recipient
   */
  async deleteSecureSession(recipientId: string): Promise<void> {
    await this.ratchetSessionManager.deleteSession(this.defaultChatId, recipientId);
    this.activeSessions.delete(recipientId);
  }
} 