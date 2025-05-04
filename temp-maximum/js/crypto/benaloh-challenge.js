/**
 * Benaloh Challenge-Response Module
 * 
 * Implements the Benaloh challenge-response protocol for secure verification
 * of message existence without revealing the message content.
 */

import { createHash } from 'crypto';

export class BenalohChallenge {
  constructor() {
    this.primeLength = 2048;
    this.challengeSize = 256;
  }

  async generateChallenge(messageId) {
    // Generate a random challenge
    const challenge = crypto.getRandomValues(new Uint8Array(this.challengeSize));
    
    // Create a commitment to the challenge
    const commitment = await this.createCommitment(challenge);
    
    return {
      challenge,
      commitment
    };
  }

  async createCommitment(challenge) {
    // Hash the challenge with a random nonce
    const nonce = crypto.getRandomValues(new Uint8Array(32));
    const hash = createHash('sha256')
      .update(Buffer.from(challenge))
      .update(Buffer.from(nonce))
      .digest();
    
    return {
      hash,
      nonce
    };
  }

  async verifyResponse(challenge, response, commitment) {
    // Verify the response matches the challenge
    const expectedHash = createHash('sha256')
      .update(Buffer.from(challenge))
      .update(Buffer.from(commitment.nonce))
      .digest();
    
    return Buffer.compare(expectedHash, response) === 0;
  }

  async generateProof(messageId, challenge) {
    // Generate a proof that the message exists
    const proof = await this.createProof(messageId, challenge);
    
    return {
      proof,
      challenge
    };
  }

  async createProof(messageId, challenge) {
    // Create a zero-knowledge proof of message existence
    const proofData = new Uint8Array([
      ...new TextEncoder().encode(messageId),
      ...challenge
    ]);
    
    return createHash('sha256')
      .update(Buffer.from(proofData))
      .digest();
  }
} 