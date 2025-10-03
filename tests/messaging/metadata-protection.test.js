/**
 * Metadata Protection Tests
 * 
 * Tests for the metadata protection system including:
 * - Variable-length padding
 * - Timing protection
 * - Traffic pattern normalization
 * - Anti-fingerprinting measures
 * - Metadata stripping
 * - Message size obfuscation
 */

import { MetadataProtection } from '../../src/messaging/metadata-protection';
import { SecureStorage } from '../../src/crypto/secure-storage';
import { SecurityLevel } from '../../src/core/security-levels';
import { expect } from 'chai';

describe('Metadata Protection', () => {
  let metadataProtection;
  let secureStorage;
  const testMessage = new TextEncoder().encode('Test message content');

  beforeEach(async () => {
    secureStorage = new SecureStorage();
    metadataProtection = new MetadataProtection(secureStorage);
  });

  describe('Core Protection Features', () => {
    it('should apply variable-length padding', async () => {
      const protectedMessage = await metadataProtection.protectMessage(testMessage);
      expect(protectedMessage.length).to.be.greaterThan(testMessage.length);
      expect(protectedMessage.length).to.be.at.least(256); // minPaddingSize
      expect(protectedMessage.length).to.be.at.most(1024 + testMessage.length); // maxPaddingSize
    });

    it('should encrypt timestamps', async () => {
      const protectedMessage = await metadataProtection.protectMessage(testMessage);
      const metadata = await metadataProtection.extractMetadata(protectedMessage);
      expect(metadata.timestamp).to.be.undefined; // Should be encrypted
    });

    it('should encrypt participant information', async () => {
      const messageWithParticipants = new TextEncoder().encode(
        JSON.stringify({
          content: 'Test message',
          sender: 'Alice',
          recipient: 'Bob'
        })
      );
      const protectedMessage = await metadataProtection.protectMessage(messageWithParticipants);
      const metadata = await metadataProtection.extractMetadata(protectedMessage);
      expect(metadata.sender).to.be.undefined;
      expect(metadata.recipient).to.be.undefined;
    });

    it('should strip metadata', async () => {
      const messageWithMetadata = new TextEncoder().encode(
        JSON.stringify({
          content: 'Test message',
          metadata: {
            timestamp: Date.now(),
            sender: 'Alice',
            recipient: 'Bob'
          }
        })
      );
      const protectedMessage = await metadataProtection.protectMessage(messageWithMetadata);
      const metadata = await metadataProtection.extractMetadata(protectedMessage);
      expect(metadata).to.be.empty;
    });
  });

  describe('Advanced Protection Features', () => {
    it('should apply timing protection', async () => {
      const startTime = performance.now();
      await metadataProtection.protectMessage(testMessage);
      const endTime = performance.now();
      
      // Should take at least the minimum jitter time
      expect(endTime - startTime).to.be.at.least(100); // timingJitter
    });

    it('should normalize traffic patterns', async () => {
      const protectedMessage = await metadataProtection.protectMessage(testMessage);
      const metadata = await metadataProtection.extractMetadata(protectedMessage);
      
      expect(metadata.patternData).to.have.property('pattern');
      expect(metadata.patternData).to.have.property('variance');
      expect(metadata.patternData).to.have.property('jitter');
    });

    it('should apply anti-fingerprinting measures', async () => {
      const protectedMessage = await metadataProtection.protectMessage(testMessage);
      const metadata = await metadataProtection.extractMetadata(protectedMessage);
      
      expect(metadata.noiseData).to.be.an('array');
      expect(metadata.noiseData.length).to.be.greaterThan(0);
    });

    it('should generate synthetic traffic when enabled', async () => {
      const options = {
        syntheticTraffic: true,
        securityLevel: SecurityLevel.ESSENTIAL
      };
      const protectedMessage = await metadataProtection.protectMessage(testMessage, options);
      const metadata = await metadataProtection.extractMetadata(protectedMessage);
      
      expect(metadata.syntheticTraffic).to.be.true;
      expect(metadata.trafficPattern).to.exist;
    });
  });

  describe('Security Level Specific Features', () => {
    it('should apply enhanced padding for maximum security', async () => {
      const options = {
        securityLevel: SecurityLevel.MAXIMUM,
        minPaddingSize: 1024,
        maxPaddingSize: 4096
      };
      const protectedMessage = await metadataProtection.protectMessage(testMessage, options);
      expect(protectedMessage.length).to.be.at.least(1024);
      expect(protectedMessage.length).to.be.at.most(4096 + testMessage.length);
    });

    it('should apply standard padding for essential security', async () => {
      const options = {
        securityLevel: SecurityLevel.ESSENTIAL,
        minPaddingSize: 256,
        maxPaddingSize: 1024
      };
      const protectedMessage = await metadataProtection.protectMessage(testMessage, options);
      expect(protectedMessage.length).to.be.at.least(256);
      expect(protectedMessage.length).to.be.at.most(1024 + testMessage.length);
    });
  });

  describe('Error Handling', () => {
    it('should handle empty messages', async () => {
      const emptyMessage = new Uint8Array(0);
      const protectedMessage = await metadataProtection.protectMessage(emptyMessage);
      expect(protectedMessage).to.be.instanceof(Uint8Array);
      expect(protectedMessage.length).to.be.greaterThan(0);
    });

    it('should handle very large messages', async () => {
      const largeMessage = new Uint8Array(1024 * 1024); // 1MB
      const protectedMessage = await metadataProtection.protectMessage(largeMessage);
      expect(protectedMessage).to.be.instanceof(Uint8Array);
      expect(protectedMessage.length).to.be.greaterThan(largeMessage.length);
    });

    it('should handle invalid metadata', async () => {
      const invalidMessage = new Uint8Array([1, 2, 3, 4, 5]);
      const protectedMessage = await metadataProtection.protectMessage(invalidMessage);
      expect(protectedMessage).to.be.instanceof(Uint8Array);
      expect(protectedMessage.length).to.be.greaterThan(invalidMessage.length);
    });
  });

  describe('Performance', () => {
    it('should complete protection within reasonable time', async () => {
      const startTime = performance.now();
      await metadataProtection.protectMessage(testMessage);
      const endTime = performance.now();
      
      expect(endTime - startTime).to.be.below(1000); // Should complete within 1 second
    });

    it('should handle multiple messages efficiently', async () => {
      const startTime = performance.now();
      const messages = Array(10).fill(testMessage);
      const protectedMessages = await Promise.all(
        messages.map(msg => metadataProtection.protectMessage(msg))
      );
      const endTime = performance.now();
      
      expect(protectedMessages).to.have.lengthOf(10);
      expect(endTime - startTime).to.be.below(5000); // Should complete within 5 seconds
    });
  });

  describe('Integration', () => {
    it('should maintain message integrity', async () => {
      const protectedMessage = await metadataProtection.protectMessage(testMessage);
      const extractedMessage = await metadataProtection.extractMessage(protectedMessage);
      expect(extractedMessage).to.deep.equal(testMessage);
    });

    it('should handle multiple protection layers', async () => {
      const options = {
        encryptTimestamps: true,
        encryptParticipants: true,
        stripMetadata: true,
        padToUniformSize: true,
        addNoiseData: true,
        normalizeTraffic: true,
        timingProtection: true,
        patternProtection: true,
        syntheticTraffic: true
      };
      
      const protectedMessage = await metadataProtection.protectMessage(testMessage, options);
      const extractedMessage = await metadataProtection.extractMessage(protectedMessage);
      expect(extractedMessage).to.deep.equal(testMessage);
    });
  });
}); 