/**
 * End-to-End Encryption Test Suite
 * 
 * This test suite verifies the complete E2EE implementation including:
 * - Key generation and management
 * - Public key exchange
 * - Message encryption/decryption
 * - Message signing/verification
 * - Perfect forward secrecy
 * - Security properties
 */

// Mock required modules
jest.mock('../js/feature-loader.js', () => ({
  getLoadedFeatures: () => [],
  registerFeature: () => {}
}));

jest.mock('../js/self-destruct.js', () => ({
  initializeSelfDestruct: () => {},
  handleSelfDestructMessage: async (message) => message
}));

jest.mock('../js/secrets.js', () => ({
  generateSecret: () => 'mock-secret',
  encryptSecret: () => 'encrypted-mock-secret',
  decryptSecret: () => 'decrypted-mock-secret'
}));

jest.mock('../js/device-manager.js', () => ({
  deviceManager: {
    getDeviceId: () => 'mock-device-id',
    registerDevice: () => true,
    isDeviceRegistered: () => true
  }
}));

// Mock browser environment
global.chrome = {
  runtime: {
    sendMessage: async (message) => {
      // Mock response for key exchange
      if (message.type === 'REQUEST_PUBLIC_KEY') {
        return {
          success: true,
          publicKey: 'mock-public-key'
        };
      }
      return { success: true };
    }
  },
  storage: {
    local: {
      get: async () => ({ securityTier: 'maximum' }),
      set: async () => {}
    }
  }
};

// Mock secure storage
const secureKeyStorage = {
  getKey: async (key) => {
    return {
      publicKey: 'mock-public-key',
      privateKey: 'mock-private-key'
    };
  },
  setKey: async (key, value) => {
    return true;
  },
  deleteKey: async (key) => {
    return true;
  }
};

// Import modules
const { ChatManager } = require('../js/chat-manager.js');
const { generateKeyPair } = require('../js/crypto/chat-crypto.js');
const { MessageSigning } = require('../background-core.js');
const { P2PKeyExchange } = require('../js/key-exchange/p2p-key-exchange.js');

describe('End-to-End Encryption Tests', () => {
  let aliceKeyPair;
  let bobKeyPair;
  let aliceChatManager;
  let bobChatManager;
  let aliceMessageSigning;
  let bobMessageSigning;
  let keyExchange;

  beforeEach(async () => {
    // Generate key pairs for Alice and Bob
    aliceKeyPair = await generateKeyPair({ username: 'alice' });
    bobKeyPair = await generateKeyPair({ username: 'bob' });

    // Initialize chat managers
    aliceChatManager = new ChatManager({
      securityTier: 'maximum',
      keyPair: aliceKeyPair,
      onMessage: () => {},
      onStatusChange: () => {},
      onError: () => {}
    });

    bobChatManager = new ChatManager({
      securityTier: 'maximum',
      keyPair: bobKeyPair,
      onMessage: () => {},
      onStatusChange: () => {},
      onError: () => {}
    });

    // Initialize message signing
    aliceMessageSigning = new MessageSigning(secureKeyStorage);
    bobMessageSigning = new MessageSigning(secureKeyStorage);

    // Initialize key exchange
    keyExchange = new P2PKeyExchange();

    // Initialize chat managers
    await aliceChatManager.initialize();
    await bobChatManager.initialize();
  });

  describe('Key Generation and Management', () => {
    test('should generate valid key pairs', () => {
      expect(aliceKeyPair).toHaveProperty('publicKey');
      expect(aliceKeyPair).toHaveProperty('privateKey');
      expect(bobKeyPair).toHaveProperty('publicKey');
      expect(bobKeyPair).toHaveProperty('privateKey');
    });

    test('should store keys securely', async () => {
      const storedAliceKey = await secureKeyStorage.getKey('chatKeyPair');
      expect(storedAliceKey).not.toBeNull();
      expect(storedAliceKey.publicKey).toBe('mock-public-key');
    });
  });

  describe('Public Key Exchange', () => {
    test('should exchange public keys securely', async () => {
      const exchangeResult = await keyExchange.initiateKeyExchange(
        'bob',
        Buffer.from(bobKeyPair.publicKey)
      );
      expect(exchangeResult).not.toBeNull();
    });

    test('should verify exchanged keys', async () => {
      const verificationResult = await keyExchange.verifyPublicKey(
        bobKeyPair.publicKey,
        'bob'
      );
      expect(verificationResult).toBe(true);
    });
  });

  describe('Message Encryption and Decryption', () => {
    test('should encrypt messages with recipient\'s public key', async () => {
      const message = {
        content: 'Hello Bob!',
        timestamp: Date.now()
      };

      const encryptedMessage = await aliceChatManager.encryptMessage({
        ...message,
        recipientPublicKey: bobKeyPair.publicKey
      });

      expect(encryptedMessage).not.toEqual(message.content);
      expect(encryptedMessage).toHaveProperty('encrypted');
    });

    test('should decrypt messages with recipient\'s private key', async () => {
      const message = {
        content: 'Hello Bob!',
        timestamp: Date.now()
      };

      const encryptedMessage = await aliceChatManager.encryptMessage({
        ...message,
        recipientPublicKey: bobKeyPair.publicKey
      });

      const decryptedMessage = await bobChatManager.decryptMessage(encryptedMessage);
      expect(decryptedMessage.content).toBe(message.content);
    });
  });

  describe('Message Signing and Verification', () => {
    test('should sign messages with sender\'s private key', async () => {
      const message = {
        content: 'Hello Bob!',
        timestamp: Date.now()
      };

      const signatureResult = await aliceMessageSigning.signMessage(message, 'alice');
      expect(signatureResult.success).toBe(true);
      expect(signatureResult.signature).toBeDefined();
      expect(signatureResult.messageHash).toBeDefined();
    });

    test('should verify message signatures', async () => {
      const message = {
        content: 'Hello Bob!',
        timestamp: Date.now()
      };

      const signatureResult = await aliceMessageSigning.signMessage(message, 'alice');
      const verificationResult = await bobMessageSigning.verifyMessage(
        message,
        signatureResult.signature,
        'alice'
      );

      expect(verificationResult.success).toBe(true);
      expect(verificationResult.isValid).toBe(true);
    });

    test('should detect tampered messages', async () => {
      const message = {
        content: 'Hello Bob!',
        timestamp: Date.now()
      };

      const signatureResult = await aliceMessageSigning.signMessage(message, 'alice');
      
      // Tamper with the message
      const tamperedMessage = {
        ...message,
        content: 'Hello Eve!'
      };

      const verificationResult = await bobMessageSigning.verifyMessage(
        tamperedMessage,
        signatureResult.signature,
        'alice'
      );

      expect(verificationResult.isValid).toBe(false);
    });
  });

  describe('Perfect Forward Secrecy', () => {
    test('should generate ephemeral keys for each session', async () => {
      const chatId = await aliceChatManager.createChat('bob');
      const ephemeralKeys = aliceChatManager.ephemeralKeys.get(chatId);
      expect(ephemeralKeys).toBeDefined();
    });

    test('should rotate keys periodically', async () => {
      const chatId = await aliceChatManager.createChat('bob');
      const initialKeys = aliceChatManager.ephemeralKeys.get(chatId);
      
      // Force key rotation
      await aliceChatManager.rotateKeys();
      
      const rotatedKeys = aliceChatManager.ephemeralKeys.get(chatId);
      expect(rotatedKeys).not.toBe(initialKeys);
    });

    test('should maintain message security after key rotation', async () => {
      const chatId = await aliceChatManager.createChat('bob');
      
      // Send message before rotation
      const message1 = {
        content: 'First message',
        timestamp: Date.now()
      };
      await aliceChatManager.sendMessage({ ...message1, chatId });
      
      // Rotate keys
      await aliceChatManager.rotateKeys();
      
      // Send message after rotation
      const message2 = {
        content: 'Second message',
        timestamp: Date.now()
      };
      await aliceChatManager.sendMessage({ ...message2, chatId });
      
      // Both messages should be secure
      const messages = bobChatManager.messageQueues.get(chatId);
      expect(messages[0].encrypted).toBe(true);
      expect(messages[1].encrypted).toBe(true);
    });
  });

  describe('Security Properties', () => {
    test('should maintain confidentiality', async () => {
      const message = {
        content: 'Secret message',
        timestamp: Date.now()
      };

      const encryptedMessage = await aliceChatManager.encryptMessage({
        ...message,
        recipientPublicKey: bobKeyPair.publicKey
      });

      // Message should not be readable without decryption
      expect(encryptedMessage.content).not.toBe(message.content);
      expect(encryptedMessage.encrypted).toBe(true);
    });

    test('should maintain integrity', async () => {
      const message = {
        content: 'Original message',
        timestamp: Date.now()
      };

      const signatureResult = await aliceMessageSigning.signMessage(message, 'alice');
      
      // Try to modify the message
      const modifiedMessage = {
        ...message,
        content: 'Modified message'
      };

      const verificationResult = await bobMessageSigning.verifyMessage(
        modifiedMessage,
        signatureResult.signature,
        'alice'
      );

      expect(verificationResult.isValid).toBe(false);
    });

    test('should maintain authenticity', async () => {
      const message = {
        content: 'Authentic message',
        timestamp: Date.now()
      };

      const signatureResult = await aliceMessageSigning.signMessage(message, 'alice');
      
      // Try to verify with wrong sender
      const verificationResult = await bobMessageSigning.verifyMessage(
        message,
        signatureResult.signature,
        'eve'
      );

      expect(verificationResult.isValid).toBe(false);
    });
  });
}); 