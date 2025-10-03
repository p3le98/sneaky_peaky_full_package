/**
 * @file secret-sharing.ts
 * @description Implements Shamir's Secret Sharing for message redundancy
 */

import * as crypto from 'crypto';
import { BsiAuditor, AuditOperationType } from '../audit/bsi';

/**
 * Secret Sharing implementation using Shamir's Secret Sharing scheme
 */
export class SecretSharing {
  private auditor: BsiAuditor;

  constructor() {
    this.auditor = new BsiAuditor();
  }

  /**
   * Split a message into n shares, where k shares are required for reconstruction
   * 
   * @param message Message to split
   * @param totalShares Total number of shares to create
   * @param requiredShares Number of shares required for reconstruction
   */
  async split(
    message: Uint8Array,
    totalShares: number,
    requiredShares: number
  ): Promise<Uint8Array[]> {
    if (requiredShares > totalShares) {
      throw new Error('Required shares cannot be greater than total shares');
    }

    try {
      // Generate random coefficients for the polynomial
      const coefficients = this.generateCoefficients(message, requiredShares - 1);
      
      // Generate shares by evaluating the polynomial at different points
      const shares: Uint8Array[] = [];
      for (let i = 1; i <= totalShares; i++) {
        const share = this.evaluatePolynomial(coefficients, i);
        shares.push(share);
      }

      // Log operation without message details
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'secret-sharing',
        'message-split',
        {
          totalShares,
          requiredShares
        },
        undefined // No correlation ID
      );

      return shares;
    } catch (error) {
      // Log error without message details
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'secret-sharing',
        'split-error',
        { error: error instanceof Error ? error.message : String(error) },
        undefined // No correlation ID
      );

      throw error;
    }
  }

  /**
   * Reconstruct a message from shares
   * 
   * @param shares Array of shares to reconstruct from
   */
  async reconstruct(shares: Uint8Array[]): Promise<Uint8Array> {
    try {
      // Use Lagrange interpolation to reconstruct the original message
      const reconstructed = this.lagrangeInterpolate(shares);

      // Log operation without message details
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'secret-sharing',
        'message-reconstructed',
        {
          shareCount: shares.length
        },
        undefined // No correlation ID
      );

      return reconstructed;
    } catch (error) {
      // Log error without message details
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'secret-sharing',
        'reconstruct-error',
        { error: error instanceof Error ? error.message : String(error) },
        undefined // No correlation ID
      );

      throw error;
    }
  }

  /**
   * Generate random coefficients for the polynomial
   */
  private generateCoefficients(
    message: Uint8Array,
    degree: number
  ): Uint8Array[] {
    const coefficients: Uint8Array[] = [message];
    
    for (let i = 0; i < degree; i++) {
      coefficients.push(crypto.randomBytes(message.length));
    }
    
    return coefficients;
  }

  /**
   * Evaluate the polynomial at a given point
   */
  private evaluatePolynomial(
    coefficients: Uint8Array[],
    x: number
  ): Uint8Array {
    let result = new Uint8Array(coefficients[0].length);
    
    for (let i = 0; i < coefficients.length; i++) {
      const term = this.multiplyBytes(
        coefficients[i],
        Math.pow(x, i)
      );
      result = this.xorBytes(result, term);
    }
    
    return result;
  }

  /**
   * Multiply bytes by a scalar
   */
  private multiplyBytes(bytes: Uint8Array, scalar: number): Uint8Array {
    const result = new Uint8Array(bytes.length);
    
    for (let i = 0; i < bytes.length; i++) {
      result[i] = bytes[i] * scalar;
    }
    
    return result;
  }

  /**
   * XOR two byte arrays
   */
  private xorBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
    const result = new Uint8Array(a.length);
    
    for (let i = 0; i < a.length; i++) {
      result[i] = a[i] ^ b[i];
    }
    
    return result;
  }

  /**
   * Perform Lagrange interpolation to reconstruct the original message
   */
  private lagrangeInterpolate(shares: Uint8Array[]): Uint8Array {
    const result = new Uint8Array(shares[0].length);
    
    for (let i = 0; i < shares.length; i++) {
      const term = this.multiplyBytes(
        shares[i],
        this.lagrangeCoefficient(i, shares.length)
      );
      this.xorBytes(result, term);
    }
    
    return result;
  }

  /**
   * Calculate Lagrange coefficient
   */
  private lagrangeCoefficient(i: number, n: number): number {
    let numerator = 1;
    let denominator = 1;
    
    for (let j = 0; j < n; j++) {
      if (j !== i) {
        numerator *= (0 - (j + 1));
        denominator *= ((i + 1) - (j + 1));
      }
    }
    
    return numerator / denominator;
  }
} 