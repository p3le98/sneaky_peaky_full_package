import { DoubleRatchet } from '../../src/crypto/double-ratchet';
import { SecureStorage } from '../../src/crypto/secure-storage';
import { TPMStorage } from '../../src/crypto/secure-storage';

describe('Double Ratchet Implementation', () => {
  let aliceRatchet: DoubleRatchet;
  let bobRatchet: DoubleRatchet;
  let storage: SecureStorage;

  beforeEach(async () => {
    storage = new TPMStorage();
    await storage.initialize();
    
    aliceRatchet = new DoubleRatchet('alice-session', storage);
    bobRatchet = new DoubleRatchet('bob-session', storage);
  });

  it('should initialize with a shared secret', async () => {
    const sharedSecret = new Uint8Array(32);
    crypto.getRandomValues(sharedSecret);

    await aliceRatchet.initialize(sharedSecret);
    await bobRatchet.initialize(sharedSecret);

    // Test that both ratchets are initialized
    const message = new TextEncoder().encode('Hello, World!');
    const encrypted = await aliceRatchet.encryptMessage(message);
    const decrypted = await bobRatchet.decryptMessage(encrypted);

    expect(decrypted).toEqual(message);
  });

  it('should maintain perfect forward secrecy', async () => {
    const sharedSecret = new Uint8Array(32);
    crypto.getRandomValues(sharedSecret);

    await aliceRatchet.initialize(sharedSecret);
    await bobRatchet.initialize(sharedSecret);

    // Exchange some messages
    const message1 = new TextEncoder().encode('Message 1');
    const message2 = new TextEncoder().encode('Message 2');
    const message3 = new TextEncoder().encode('Message 3');

    const encrypted1 = await aliceRatchet.encryptMessage(message1);
    const encrypted2 = await aliceRatchet.encryptMessage(message2);
    const encrypted3 = await aliceRatchet.encryptMessage(message3);

    const decrypted1 = await bobRatchet.decryptMessage(encrypted1);
    const decrypted2 = await bobRatchet.decryptMessage(encrypted2);
    const decrypted3 = await bobRatchet.decryptMessage(encrypted3);

    expect(decrypted1).toEqual(message1);
    expect(decrypted2).toEqual(message2);
    expect(decrypted3).toEqual(message3);

    // Verify that each message uses a different key
    const header1 = encrypted1.slice(0, 32);
    const header2 = encrypted2.slice(0, 32);
    const header3 = encrypted3.slice(0, 32);

    expect(header1).not.toEqual(header2);
    expect(header2).not.toEqual(header3);
  });

  it('should handle bidirectional communication', async () => {
    const sharedSecret = new Uint8Array(32);
    crypto.getRandomValues(sharedSecret);

    await aliceRatchet.initialize(sharedSecret);
    await bobRatchet.initialize(sharedSecret);

    // Alice sends to Bob
    const aliceMessage = new TextEncoder().encode('Hello from Alice');
    const encryptedAlice = await aliceRatchet.encryptMessage(aliceMessage);
    const decryptedAlice = await bobRatchet.decryptMessage(encryptedAlice);
    expect(decryptedAlice).toEqual(aliceMessage);

    // Bob sends to Alice
    const bobMessage = new TextEncoder().encode('Hello from Bob');
    const encryptedBob = await bobRatchet.encryptMessage(bobMessage);
    const decryptedBob = await aliceRatchet.decryptMessage(encryptedBob);
    expect(decryptedBob).toEqual(bobMessage);
  });

  it('should handle out-of-order messages', async () => {
    const sharedSecret = new Uint8Array(32);
    crypto.getRandomValues(sharedSecret);

    await aliceRatchet.initialize(sharedSecret);
    await bobRatchet.initialize(sharedSecret);

    // Generate messages
    const message1 = new TextEncoder().encode('Message 1');
    const message2 = new TextEncoder().encode('Message 2');
    const message3 = new TextEncoder().encode('Message 3');

    const encrypted1 = await aliceRatchet.encryptMessage(message1);
    const encrypted2 = await aliceRatchet.encryptMessage(message2);
    const encrypted3 = await aliceRatchet.encryptMessage(message3);

    // Deliver messages out of order
    const decrypted3 = await bobRatchet.decryptMessage(encrypted3);
    const decrypted1 = await bobRatchet.decryptMessage(encrypted1);
    const decrypted2 = await bobRatchet.decryptMessage(encrypted2);

    expect(decrypted1).toEqual(message1);
    expect(decrypted2).toEqual(message2);
    expect(decrypted3).toEqual(message3);
  });

  it('should handle session persistence', async () => {
    const sharedSecret = new Uint8Array(32);
    crypto.getRandomValues(sharedSecret);

    await aliceRatchet.initialize(sharedSecret);
    await bobRatchet.initialize(sharedSecret);

    // Exchange some messages
    const message1 = new TextEncoder().encode('Message 1');
    const encrypted1 = await aliceRatchet.encryptMessage(message1);
    await bobRatchet.decryptMessage(encrypted1);

    // Create new instances with same session IDs
    const newAliceRatchet = new DoubleRatchet('alice-session', storage);
    const newBobRatchet = new DoubleRatchet('bob-session', storage);

    // Should be able to continue the conversation
    const message2 = new TextEncoder().encode('Message 2');
    const encrypted2 = await newAliceRatchet.encryptMessage(message2);
    const decrypted2 = await newBobRatchet.decryptMessage(encrypted2);

    expect(decrypted2).toEqual(message2);
  });

  it('should throw error when not initialized', async () => {
    const message = new TextEncoder().encode('Test message');
    
    await expect(aliceRatchet.encryptMessage(message))
      .rejects
      .toThrow('Double Ratchet not initialized');
    
    await expect(aliceRatchet.decryptMessage(message))
      .rejects
      .toThrow('Double Ratchet not initialized');
  });

  it('should securely delete skipped message keys', async () => {
    const sharedSecret = new Uint8Array(32);
    crypto.getRandomValues(sharedSecret);

    await aliceRatchet.initialize(sharedSecret);
    await bobRatchet.initialize(sharedSecret);

    // Generate messages
    const message1 = new TextEncoder().encode('Message 1');
    const message2 = new TextEncoder().encode('Message 2');
    const message3 = new TextEncoder().encode('Message 3');

    const encrypted1 = await aliceRatchet.encryptMessage(message1);
    const encrypted2 = await aliceRatchet.encryptMessage(message2);
    const encrypted3 = await aliceRatchet.encryptMessage(message3);

    // Decrypt only the third message (creating skipped keys for 1 and 2)
    const decrypted3 = await bobRatchet.decryptMessage(encrypted3);
    expect(decrypted3).toEqual(message3);
    
    // Check if skipped keys exist (implementation detail for test)
    expect((bobRatchet as any).skippedMessageKeys.size).toBeGreaterThan(0);
    
    // Trigger cleanup of keys
    await bobRatchet.cleanupSkippedKeys();
    
    // Now the message keys for 1 and 2 should be securely deleted
    // Trying to decrypt message1 should now fail
    await expect(bobRatchet.decryptMessage(encrypted1))
      .rejects
      .toThrow();
  });

  it('should support emergency key rotation', async () => {
    const sharedSecret = new Uint8Array(32);
    crypto.getRandomValues(sharedSecret);

    await aliceRatchet.initialize(sharedSecret);
    await bobRatchet.initialize(sharedSecret);

    // Exchange a message before key rotation
    const message1 = new TextEncoder().encode('Message 1');
    const encrypted1 = await aliceRatchet.encryptMessage(message1);
    const decrypted1 = await bobRatchet.decryptMessage(encrypted1);
    expect(decrypted1).toEqual(message1);
    
    // Store the state before rotation
    const preRotationSession = await bobRatchet.exportSession();
    
    // Perform emergency key rotation
    await bobRatchet.emergencyKeyRotation();
    
    // After rotation, a new key exchange is needed
    // Let's mock that with a new shared secret
    const newSharedSecret = new Uint8Array(32);
    crypto.getRandomValues(newSharedSecret);
    await aliceRatchet.initialize(newSharedSecret);
    await bobRatchet.initialize(newSharedSecret);
    
    // Now messages should work again
    const message2 = new TextEncoder().encode('Message 2');
    const encrypted2 = await aliceRatchet.encryptMessage(message2);
    const decrypted2 = await bobRatchet.decryptMessage(encrypted2);
    expect(decrypted2).toEqual(message2);
    
    // Old session state should be different from new one
    const postRotationSession = await bobRatchet.exportSession();
    expect(preRotationSession).not.toEqual(postRotationSession);
  });

  it('should provide enhanced memory safety', async () => {
    const sharedSecret = new Uint8Array(32);
    crypto.getRandomValues(sharedSecret);

    await aliceRatchet.initialize(sharedSecret);
    
    // Test explicit destruction
    await aliceRatchet.destroy();
    
    // After destruction, operations should fail
    const message = new TextEncoder().encode('Test message');
    await expect(aliceRatchet.encryptMessage(message))
      .rejects
      .toThrow();
  });
  
  it('should always encrypt headers', async () => {
    const sharedSecret = new Uint8Array(32);
    crypto.getRandomValues(sharedSecret);

    await aliceRatchet.initialize(sharedSecret);
    await bobRatchet.initialize(sharedSecret);
    
    // Force protocol version to older one without header encryption
    (aliceRatchet as any).protocolVersion = {
      major: 1,
      minor: 0,
      patch: 0,
      features: new Set(['standard'])
    };
    
    // Encrypt a message - should still use header encryption despite old protocol version
    const message = new TextEncoder().encode('Test with headers');
    const encrypted = await aliceRatchet.encryptMessage(message);
    
    // Look for encrypted header structure - first 64 bytes should be header
    const encryptedHeader = encrypted.slice(0, 64);
    
    // Header should not be plaintext ratchet key (should be encrypted)
    const standardHeader = new Uint8Array(64);
    standardHeader.set((aliceRatchet as any).sendingRatchetPublicKey, 0);
    
    // Compare to ensure the header is not plaintext
    let isDifferent = false;
    for (let i = 0; i < 32; i++) {
      if (encryptedHeader[i] !== standardHeader[i]) {
        isDifferent = true;
        break;
      }
    }
    
    expect(isDifferent).toBe(true);
  });
}); 