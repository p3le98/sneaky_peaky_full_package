/**
 * Integration Tests for Messaging Flow
 * 
 * Tests the interaction between different components:
 * - Core encryption
 * - Key management
 * - Metadata protection
 * - Self-destruct
 * - Feature loading
 */

import { expect } from 'chai';
import { AES } from '../../dist/src/crypto/aes.js';
import { KeyRotationManager } from '../../dist/src/crypto/key-rotation.js';
import { MetadataProtection } from '../../dist/src/messaging/metadata-protection.js';
import { SelfDestructManager } from '../../dist/src/messaging/self-destruct.js';
import { FeatureLoader } from '../../dist/src/feature-loader.js';

describe('Messaging Flow Integration', () => {
  let aes;
  let keyManager;
  let metadataProtection;
  let selfDestruct;
  let featureLoader;

  beforeEach(async () => {
    // Initialize all components
    aes = new AES();
    keyManager = new KeyRotationManager();
    metadataProtection = new MetadataProtection();
    selfDestruct = new SelfDestructManager();
    featureLoader = new FeatureLoader();

    // Initialize feature loader
    await featureLoader.initialize();
  });

  describe('End-to-End Message Flow', () => {
    it('should handle complete message lifecycle with all protections', async () => {
      // 1. Generate and rotate key
      const key = await keyManager.generateKey();
      await keyManager.rotateKey(key.id);

      // 2. Create message with metadata protection
      const message = {
        content: 'Test message',
        metadata: {
          sender: 'user1',
          recipient: 'user2',
          timestamp: Date.now()
        }
      };

      // 3. Apply metadata protection
      const protectedMessage = await metadataProtection.protectMessage(message);

      // 4. Encrypt message
      const encryptedMessage = await aes.encrypt(
        Buffer.from(JSON.stringify(protectedMessage)),
        key.data
      );

      // 5. Create self-destructing message
      const selfDestructMessage = await selfDestruct.createMessage(
        encryptedMessage.toString('base64'),
        {
          ttl: 3600000, // 1 hour
          readOnce: true,
          deadMansSwitch: true
        }
      );

      // 6. Read and verify message
      const readResult = await selfDestruct.readMessage(selfDestructMessage.id);
      expect(readResult).to.have.property('content', message.content);

      // 7. Verify message is deleted after reading
      await expect(selfDestruct.readMessage(selfDestructMessage.id))
        .to.be.rejectedWith('Message has already been read');
    });

    it('should handle message flow with feature loading', async () => {
      // 1. Load required features
      await featureLoader.loadFeature('core-encryption');
      await featureLoader.loadFeature('key-management');
      await featureLoader.loadFeature('metadata-protection');
      await featureLoader.loadFeature('self-destruct');

      // 2. Create and process message
      const message = {
        content: 'Test message',
        metadata: {
          sender: 'user1',
          recipient: 'user2',
          timestamp: Date.now()
        }
      };

      // 3. Verify all features are working together
      const result = await processMessageWithFeatures(message);
      expect(result).to.have.property('success', true);
      expect(result).to.have.property('messageId');
    });
  });

  describe('Component Interaction', () => {
    it('should handle key rotation during message processing', async () => {
      // 1. Create initial key
      const key = await keyManager.generateKey();

      // 2. Start message processing
      const message = {
        content: 'Test message',
        metadata: {
          sender: 'user1',
          recipient: 'user2',
          timestamp: Date.now()
        }
      };

      // 3. Trigger key rotation during processing
      const processPromise = processMessageWithKey(message, key);
      await keyManager.rotateKey(key.id);

      // 4. Verify message is processed correctly
      const result = await processPromise;
      expect(result).to.have.property('success', true);
    });

    it('should handle metadata protection with self-destruct', async () => {
      // 1. Create message with metadata
      const message = {
        content: 'Test message',
        metadata: {
          sender: 'user1',
          recipient: 'user2',
          timestamp: Date.now()
        }
      };

      // 2. Apply metadata protection
      const protectedMessage = await metadataProtection.protectMessage(message);

      // 3. Create self-destructing message
      const selfDestructMessage = await selfDestruct.createMessage(
        JSON.stringify(protectedMessage),
        {
          ttl: 1000, // 1 second
          readOnce: true
        }
      );

      // 4. Verify metadata is protected
      const readResult = await selfDestruct.readMessage(selfDestructMessage.id);
      expect(readResult.metadata).to.not.deep.equal(message.metadata);

      // 5. Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 1100));

      // 6. Verify message is deleted
      await expect(selfDestruct.readMessage(selfDestructMessage.id))
        .to.be.rejectedWith('Message has expired');
    });
  });

  describe('Error Propagation', () => {
    it('should handle encryption errors gracefully', async () => {
      // 1. Create invalid key
      const invalidKey = Buffer.from('invalid-key');

      // 2. Attempt to encrypt message
      const message = {
        content: 'Test message',
        metadata: {
          sender: 'user1',
          recipient: 'user2',
          timestamp: Date.now()
        }
      };

      // 3. Verify error is handled
      await expect(processMessageWithKey(message, invalidKey))
        .to.be.rejectedWith('Encryption failed');
    });

    it('should handle feature loading errors', async () => {
      // 1. Attempt to load non-existent feature
      await expect(featureLoader.loadFeature('non-existent-feature'))
        .to.be.rejectedWith('Feature not found');

      // 2. Verify system remains stable
      const message = {
        content: 'Test message',
        metadata: {
          sender: 'user1',
          recipient: 'user2',
          timestamp: Date.now()
        }
      };

      // 3. Verify core features still work
      const result = await processMessageWithFeatures(message);
      expect(result).to.have.property('success', true);
    });
  });

  describe('State Management', () => {
    it('should maintain consistent state across components', async () => {
      // 1. Create initial state
      const key = await keyManager.generateKey();
      await featureLoader.loadFeature('core-encryption');

      // 2. Process message
      const message = {
        content: 'Test message',
        metadata: {
          sender: 'user1',
          recipient: 'user2',
          timestamp: Date.now()
        }
      };

      // 3. Verify state consistency
      const result = await processMessageWithKey(message, key);
      expect(result).to.have.property('success', true);

      // 4. Verify key state
      const currentKey = await keyManager.getCurrentKey();
      expect(currentKey).to.deep.equal(key);

      // 5. Verify feature state
      const featureState = await featureLoader.getFeatureState('core-encryption');
      expect(featureState).to.have.property('loaded', true);
    });
  });
});

// Helper functions
async function processMessageWithKey(message, key) {
  const protectedMessage = await metadataProtection.protectMessage(message);
  const encryptedMessage = await aes.encrypt(
    Buffer.from(JSON.stringify(protectedMessage)),
    key
  );
  const selfDestructMessage = await selfDestruct.createMessage(
    encryptedMessage.toString('base64'),
    {
      ttl: 3600000,
      readOnce: true
    }
  );
  return {
    success: true,
    messageId: selfDestructMessage.id
  };
}

async function processMessageWithFeatures(message) {
  const protectedMessage = await metadataProtection.protectMessage(message);
  const key = await keyManager.getCurrentKey();
  const encryptedMessage = await aes.encrypt(
    Buffer.from(JSON.stringify(protectedMessage)),
    key
  );
  const selfDestructMessage = await selfDestruct.createMessage(
    encryptedMessage.toString('base64'),
    {
      ttl: 3600000,
      readOnce: true
    }
  );
  return {
    success: true,
    messageId: selfDestructMessage.id
  };
} 