/**
 * Security Tests for Core Components
 * 
 * Tests the security aspects of:
 * - Cryptographic operations
 * - Key management
 * - Metadata protection
 * - Self-destruct reliability
 * - Access control
 */

import { expect } from 'chai';
import { AES } from '../../dist/src/crypto/aes.js';
import { KeyRotationManager } from '../../dist/src/crypto/key-rotation.js';
import { MetadataProtection } from '../../dist/src/messaging/metadata-protection.js';
import { SelfDestructManager } from '../../dist/src/messaging/self-destruct.js';
import { FeatureLoader } from '../../dist/src/feature-loader.js';

describe('Security Validation', () => {
  let aes;
  let keyManager;
  let metadataProtection;
  let selfDestruct;
  let featureLoader;

  beforeEach(async () => {
    aes = new AES();
    keyManager = new KeyRotationManager();
    metadataProtection = new MetadataProtection();
    selfDestruct = new SelfDestructManager();
    featureLoader = new FeatureLoader();

    await featureLoader.initialize();
  });

  describe('Cryptographic Validation', () => {
    it('should use strong encryption algorithms', async () => {
      const key = await keyManager.generateKey();
      const message = 'Test message';

      // Encrypt message
      const encrypted = await aes.encrypt(
        Buffer.from(message),
        key.data
      );

      // Verify encryption strength
      expect(encrypted).to.have.length.above(32); // Minimum length for strong encryption
      expect(encrypted.toString()).to.not.include(message); // No plaintext leakage
    });

    it('should prevent key reuse', async () => {
      const key = await keyManager.generateKey();
      const message1 = 'Message 1';
      const message2 = 'Message 2';

      // Encrypt two messages with same key
      const encrypted1 = await aes.encrypt(
        Buffer.from(message1),
        key.data
      );
      const encrypted2 = await aes.encrypt(
        Buffer.from(message2),
        key.data
      );

      // Verify different IVs are used
      expect(encrypted1.slice(0, 12)).to.not.deep.equal(encrypted2.slice(0, 12));
    });

    it('should prevent timing attacks', async () => {
      const key = await keyManager.generateKey();
      const message = 'Test message';
      const startTime = Date.now();

      // Encrypt message
      await aes.encrypt(
        Buffer.from(message),
        key.data
      );

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Verify encryption time is consistent
      expect(duration).to.be.within(50, 200); // Reasonable time range
    });
  });

  describe('Key Management Security', () => {
    it('should enforce key rotation', async () => {
      const key = await keyManager.generateKey();
      
      // Simulate key usage
      for (let i = 0; i < 1000; i++) {
        await keyManager.useKey(key.id);
      }

      // Verify key rotation is triggered
      const shouldRotate = await keyManager.shouldRotateKey(key.id);
      expect(shouldRotate).to.be.true;
    });

    it('should prevent key leakage', async () => {
      const key = await keyManager.generateKey();
      
      // Attempt to access key data
      const keyData = await keyManager.getKeyData(key.id);
      expect(keyData).to.not.include(key.data); // Key data should be protected
    });

    it('should enforce key usage limits', async () => {
      const key = await keyManager.generateKey();
      
      // Exceed usage limit
      for (let i = 0; i < 10000; i++) {
        await keyManager.useKey(key.id);
      }

      // Verify key is invalidated
      await expect(keyManager.useKey(key.id))
        .to.be.rejectedWith('Key usage limit exceeded');
    });
  });

  describe('Metadata Protection Security', () => {
    it('should prevent size-based analysis', async () => {
      const message1 = 'Short message';
      const message2 = 'This is a much longer message that should be padded to match the size of other messages';

      // Protect messages
      const protected1 = await metadataProtection.protectMessage({
        content: message1,
        metadata: { timestamp: Date.now() }
      });
      const protected2 = await metadataProtection.protectMessage({
        content: message2,
        metadata: { timestamp: Date.now() }
      });

      // Verify sizes are normalized
      expect(protected1.length).to.equal(protected2.length);
    });

    it('should prevent timing analysis', async () => {
      const message = 'Test message';
      const startTime = Date.now();

      // Protect message
      await metadataProtection.protectMessage({
        content: message,
        metadata: { timestamp: Date.now() }
      });

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Verify protection time is consistent
      expect(duration).to.be.within(50, 200); // Reasonable time range
    });

    it('should strip sensitive metadata', async () => {
      const message = {
        content: 'Test message',
        metadata: {
          sender: 'user1',
          recipient: 'user2',
          timestamp: Date.now(),
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0'
        }
      };

      // Protect message
      const protectedMessage = await metadataProtection.protectMessage(message);

      // Verify sensitive metadata is removed
      expect(protectedMessage.metadata).to.not.have.property('ip');
      expect(protectedMessage.metadata).to.not.have.property('userAgent');
    });
  });

  describe('Self-Destruct Reliability', () => {
    it('should enforce message expiration', async () => {
      const message = {
        content: 'Test message',
        metadata: { timestamp: Date.now() }
      };

      // Create short-lived message
      const selfDestructMessage = await selfDestruct.createMessage(
        JSON.stringify(message),
        { ttl: 1000 } // 1 second
      );

      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 1100));

      // Verify message is deleted
      await expect(selfDestruct.readMessage(selfDestructMessage.id))
        .to.be.rejectedWith('Message has expired');
    });

    it('should enforce read-once policy', async () => {
      const message = {
        content: 'Test message',
        metadata: { timestamp: Date.now() }
      };

      // Create read-once message
      const selfDestructMessage = await selfDestruct.createMessage(
        JSON.stringify(message),
        { readOnce: true }
      );

      // Read message
      await selfDestruct.readMessage(selfDestructMessage.id);

      // Verify message is deleted
      await expect(selfDestruct.readMessage(selfDestructMessage.id))
        .to.be.rejectedWith('Message has already been read');
    });

    it('should enforce dead man\'s switch', async () => {
      const message = {
        content: 'Test message',
        metadata: { timestamp: Date.now() }
      };

      // Create message with dead man's switch
      const selfDestructMessage = await selfDestruct.createMessage(
        JSON.stringify(message),
        {
          deadMansSwitch: true,
          deadMansSwitchDuration: 1000 // 1 second
        }
      );

      // Wait for dead man's switch
      await new Promise(resolve => setTimeout(resolve, 1100));

      // Verify message is deleted
      await expect(selfDestruct.readMessage(selfDestructMessage.id))
        .to.be.rejectedWith('Message has expired');
    });
  });

  describe('Access Control', () => {
    it('should enforce feature access control', async () => {
      // Attempt to load restricted feature
      await expect(featureLoader.loadFeature('restricted-feature'))
        .to.be.rejectedWith('Access denied');

      // Verify feature is not loaded
      const featureState = await featureLoader.getFeatureState('restricted-feature');
      expect(featureState).to.have.property('loaded', false);
    });

    it('should enforce key access control', async () => {
      const key = await keyManager.generateKey();
      
      // Attempt to access key without permission
      await expect(keyManager.getKeyData(key.id, 'unauthorized-user'))
        .to.be.rejectedWith('Access denied');
    });

    it('should enforce message access control', async () => {
      const message = {
        content: 'Test message',
        metadata: { timestamp: Date.now() }
      };

      // Create message with access control
      const selfDestructMessage = await selfDestruct.createMessage(
        JSON.stringify(message),
        {
          allowedUsers: ['user1']
        }
      );

      // Attempt to read message with unauthorized user
      await expect(selfDestruct.readMessage(selfDestructMessage.id, 'user2'))
        .to.be.rejectedWith('Access denied');
    });
  });
}); 