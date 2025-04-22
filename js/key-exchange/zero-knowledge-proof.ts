/**
 * Lightweight Authentication Module
 * 
 * Implements a simple challenge-response protocol using HMAC-SHA256
 * for authentication with lower CPU requirements than full ZK proofs.
 */

import { createHash, createHmac } from 'crypto';

/**
 * Protocol Flow:
 * 
 * Prover                     Verifier
 *   |                          |
 *   |<---- Challenge (c) ------|
 *   |                          |
 *   |---- Response (r) ------->|
 *   |                          |
 *   |                    Verify Response
 */

/**
 * Proof structure containing challenge-response data
 */
export interface AuthProof {
  nonce: Uint8Array;
  timestamp: number;
  signature: Uint8Array;
}

export class LightweightAuth {
  private readonly nonceLength: number = 16;
  
  constructor() {
    // No complex setup required
  }

  /**
   * Generate an authentication proof using HMAC
   * @param privateKey - Private key for signing
   * @param publicKey - Public key to include in the message
   * @returns Authentication proof
   */
  async generateProof(privateKey: Uint8Array, publicKey: string): Promise<AuthProof> {
    // Create timestamp and nonce for replay protection
    const timestamp = Date.now();
    const nonce = crypto.getRandomValues(new Uint8Array(this.nonceLength));
    
    // Create the message to sign
    const message = new Uint8Array([
      ...new TextEncoder().encode(publicKey),
      ...nonce,
      ...new Uint8Array(new Int32Array([timestamp]).buffer)
    ]);
    
    // Create HMAC signature
    const hmac = createHmac('sha256', Buffer.from(privateKey))
      .update(Buffer.from(message))
      .digest();
    
    // Return the proof
    return {
      nonce,
      timestamp,
      signature: new Uint8Array(hmac)
    };
  }

  /**
   * Verify an authentication proof
   * @param proof - Authentication proof to verify
   * @param publicKey - Public key to verify against
   * @param privateKey - Private key for verification (in a real system, this would be derived from stored secrets)
   * @returns Whether the proof is valid
   */
  async verifyProof(proof: AuthProof, publicKey: string, privateKey: Uint8Array): Promise<boolean> {
    // Check for replay attacks using timestamp
    const currentTime = Date.now();
    const timeDiff = currentTime - proof.timestamp;
    
    // Reject if more than 5 minutes old
    if (timeDiff > 5 * 60 * 1000 || timeDiff < -60 * 1000) {
      return false;
    }
    
    // Recreate the message
    const message = new Uint8Array([
      ...new TextEncoder().encode(publicKey),
      ...proof.nonce,
      ...new Uint8Array(new Int32Array([proof.timestamp]).buffer)
    ]);
    
    // Create expected HMAC
    const expectedHmac = createHmac('sha256', Buffer.from(privateKey))
      .update(Buffer.from(message))
      .digest();
    
    // Compare signatures
    return this.constantTimeCompare(
      Buffer.from(proof.signature),
      Buffer.from(expectedHmac)
    );
  }
  
  /**
   * Constant-time comparison of two buffers to prevent timing attacks
   */
  private constantTimeCompare(a: Buffer, b: Buffer): boolean {
    if (a.length !== b.length) {
      return false;
    }
    
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    
    return result === 0;
  }
} 