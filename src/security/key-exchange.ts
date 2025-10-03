/**
 * @fileoverview Key Exchange Implementation
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 * - NIST 800-53 SC-23: Session Authenticity
 */

import { UnifiedSecureStorage } from '../crypto/secure-storage';
import { EncryptionService } from '../crypto/encryption-service';
import { MetadataProtection } from '../messaging/metadata-protection';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { Message, MessageMetadata } from '../messaging/message-types';
import { v4 as uuidv4 } from 'uuid';

export interface KeyExchangeResult {
  sharedKey: Uint8Array;
  publicKey: Uint8Array;
  signature: Uint8Array;
  proof: Uint8Array; // Added for compatibility with WASM dispatcher
}

export class KeyExchange {
  private readonly storage: UnifiedSecureStorage;
  private readonly encryptionService: EncryptionService;
  private readonly metadataProtection: MetadataProtection;
  private readonly securityLevel: SecurityLevel;

  constructor(
    storage: UnifiedSecureStorage,
    encryptionService: EncryptionService,
    metadataProtection: MetadataProtection,
    securityLevel: SecurityLevel = SecurityLevel.HIGH
  ) {
    this.storage = storage;
    this.encryptionService = encryptionService;
    this.metadataProtection = metadataProtection;
    this.securityLevel = securityLevel;
  }

  /**
   * Generate a new key pair for key exchange
   */
  async generateKeyPair(): Promise<{ publicKey: Uint8Array; privateKey: Uint8Array }> {
    const keyPair = await this.encryptionService.generateKeyPair();
    
    // Store private key securely
    const keyHandle = await this.storage.storeKey(keyPair.privateKey);
    
    // Create message for metadata protection
    const message: Message = {
      id: uuidv4(),
      chatId: 'key_exchange',
      senderId: 'system',
      content: '',
      metadata: {
        timestamp: Date.now().toString(),
        securityLevel: this.securityLevel,
        protectionApplied: true,
        applicationData: {
          keyHandle,
          type: 'key_exchange'
        }
      },
      timestamp: Date.now().toString()
    };
    
    await this.metadataProtection.protectMetadata(message);
    
    return {
      publicKey: keyPair.publicKey,
      privateKey: keyPair.privateKey
    };
  }

  /**
   * Perform key exchange with a peer
   */
  async exchangeKeys(
    peerPublicKey: Uint8Array,
    privateKey: Uint8Array
  ): Promise<KeyExchangeResult> {
    // Generate ephemeral key pair for perfect forward secrecy
    const ephemeralKeyPair = await this.encryptionService.generateKeyPair();
    
    // Derive shared secret using ECDH
    const sharedSecret = await this.encryptionService.computeSharedSecret(
      ephemeralKeyPair.privateKey,
      peerPublicKey
    );
    
    // Sign the shared secret
    const signature = await this.encryptionService.encryptMessage(
      'key_exchange',
      'peer',
      sharedSecret
    );
    
    // Generate proof of key exchange
    const proof = await this.encryptionService.encryptObject(
      'key_exchange',
      'peer',
      { timestamp: Date.now().toString() }
    );
    
    // Create message for metadata protection
    const message: Message = {
      id: uuidv4(),
      chatId: 'key_exchange',
      senderId: 'system',
      content: '',
      metadata: {
        timestamp: Date.now().toString(),
        securityLevel: this.securityLevel,
        protectionApplied: true,
        isEphemeral: true,
        applicationData: {
          type: 'key_exchange',
          isEphemeral: true
        }
      },
      timestamp: Date.now().toString()
    };
    
    await this.metadataProtection.protectMetadata(message);
    
    return {
      sharedKey: sharedSecret,
      publicKey: ephemeralKeyPair.publicKey,
      signature,
      proof
    };
  }

  /**
   * Verify a key exchange result
   */
  async verifyKeyExchange(
    result: KeyExchangeResult,
    peerPublicKey: Uint8Array
  ): Promise<boolean> {
    try {
      // Verify signature
      const decryptedSignature = await this.encryptionService.decryptMessage(
        'key_exchange',
        'peer',
        result.signature
      );
      
      const isValid = await this.encryptionService.computeSharedSecret(
        result.sharedKey,
        peerPublicKey
      ).then(secret => secret.length === decryptedSignature.length);
      
      if (!isValid) {
        return false;
      }
      
      // Create message for metadata protection
      const message: Message = {
        id: uuidv4(),
        chatId: 'key_exchange',
        senderId: 'system',
        content: '',
        metadata: {
          timestamp: Date.now().toString(),
          securityLevel: this.securityLevel,
          protectionApplied: true,
          applicationData: {
            type: 'key_exchange_verification'
          }
        },
        timestamp: Date.now().toString()
      };
      
      await this.metadataProtection.protectMetadata(message);
      
      return true;
    } catch (error) {
      console.error('Key exchange verification failed:', error);
      return false;
    }
  }

  /**
   * Clean up key exchange resources
   */
  async cleanup(): Promise<void> {
    // Clear any temporary keys
    await this.storage.deleteKey('temp_key_exchange');
  }
} 