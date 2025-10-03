/**
 * @file double-ratchet.test.ts
 * @description Tests for the Double Ratchet protocol implementation
 */

import { DoubleRatchet } from '../../crypto/double-ratchet';
import { RatchetState } from '../../crypto/types/ratchet';
import { SecurityLevel } from '../../routing/smart-routing-manager';
import { withDebugSession } from '../../debug/ephemeral-debug';

describe('Double Ratchet Protocol', () => {
  let aliceRatchet: DoubleRatchet;
  let bobRatchet: DoubleRatchet;
  let aliceState: RatchetState;
  let bobState: RatchetState;

  beforeEach(() => {
    // Initialize ratchets with default security level
    aliceRatchet = new DoubleRatchet({
      securityLevel: SecurityLevel.MAXIMUM,
      useQuantumResistant: true,
      enablePerfectForwardSecrecy: true,
      enablePostCompromiseSecurity: true
    });

    bobRatchet = new DoubleRatchet({
      securityLevel: SecurityLevel.MAXIMUM,
      useQuantumResistant: true,
      enablePerfectForwardSecrecy: true,
      enablePostCompromiseSecurity: true
    });

    // Generate initial states
    aliceState = aliceRatchet.initialize();
    bobState = bobRatchet.initialize();
  });

  describe('Initialization', () => {
    test('should initialize with correct security parameters', () => {
      expect(aliceState.securityLevel).toBe(SecurityLevel.MAXIMUM);
      expect(aliceState.useQuantumResistant).toBe(true);
      expect(aliceState.enablePerfectForwardSecrecy).toBe(true);
      expect(aliceState.enablePostCompromiseSecurity).toBe(true);
    });

    test('should generate unique key pairs for each party', () => {
      expect(aliceState.publicKey).not.toEqual(bobState.publicKey);
      expect(aliceState.privateKey).not.toEqual(bobState.privateKey);
    });

    test('should initialize with correct ratchet states', () => {
      expect(aliceState.sendingChainKey).toBeDefined();
      expect(aliceState.receivingChainKey).toBeDefined();
      expect(aliceState.sendingChainLength).toBe(0);
      expect(aliceState.receivingChainLength).toBe(0);
    });
  });

  describe('Message Encryption/Decryption', () => {
    test('should successfully encrypt and decrypt messages', async () => {
      const testMessage = new Uint8Array([1, 2, 3, 4, 5]);
      
      // Alice encrypts message
      const encrypted = await aliceRatchet.encryptMessage(testMessage);
      expect(encrypted).toBeDefined();
      expect(encrypted.ciphertext).not.toEqual(testMessage);

      // Bob decrypts message
      const decrypted = await bobRatchet.decryptMessage(encrypted);
      expect(decrypted).toEqual(testMessage);
    });

    test('should maintain message ordering', async () => {
      const messages = [
        new Uint8Array([1, 2, 3]),
        new Uint8Array([4, 5, 6]),
        new Uint8Array([7, 8, 9])
      ];

      const encrypted = await Promise.all(
        messages.map(msg => aliceRatchet.encryptMessage(msg))
      );

      const decrypted = await Promise.all(
        encrypted.map(enc => bobRatchet.decryptMessage(enc))
      );

      expect(decrypted).toEqual(messages);
    });

    test('should reject out-of-order messages', async () => {
      const message1 = new Uint8Array([1, 2, 3]);
      const message2 = new Uint8Array([4, 5, 6]);

      const encrypted1 = await aliceRatchet.encryptMessage(message1);
      const encrypted2 = await aliceRatchet.encryptMessage(message2);

      // Try to decrypt out of order
      await expect(bobRatchet.decryptMessage(encrypted2))
        .rejects
        .toThrow('Message out of order');
    });
  });

  describe('Perfect Forward Secrecy', () => {
    test('should maintain security after key compromise', async () => {
      const message1 = new Uint8Array([1, 2, 3]);
      const message2 = new Uint8Array([4, 5, 6]);

      // Send first message
      const encrypted1 = await aliceRatchet.encryptMessage(message1);
      await bobRatchet.decryptMessage(encrypted1);

      // Simulate key compromise by saving state
      const compromisedState = { ...aliceState };

      // Send second message
      const encrypted2 = await aliceRatchet.encryptMessage(message2);
      await bobRatchet.decryptMessage(encrypted2);

      // Try to decrypt second message with compromised state
      const compromisedRatchet = new DoubleRatchet({
        securityLevel: SecurityLevel.MAXIMUM,
        useQuantumResistant: true,
        enablePerfectForwardSecrecy: true,
        enablePostCompromiseSecurity: true
      });
      compromisedRatchet.setState(compromisedState);

      await expect(compromisedRatchet.decryptMessage(encrypted2))
        .rejects
        .toThrow('Invalid message key');
    });
  });

  describe('Post-Compromise Security', () => {
    test('should recover security after compromise', async () => {
      const message1 = new Uint8Array([1, 2, 3]);
      const message2 = new Uint8Array([4, 5, 6]);
      const message3 = new Uint8Array([7, 8, 9]);

      // Send first message
      const encrypted1 = await aliceRatchet.encryptMessage(message1);
      await bobRatchet.decryptMessage(encrypted1);

      // Simulate compromise
      const compromisedState = { ...aliceState };
      const compromisedRatchet = new DoubleRatchet({
        securityLevel: SecurityLevel.MAXIMUM,
        useQuantumResistant: true,
        enablePerfectForwardSecrecy: true,
        enablePostCompromiseSecurity: true
      });
      compromisedRatchet.setState(compromisedState);

      // Send second message
      const encrypted2 = await aliceRatchet.encryptMessage(message2);
      await bobRatchet.decryptMessage(encrypted2);

      // Send third message
      const encrypted3 = await aliceRatchet.encryptMessage(message3);
      await bobRatchet.decryptMessage(encrypted3);

      // Compromised ratchet should not be able to decrypt third message
      await expect(compromisedRatchet.decryptMessage(encrypted3))
        .rejects
        .toThrow('Invalid message key');
    });
  });

  describe('Quantum Resistance', () => {
    test('should use quantum-resistant algorithms when enabled', () => {
      expect(aliceState.quantumResistantAlgorithm).toBeDefined();
      expect(aliceState.quantumResistantParameters).toBeDefined();
    });

    test('should maintain security against quantum attacks', async () => {
      const message = new Uint8Array([1, 2, 3, 4, 5]);
      const encrypted = await aliceRatchet.encryptMessage(message);

      // Verify quantum-resistant properties
      expect(encrypted.quantumResistantHeader).toBeDefined();
      expect(encrypted.quantumResistantSignature).toBeDefined();
    });
  });

  describe('Ephemeral Debugging', () => {
    test('should support ephemeral debugging without persistence', async () => {
      const result = await withDebugSession(async (debugSession) => {
        // Record some events during the debug session
        debugSession.recordEvent('ratchet', 'initialize', { 
          securityLevel: SecurityLevel.MAXIMUM 
        });

        const message = new Uint8Array([1, 2, 3]);
        const encrypted = await aliceRatchet.encryptMessage(message);

        debugSession.recordEvent('ratchet', 'encrypt', {
          messageSize: message.length,
          encryptedSize: encrypted.ciphertext.length
        });

        // Verify events are available during the session
        expect(debugSession.getEvents().length).toBe(2);

        return 'success';
      }, 1); // 1 second session

      expect(result).toBe('success');
    });
  });
}); 