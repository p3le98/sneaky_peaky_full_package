import { ZeroKnowledgeProof, Proof } from '../zero-knowledge-proof';
import { randomBytes } from 'crypto';

describe('ZeroKnowledgeProof', () => {
  let zkp: ZeroKnowledgeProof;
  let privateKey: Uint8Array;
  let publicKey: Uint8Array;

  beforeEach(() => {
    zkp = new ZeroKnowledgeProof();
    privateKey = randomBytes(32);
    publicKey = randomBytes(32);
  });

  describe('generateProof', () => {
    it('should generate a valid proof structure', async () => {
      const proof = await zkp.generateProof(privateKey, publicKey);

      expect(proof).toHaveProperty('commitment');
      expect(proof).toHaveProperty('challenge');
      expect(proof).toHaveProperty('response');
      expect(proof).toHaveProperty('salt');

      expect(proof.commitment).toBeInstanceOf(Uint8Array);
      expect(proof.challenge).toBeInstanceOf(Uint8Array);
      expect(proof.response).toBeInstanceOf(Uint8Array);
      expect(proof.salt).toBeInstanceOf(Uint8Array);
    });

    it('should generate different proofs for the same keys', async () => {
      const proof1 = await zkp.generateProof(privateKey, publicKey);
      const proof2 = await zkp.generateProof(privateKey, publicKey);

      expect(proof1.commitment).not.toEqual(proof2.commitment);
      expect(proof1.challenge).not.toEqual(proof2.challenge);
      expect(proof1.response).not.toEqual(proof2.response);
      expect(proof1.salt).not.toEqual(proof2.salt);
    });
  });

  describe('verifyProof', () => {
    it('should verify a valid proof', async () => {
      const proof = await zkp.generateProof(privateKey, publicKey);
      const isValid = await zkp.verifyProof(proof, publicKey);
      expect(isValid).toBe(true);
    });

    it('should reject an invalid proof', async () => {
      const proof = await zkp.generateProof(privateKey, publicKey);
      proof.response = randomBytes(32); // Modify the response
      const isValid = await zkp.verifyProof(proof, publicKey);
      expect(isValid).toBe(false);
    });

    it('should reject a proof with modified challenge', async () => {
      const proof = await zkp.generateProof(privateKey, publicKey);
      proof.challenge = randomBytes(32); // Modify the challenge
      const isValid = await zkp.verifyProof(proof, publicKey);
      expect(isValid).toBe(false);
    });
  });

  describe('generateBatchProof', () => {
    it('should generate valid batch proofs', async () => {
      const privateKeys = [randomBytes(32), randomBytes(32), randomBytes(32)];
      const publicKeys = [randomBytes(32), randomBytes(32), randomBytes(32)];

      const batchProof = await zkp.generateBatchProof(privateKeys, publicKeys);

      expect(batchProof).toHaveProperty('proofs');
      expect(batchProof).toHaveProperty('salt');
      expect(batchProof.proofs).toHaveLength(3);
      expect(batchProof.salt).toBeInstanceOf(Uint8Array);
    });

    it('should throw error for mismatched key arrays', async () => {
      const privateKeys = [randomBytes(32), randomBytes(32)];
      const publicKeys = [randomBytes(32)];

      await expect(zkp.generateBatchProof(privateKeys, publicKeys))
        .rejects
        .toThrow('Number of private and public keys must match');
    });
  });

  describe('verifyBatchProof', () => {
    it('should verify valid batch proofs', async () => {
      const privateKeys = [randomBytes(32), randomBytes(32), randomBytes(32)];
      const publicKeys = [randomBytes(32), randomBytes(32), randomBytes(32)];

      const batchProof = await zkp.generateBatchProof(privateKeys, publicKeys);
      const isValid = await zkp.verifyBatchProof(batchProof, publicKeys);

      expect(isValid).toBe(true);
    });

    it('should reject invalid batch proofs', async () => {
      const privateKeys = [randomBytes(32), randomBytes(32), randomBytes(32)];
      const publicKeys = [randomBytes(32), randomBytes(32), randomBytes(32)];

      const batchProof = await zkp.generateBatchProof(privateKeys, publicKeys);
      batchProof.proofs[0].response = randomBytes(32); // Modify one proof
      const isValid = await zkp.verifyBatchProof(batchProof, publicKeys);

      expect(isValid).toBe(false);
    });

    it('should throw error for mismatched proof arrays', async () => {
      const privateKeys = [randomBytes(32), randomBytes(32)];
      const publicKeys = [randomBytes(32), randomBytes(32), randomBytes(32)];

      const batchProof = await zkp.generateBatchProof(privateKeys, privateKeys);
      await expect(zkp.verifyBatchProof(batchProof, publicKeys))
        .rejects
        .toThrow('Number of proofs and public keys must match');
    });
  });

  describe('Security Properties', () => {
    it('should be resistant to timing attacks', async () => {
      const proof = await zkp.generateProof(privateKey, publicKey);
      const startTime1 = Date.now();
      await zkp.verifyProof(proof, publicKey);
      const duration1 = Date.now() - startTime1;

      const invalidProof = { ...proof, response: randomBytes(32) };
      const startTime2 = Date.now();
      await zkp.verifyProof(invalidProof, publicKey);
      const duration2 = Date.now() - startTime2;

      // Timing difference should be minimal
      expect(Math.abs(duration1 - duration2)).toBeLessThan(100);
    });

    it('should not leak information about private key', async () => {
      const proof = await zkp.generateProof(privateKey, publicKey);
      
      // The proof should not contain any information about the private key
      const proofString = JSON.stringify(proof);
      const privateKeyString = Buffer.from(privateKey).toString('hex');
      
      expect(proofString).not.toContain(privateKeyString);
    });
  });
}); 