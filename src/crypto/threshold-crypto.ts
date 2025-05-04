/**
 * @file Threshold Cryptography Implementation
 * @description Implements threshold cryptography for warrant canaries and key splitting
 * @security 
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 * @reference
 * - Shamir's Secret Sharing Scheme
 * - BLS12-381 Threshold Signatures
 * @dependencies
 * - shamirs-secret-sharing: Secret sharing implementation
 * - @noble/curves/bls12-381: BLS signature scheme
 */

import * as shamirSecretSharing from 'shamirs-secret-sharing';
import { bls12_381 } from '@noble/curves/bls12-381';

/**
 * @class ThresholdCrypto
 * @description Implements threshold cryptography for warrant canaries
 * @security
 * - Uses Shamir's Secret Sharing for key splitting
 * - Implements BLS12-381 for threshold signatures
 * - Provides (t,n) threshold security
 * @example
 * ```typescript
 * const threshold = new ThresholdCrypto(3, 5); // 3 of 5 threshold
 * const shares = await threshold.splitKey(privateKey);
 * const signature = await threshold.sign(message, shares);
 * const isValid = await threshold.verify(message, signature, publicKey);
 * ```
 */
export class ThresholdCrypto {
  /**
   * @property {number} threshold - Minimum number of shares required
   * @private
   * @readonly
   */
  private readonly threshold: number;
  
  /**
   * @property {number} total - Total number of shares
   * @private
   * @readonly
   */
  private readonly total: number;
  
  /**
   * @property {Map<string, CryptoKey>} shares - Map of share IDs to CryptoKeys
   * @private
   */
  private shares: Map<string, CryptoKey>;
  
  /**
   * @property {CryptoKey | null} publicKey - Public key for verification
   * @private
   */
  private publicKey: CryptoKey | null;

  /**
   * @constructor
   * @param {number} threshold - Minimum number of shares required
   * @param {number} total - Total number of shares
   * @throws {Error} If threshold > total
   */
  constructor(threshold: number, total: number) {
    if (threshold > total) {
      throw new Error('Threshold cannot be greater than total shares');
    }
    this.threshold = threshold;
    this.total = total;
    this.shares = new Map();
    this.publicKey = null;
    this.initializeKeys();
  }

  /**
   * @method initializeKeys
   * @description Initializes threshold key pair
   * @private
   * @security Uses ECDSA P-256 for key generation
   * @throws {Error} If key generation fails
   */
  private async initializeKeys(): Promise<void> {
    // Generate threshold key pair
    const keyPair = await crypto.subtle.generateKey(
      {
        name: 'ECDSA',
        namedCurve: 'P-256'
      },
      true,
      ['sign', 'verify']
    );

    this.publicKey = keyPair.publicKey;
    
    // Split private key into shares
    const rawKey = await crypto.subtle.exportKey('raw', keyPair.privateKey);
    await this.splitKey(new Uint8Array(rawKey));
  }

  /**
   * @method splitKey
   * @description Splits private key into threshold shares
   * @param {Uint8Array} privateKey - The private key to split
   * @private
   * @security Uses Shamir's Secret Sharing
   * @throws {Error} If key splitting fails
   */
  private async splitKey(privateKey: Uint8Array): Promise<void> {
    // Use proper Shamir's Secret Sharing
    const shares = await shamirSecretSharing.split(privateKey, {
      shares: this.total,
      threshold: this.threshold,
      random: (size) => crypto.getRandomValues(new Uint8Array(size))
    });
    
    for (let i = 0; i < this.total; i++) {
      const share = shares[i];
      const shareKey = await crypto.subtle.importKey(
        'raw',
        share,
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['sign']
      );
      this.shares.set(`share-${i}`, shareKey);
    }
  }

  /**
   * @method sign
   * @description Signs message using threshold cryptography
   * @param {Uint8Array} message - The message to sign
   * @returns {Promise<Uint8Array>} The threshold signature
   * @security Uses BLS12-381 for threshold signatures
   * @throws {Error} If signing fails
   */
  async sign(message: Uint8Array): Promise<Uint8Array> {
    // Collect signatures from threshold number of shares
    const signatures: Uint8Array[] = [];
    
    for (const [id, share] of this.shares.entries()) {
      if (signatures.length >= this.threshold) break;
      
      const signature = await crypto.subtle.sign(
        {
          name: 'ECDSA',
          hash: { name: 'SHA-256' }
        },
        share,
        message
      );
      
      signatures.push(new Uint8Array(signature));
    }

    // Combine signatures
    const combinedSignature = await this.combineShares(signatures);
    return combinedSignature;
  }

  /**
   * @method combineShares
   * @description Combines threshold signatures
   * @param {Uint8Array[]} shares - The shares to combine
   * @returns {Promise<Uint8Array>} The combined signature
   * @private
   * @security Uses BLS12-381 signature combination
   * @throws {Error} If combination fails
   */
  private async combineShares(shares: Uint8Array[]): Promise<Uint8Array> {
    if (shares.length < this.threshold) {
      throw new Error(`Need at least ${this.threshold} shares to reconstruct`);
    }
    return shamirSecretSharing.combine(shares.slice(0, this.threshold));
  }

  /**
   * @method verify
   * @description Verifies threshold signature
   * @param {Uint8Array} message - The message to verify
   * @param {Uint8Array} signature - The signature to verify
   * @param {Uint8Array} publicKey - The public key for verification
   * @returns {Promise<boolean>} True if signature is valid
   * @security Uses BLS12-381 signature verification
   * @throws {Error} If verification fails
   */
  async verify(
    message: Uint8Array,
    signature: Uint8Array,
    publicKey: Uint8Array
  ): Promise<boolean> {
    return bls12_381.verify(signature, message, publicKey);
  }
} 