import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PostQuantumAuditor } from '../../src/security/post-quantum-auditor';

describe('Post-Quantum Cryptography Readiness', () => {
  let auditor: PostQuantumAuditor;

  beforeEach(() => {
    auditor = new PostQuantumAuditor();
    vi.clearAllMocks();
  });

  describe('Algorithm Resistance', () => {
    it('should assess quantum resistance of algorithms', async () => {
      const results = await auditor.assessAlgorithmResistance();
      expect(results.quantumResistant).toBe(true);
      expect(results.keyLengthsSufficient).toBe(true);
      expect(results.algorithmsSupported).toContain('CRYSTALS-Kyber');
      expect(results.algorithmsSupported).toContain('NTRU');
      expect(results.issues).toHaveLength(0);
    });

    it('should verify key lengths meet requirements', async () => {
      const results = await auditor.assessAlgorithmResistance();
      expect(results.keyLengthsSufficient).toBe(true);
      expect(results.issues).toHaveLength(0);
    });
  });

  describe('Hybrid Implementation', () => {
    it('should evaluate hybrid cryptography setup', async () => {
      const results = await auditor.evaluateHybridImplementation();
      expect(results.hybridEnabled).toBe(true);
      expect(results.transitionReady).toBe(true);
      expect(results.classicalAlgorithms).toContain('RSA');
      expect(results.quantumAlgorithms).toContain('CRYSTALS-Kyber');
      expect(results.issues).toHaveLength(0);
    });

    it('should check transition readiness', async () => {
      const results = await auditor.evaluateHybridImplementation();
      expect(results.transitionReady).toBe(true);
      expect(results.issues).toHaveLength(0);
    });
  });

  describe('Key Exchange', () => {
    it('should verify key exchange mechanisms', async () => {
      const results = await auditor.verifyKeyExchange();
      expect(results.quantumSafeExchange).toBe(true);
      expect(results.forwardSecrecy).toBe(true);
      expect(results.keyAgreementProtocols).toContain('Kyber');
      expect(results.issues).toHaveLength(0);
    });

    it('should ensure forward secrecy', async () => {
      const results = await auditor.verifyKeyExchange();
      expect(results.forwardSecrecy).toBe(true);
      expect(results.issues).toHaveLength(0);
    });
  });

  describe('Implementation Security', () => {
    it('should verify implementation security', async () => {
      const results = await auditor.verifyImplementationSecurity();
      expect(results.sideChannelResistant).toBe(true);
      expect(results.timingAttackResistant).toBe(true);
      expect(results.constantTimeOperations).toBe(true);
      expect(results.issues).toHaveLength(0);
    });

    it('should check for side-channel vulnerabilities', async () => {
      const results = await auditor.verifyImplementationSecurity();
      expect(results.sideChannelResistant).toBe(true);
      expect(results.issues).toHaveLength(0);
    });
  });

  describe('Migration Strategy', () => {
    it('should evaluate migration strategy', async () => {
      const results = await auditor.evaluateMigrationStrategy();
      expect(results.strategyDefined).toBe(true);
      expect(results.timelineRealistic).toBe(true);
      expect(results.rollbackPlan).toBe(true);
      expect(results.issues).toHaveLength(0);
    });

    it('should verify rollback capabilities', async () => {
      const results = await auditor.evaluateMigrationStrategy();
      expect(results.rollbackPlan).toBe(true);
      expect(results.issues).toHaveLength(0);
    });
  });
}); 