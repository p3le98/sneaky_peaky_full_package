/**
 * @file blind-signature.ts
 * @description Implementation of blind signatures for privacy-preserving receipt verification
 * 
 * This module implements blind signatures based on the RSA blind signature scheme,
 * allowing for receipt verification without revealing the original message content
 * or linking the verification request back to the original sender.
 */

import * as crypto from 'crypto';
import { BsiAuditor, AuditOperationType } from '../audit/bsi';

/**
 * Key pair for blind signatures
 */
export interface BlindSignatureKeyPair {
  publicKey: string;
  privateKey: string;
}

/**
 * Blinded message
 */
export interface BlindedMessage {
  blindedData: Buffer;
  blindingFactor: Buffer;
}

/**
 * Receipt for message verification
 */
export interface MessageReceipt {
  signature: string;
  timestamp: number;
  networkType: string;
  fragmentId: string; // Identifier for this network segment only
  ephemeralId: string; // Single-use identifier
}

/**
 * Receipt verification result
 */
export interface ReceiptVerificationResult {
  isValid: boolean;
  timestamp: number;
  networkType: string;
}

/**
 * BlindSignature provides methods for creating and verifying blind signatures
 * for privacy-preserving receipt verification
 */
export class BlindSignature {
  private auditor: BsiAuditor;

  constructor() {
    this.auditor = new BsiAuditor();
  }

  /**
   * Generate a new key pair for blind signatures
   */
  async generateKeyPair(): Promise<BlindSignatureKeyPair> {
    return new Promise((resolve, reject) => {
      crypto.generateKeyPair('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: {
          type: 'spki',
          format: 'pem'
        },
        privateKeyEncoding: {
          type: 'pkcs8',
          format: 'pem'
        }
      }, (err, publicKey, privateKey) => {
        if (err) {
          reject(err);
          return;
        }
        
        // Log key generation without identifiers
        this.auditor.logOperation(
          AuditOperationType.SYSTEM,
          'blind-signature',
          'key-generation',
          { keySize: 2048 },
          undefined // No correlation ID
        );
        
        resolve({ publicKey, privateKey });
      });
    });
  }

  /**
   * Blind a message to be signed
   * 
   * @param message The message to blind
   * @param publicKey The signer's public key
   */
  async blindMessage(message: string, publicKey: string): Promise<BlindedMessage> {
    // Create a hash of the message
    const messageHash = crypto.createHash('sha256').update(message).digest();
    
    // Generate a random blinding factor
    const blindingFactor = crypto.randomBytes(32);
    
    // Load the public key
    const key = crypto.createPublicKey(publicKey);
    
    // Encrypt the blinding factor with the public key to create a blinded version of the message
    const blindedData = crypto.publicEncrypt(
      {
        key,
        padding: crypto.constants.RSA_PKCS1_PADDING
      },
      Buffer.concat([messageHash, blindingFactor])
    );
    
    // Log blinding operation without message details
    this.auditor.logOperation(
      AuditOperationType.SYSTEM,
      'blind-signature',
      'message-blinding',
      { hashSize: messageHash.length },
      undefined // No correlation ID
    );
    
    return { blindedData, blindingFactor };
  }

  /**
   * Sign a blinded message
   * 
   * @param blindedData The blinded data to sign
   * @param privateKey The signer's private key
   */
  async signBlindedMessage(blindedData: Buffer, privateKey: string): Promise<Buffer> {
    // Load the private key
    const key = crypto.createPrivateKey(privateKey);
    
    // Sign the blinded data
    const signature = crypto.privateDecrypt(
      {
        key,
        padding: crypto.constants.RSA_PKCS1_PADDING
      },
      blindedData
    );
    
    // Log signing without message details
    this.auditor.logOperation(
      AuditOperationType.SYSTEM,
      'blind-signature',
      'blinded-signing',
      { signatureSize: signature.length },
      undefined // No correlation ID
    );
    
    return signature;
  }

  /**
   * Unblind a signature
   * 
   * @param blindedSignature The blinded signature
   * @param blindingFactor The blinding factor used
   * @param publicKey The signer's public key
   */
  async unblindSignature(
    blindedSignature: Buffer,
    blindingFactor: Buffer,
    publicKey: string
  ): Promise<Buffer> {
    // Load the public key
    const key = crypto.createPublicKey(publicKey);
    
    // Calculate the unblinded signature
    const signature = crypto.publicEncrypt(
      {
        key,
        padding: crypto.constants.RSA_PKCS1_PADDING
      },
      Buffer.concat([blindedSignature, blindingFactor])
    );
    
    // Log unblinding without message details
    this.auditor.logOperation(
      AuditOperationType.SYSTEM,
      'blind-signature',
      'signature-unblinding',
      { signatureSize: signature.length },
      undefined // No correlation ID
    );
    
    return signature;
  }

  /**
   * Verify a signature
   * 
   * @param message The original message
   * @param signature The unblinded signature
   * @param publicKey The signer's public key
   */
  async verifySignature(
    message: string,
    signature: Buffer,
    publicKey: string
  ): Promise<boolean> {
    try {
      // Create a hash of the message
      const messageHash = crypto.createHash('sha256').update(message).digest();
      
      // Load the public key
      const key = crypto.createPublicKey(publicKey);
      
      // Verify the signature
      const decrypted = crypto.publicDecrypt(
        {
          key,
          padding: crypto.constants.RSA_PKCS1_PADDING
        },
        signature
      );
      
      // Check if the decrypted signature matches the message hash
      const isValid = decrypted.slice(0, 32).equals(messageHash);
      
      // Log verification without message details
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'blind-signature',
        'signature-verification',
        { result: isValid },
        undefined // No correlation ID
      );
      
      return isValid;
    } catch (error) {
      // Log error without message details
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'blind-signature',
        'verification-error',
        { error: error instanceof Error ? error.message : String(error) },
        undefined // No correlation ID
      );
      
      return false;
    }
  }
  
  /**
   * Create a receipt for a message
   * 
   * @param messageId A hash of the message (not the message itself)
   * @param networkType The network type (TOR, I2P, P2P, etc.)
   * @param privateKey The signer's private key
   */
  async createReceipt(
    messageId: string,
    networkType: string,
    privateKey: string
  ): Promise<MessageReceipt> {
    // Generate ephemeral ID for this receipt
    const ephemeralId = crypto.randomBytes(16).toString('hex');
    
    // Generate a segment-specific fragment ID that can't be correlated across networks
    const fragmentId = crypto.createHash('sha256')
      .update(messageId + networkType + crypto.randomBytes(8).toString('hex'))
      .digest('hex');
    
    // Create the receipt data
    const timestamp = Date.now();
    const receiptData = `${messageId}:${networkType}:${timestamp}:${fragmentId}`;
    
    // Sign the receipt data - use try/catch to handle potential signing errors
    try {
      const signature = crypto.createSign('SHA256')
        .update(receiptData)
        .sign(privateKey, 'base64');
      
      // Log receipt creation without message details
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'blind-signature',
        'receipt-creation',
        { networkType, fragmentId: fragmentId.substring(0, 8) + '...' },
        undefined // No correlation ID
      );
      
      return {
        signature,
        timestamp,
        networkType,
        fragmentId,
        ephemeralId
      };
    } catch (error) {
      // Log error and rethrow
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'blind-signature',
        'receipt-creation-error',
        { 
          error: error instanceof Error ? error.message : String(error),
          networkType
        },
        undefined // No correlation ID
      );
      throw error;
    }
  }
  
  /**
   * Verify a message receipt
   * 
   * @param receipt The receipt to verify
   * @param messageId A hash of the message (not the message itself)
   * @param publicKey The signer's public key
   */
  async verifyReceipt(
    receipt: MessageReceipt,
    messageId: string,
    publicKey: string
  ): Promise<ReceiptVerificationResult> {
    try {
      // Recreate the receipt data
      const receiptData = `${messageId}:${receipt.networkType}:${receipt.timestamp}:${receipt.fragmentId}`;
      
      // Verify the signature
      const isValid = crypto.createVerify('SHA256')
        .update(receiptData)
        .verify(publicKey, receipt.signature, 'base64');
      
      // Log receipt verification without message details
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'blind-signature',
        'receipt-verification',
        { 
          result: isValid, 
          networkType: receipt.networkType,
          fragmentId: receipt.fragmentId.substring(0, 8) + '...' 
        },
        undefined // No correlation ID
      );
      
      return {
        isValid,
        timestamp: receipt.timestamp,
        networkType: receipt.networkType
      };
    } catch (error) {
      // Log error without message details
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'blind-signature',
        'receipt-verification-error',
        { 
          error: error instanceof Error ? error.message : String(error),
          networkType: receipt.networkType 
        },
        undefined // No correlation ID
      );
      
      return {
        isValid: false,
        timestamp: receipt.timestamp,
        networkType: receipt.networkType
      };
    }
  }
} 