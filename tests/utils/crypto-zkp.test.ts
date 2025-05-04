import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createZeroKnowledgeProof, ZeroKnowledgeProof } from '../../src/utils/crypto';

describe('Zero Knowledge Proof Functions', () => {
  // Mock crypto for testing
  let originalRandomValues: any;
  
  beforeEach(() => {
    // Save original crypto methods
    originalRandomValues = crypto.getRandomValues;
    
    // Reset mocks for each test
    vi.resetAllMocks();
    
    // Mock getRandomValues
    crypto.getRandomValues = vi.fn().mockImplementation((buffer) => {
      // Fill buffer with some predictable values
      new Uint8Array(buffer).fill(42);
      return buffer;
    });
  });
  
  afterEach(() => {
    // Restore original methods
    crypto.getRandomValues = originalRandomValues;
  });
  
  describe('createZeroKnowledgeProof', () => {
    it('should create a proof with string secret', async () => {
      // Test input
      const secret = 'test-secret';
      const challenge = new Uint8Array([10, 20, 30, 40]);
      
      // Call the function
      const proof = await createZeroKnowledgeProof(secret, challenge);
      
      // Verify the result structure
      expect(proof).toBeDefined();
      expect(proof.commitment).toBeInstanceOf(Uint8Array);
      expect(proof.challenge).toBeInstanceOf(Uint8Array);
      expect(proof.response).toBeInstanceOf(Uint8Array);
      
      // Verify challenge is the same as input
      expect(Array.from(proof.challenge)).toEqual(Array.from(challenge));
    });
    
    it('should create a proof with Uint8Array secret', async () => {
      // Test input
      const secret = new Uint8Array([1, 2, 3, 4, 5]);
      const challenge = new Uint8Array([10, 20, 30, 40]);
      
      // Call the function
      const proof = await createZeroKnowledgeProof(secret, challenge);
      
      // Verify the result structure
      expect(proof).toBeDefined();
      expect(proof.commitment).toBeInstanceOf(Uint8Array);
      expect(proof.challenge).toBeInstanceOf(Uint8Array);
      expect(proof.response).toBeInstanceOf(Uint8Array);
    });
    
    it('should handle empty challenge gracefully', async () => {
      // Test with empty challenge
      const secret = 'test-secret';
      const challenge = new Uint8Array(0);
      
      // Should not throw
      const proof = await createZeroKnowledgeProof(secret, challenge);
      
      // Verify the result still has expected structure
      expect(proof).toBeDefined();
      expect(proof.commitment).toBeInstanceOf(Uint8Array);
      expect(proof.challenge).toBeInstanceOf(Uint8Array);
      expect(proof.response).toBeInstanceOf(Uint8Array);
    });
    
    it('should produce deterministic response for same inputs', async () => {
      // Test inputs
      const secret = 'test-secret';
      const challenge = new Uint8Array([10, 20, 30, 40]);
      
      // Call the function twice with the same inputs
      const proof1 = await createZeroKnowledgeProof(secret, challenge);
      const proof2 = await createZeroKnowledgeProof(secret, challenge);
      
      // The responses should be the same (deterministic for same inputs)
      expect(Array.from(proof1.response)).toEqual(Array.from(proof2.response));
    });
    
    it('should call crypto.getRandomValues for commitment generation', async () => {
      // Create a spy on getRandomValues
      const randomSpy = vi.spyOn(crypto, 'getRandomValues');
      
      // Test inputs
      const secret = 'test-secret';
      const challenge = new Uint8Array([10, 20, 30, 40]);
      
      // Call the function
      await createZeroKnowledgeProof(secret, challenge);
      
      // Verify crypto.getRandomValues was called
      expect(randomSpy).toHaveBeenCalled();
      // It should have been called with a Uint8Array of size 32 (commitment size)
      expect(randomSpy.mock.calls[0][0].byteLength).toBe(32);
    });
    
    it('should generate different commitments for different calls', async () => {
      // Override the mock to return different values on each call
      let callCount = 0;
      crypto.getRandomValues = vi.fn().mockImplementation((buffer) => {
        // Fill with different values based on call count
        new Uint8Array(buffer).fill(callCount === 0 ? 1 : 2);
        callCount++;
        return buffer;
      });
      
      // Same secret and challenge
      const secret = 'test-secret';
      const challenge = new Uint8Array([10, 20, 30, 40]);
      
      // Create proofs with the same inputs but different random commitments
      const proof1 = await createZeroKnowledgeProof(secret, challenge);
      const proof2 = await createZeroKnowledgeProof(secret, challenge);
      
      // The commitments should be different
      expect(Array.from(proof1.commitment)).not.toEqual(Array.from(proof2.commitment));
    });
  });
}); 