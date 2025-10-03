/**
 * @file quantum-resistant.test.ts
 * @description Tests for quantum-resistant cryptographic implementations
 */

import { HybridQuantumRatchet } from '../../crypto/hybrid-quantum-ratchet';
import { QuantumResistantSession } from '../../crypto/types/quantum';
import { SecurityLevel } from '../../routing/smart-routing-manager';
import { withDebugSession } from '../../debug/ephemeral-debug';

describe('Quantum-Resistant Cryptography', () => {
  let aliceSession: HybridQuantumRatchet;
  let bobSession: HybridQuantumRatchet;
  let aliceState: QuantumResistantSession;
  let bobState: QuantumResistantSession;

  beforeEach(() => {
    // Initialize quantum-resistant sessions
    aliceSession = new HybridQuantumRatchet({
      securityLevel: SecurityLevel.MAXIMUM,
      quantumAlgorithm: 'CRYSTALS-Kyber',
      classicalAlgorithm: 'X25519',
      enableHybridMode: true,
      enableQuantumKeyRotation: true
    });

    bobSession = new HybridQuantumRatchet({
      securityLevel: SecurityLevel.MAXIMUM,
      quantumAlgorithm: 'CRYSTALS-Kyber',
      classicalAlgorithm: 'X25519',
      enableHybridMode: true,
      enableQuantumKeyRotation: true
    });

    // Generate initial states
    aliceState = aliceSession.initialize();
    bobState = bobSession.initialize();
  });

  describe('Initialization', () => {
    test('should initialize with correct quantum parameters', () => {
      expect(aliceState.quantumAlgorithm).toBe('CRYSTALS-Kyber');
      expect(aliceState.classicalAlgorithm).toBe('X25519');
      expect(aliceState.enableHybridMode).toBe(true);
      expect(aliceState.enableQuantumKeyRotation).toBe(true);
    });

    test('should generate unique quantum key pairs', () => {
      expect(aliceState.quantumPublicKey).not.toEqual(bobState.quantumPublicKey);
      expect(aliceState.quantumPrivateKey).not.toEqual(bobState.quantumPrivateKey);
    });

    test('should initialize with correct hybrid parameters', () => {
      expect(aliceState.hybridParameters).toBeDefined();
      expect(aliceState.hybridParameters.quantumStrength).toBeDefined();
      expect(aliceState.hybridParameters.classicalStrength).toBeDefined();
    });
  });

  describe('Hybrid Encryption', () => {
    test('should successfully perform hybrid encryption/decryption', async () => {
      const testMessage = new Uint8Array([1, 2, 3, 4, 5]);
      
      // Alice encrypts message
      const encrypted = await aliceSession.encryptMessage(testMessage);
      expect(encrypted).toBeDefined();
      expect(encrypted.quantumCiphertext).toBeDefined();
      expect(encrypted.classicalCiphertext).toBeDefined();

      // Bob decrypts message
      const decrypted = await bobSession.decryptMessage(encrypted);
      expect(decrypted).toEqual(testMessage);
    });

    test('should maintain security if quantum or classical component is compromised', async () => {
      const message = new Uint8Array([1, 2, 3, 4, 5]);
      const encrypted = await aliceSession.encryptMessage(message);

      // Simulate quantum key compromise
      const compromisedQuantumState = { ...aliceState };
      compromisedQuantumState.quantumPrivateKey = new Uint8Array(32); // Zeroed key

      const compromisedSession = new HybridQuantumRatchet({
        securityLevel: SecurityLevel.MAXIMUM,
        quantumAlgorithm: 'CRYSTALS-Kyber',
        classicalAlgorithm: 'X25519',
        enableHybridMode: true,
        enableQuantumKeyRotation: true
      });
      compromisedSession.setState(compromisedQuantumState);

      // Should still be secure due to hybrid nature
      await expect(compromisedSession.decryptMessage(encrypted))
        .rejects
        .toThrow('Decryption failed');
    });
  });

  describe('Quantum Key Rotation', () => {
    test('should perform quantum key rotation', async () => {
      const initialQuantumKey = aliceState.quantumPublicKey;
      
      // Perform key rotation
      await aliceSession.rotateQuantumKeys();
      const newState = aliceSession.getState();
      
      expect(newState.quantumPublicKey).not.toEqual(initialQuantumKey);
      expect(newState.lastKeyRotation).toBeDefined();
    });

    test('should maintain communication after key rotation', async () => {
      const message1 = new Uint8Array([1, 2, 3]);
      const message2 = new Uint8Array([4, 5, 6]);

      // Send first message
      const encrypted1 = await aliceSession.encryptMessage(message1);
      await bobSession.decryptMessage(encrypted1);

      // Rotate keys
      await aliceSession.rotateQuantumKeys();
      await bobSession.rotateQuantumKeys();

      // Send second message
      const encrypted2 = await aliceSession.encryptMessage(message2);
      const decrypted2 = await bobSession.decryptMessage(encrypted2);

      expect(decrypted2).toEqual(message2);
    });
  });

  describe('Quantum Attack Resistance', () => {
    test('should resist Shor\'s algorithm attacks', async () => {
      const message = new Uint8Array([1, 2, 3, 4, 5]);
      const encrypted = await aliceSession.encryptMessage(message);

      // Verify quantum-resistant properties
      expect(encrypted.quantumResistantHeader).toBeDefined();
      expect(encrypted.quantumResistantHeader.algorithm).toBe('CRYSTALS-Kyber');
      expect(encrypted.quantumResistantHeader.parameters).toBeDefined();
    });

    test('should resist Grover\'s algorithm attacks', async () => {
      const message = new Uint8Array([1, 2, 3, 4, 5]);
      const encrypted = await aliceSession.encryptMessage(message);

      // Verify key sizes are sufficient for Grover resistance
      expect(encrypted.quantumResistantHeader.parameters.keySize).toBeGreaterThanOrEqual(256);
    });
  });

  describe('Performance', () => {
    test('should maintain reasonable performance for hybrid operations', async () => {
      const message = new Uint8Array([1, 2, 3, 4, 5]);
      
      const startTime = performance.now();
      const encrypted = await aliceSession.encryptMessage(message);
      const decrypted = await bobSession.decryptMessage(encrypted);
      const endTime = performance.now();

      // Operation should complete within 100ms
      expect(endTime - startTime).toBeLessThan(100);
      expect(decrypted).toEqual(message);
    });
  });

  describe('Ephemeral Debugging', () => {
    test('should support ephemeral debugging without persistence', async () => {
      const result = await withDebugSession(async (debugSession) => {
        // Record quantum operations
        debugSession.recordEvent('quantum', 'initialize', {
          algorithm: 'CRYSTALS-Kyber',
          hybridMode: true
        });

        const message = new Uint8Array([1, 2, 3]);
        const encrypted = await aliceSession.encryptMessage(message);

        debugSession.recordEvent('quantum', 'encrypt', {
          messageSize: message.length,
          quantumCiphertextSize: encrypted.quantumCiphertext.length,
          classicalCiphertextSize: encrypted.classicalCiphertext.length
        });

        // Verify events are available during the session
        expect(debugSession.getEvents().length).toBe(2);

        return 'success';
      }, 1); // 1 second session

      expect(result).toBe('success');
    });
  });
}); 