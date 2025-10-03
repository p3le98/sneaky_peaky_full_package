/**
 * Performance Tests for Core Components
 * 
 * Tests the performance of:
 * - Encryption/decryption speed
 * - Key rotation overhead
 * - Message processing latency
 * - Feature loading time
 * - Resource usage
 */

import { expect } from 'chai';
import { AES } from '../../dist/src/crypto/aes.js';
import { KeyRotationManager } from '../../dist/src/crypto/key-rotation.js';
import { MetadataProtection } from '../../dist/src/messaging/metadata-protection.js';
import { SelfDestructManager } from '../../dist/src/messaging/self-destruct.js';
import { FeatureLoader } from '../../dist/src/feature-loader.js';

describe('Performance Metrics', () => {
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

  describe('Encryption Performance', () => {
    it('should encrypt messages within acceptable time', async () => {
      const key = await keyManager.generateKey();
      const message = 'Test message';
      const iterations = 100;
      const times = [];

      // Measure encryption time
      for (let i = 0; i < iterations; i++) {
        const startTime = process.hrtime();
        await aes.encrypt(Buffer.from(message), key.data);
        const [seconds, nanoseconds] = process.hrtime(startTime);
        times.push(seconds * 1000 + nanoseconds / 1000000);
      }

      // Calculate statistics
      const avgTime = times.reduce((a, b) => a + b) / times.length;
      const maxTime = Math.max(...times);
      const minTime = Math.min(...times);

      // Verify performance metrics
      expect(avgTime).to.be.below(50); // Average time below 50ms
      expect(maxTime).to.be.below(100); // Maximum time below 100ms
      expect(minTime).to.be.above(0); // Minimum time above 0ms
    });

    it('should handle large messages efficiently', async () => {
      const key = await keyManager.generateKey();
      const largeMessage = 'x'.repeat(1024 * 1024); // 1MB message
      const startTime = process.hrtime();

      // Encrypt large message
      await aes.encrypt(Buffer.from(largeMessage), key.data);

      const [seconds, nanoseconds] = process.hrtime(startTime);
      const duration = seconds * 1000 + nanoseconds / 1000000;

      // Verify performance
      expect(duration).to.be.below(1000); // Should complete within 1 second
    });
  });

  describe('Key Rotation Performance', () => {
    it('should rotate keys efficiently', async () => {
      const key = await keyManager.generateKey();
      const iterations = 10;
      const times = [];

      // Measure key rotation time
      for (let i = 0; i < iterations; i++) {
        const startTime = process.hrtime();
        await keyManager.rotateKey(key.id);
        const [seconds, nanoseconds] = process.hrtime(startTime);
        times.push(seconds * 1000 + nanoseconds / 1000000);
      }

      // Calculate statistics
      const avgTime = times.reduce((a, b) => a + b) / times.length;
      const maxTime = Math.max(...times);
      const minTime = Math.min(...times);

      // Verify performance metrics
      expect(avgTime).to.be.below(100); // Average time below 100ms
      expect(maxTime).to.be.below(200); // Maximum time below 200ms
      expect(minTime).to.be.above(0); // Minimum time above 0ms
    });

    it('should handle concurrent key operations', async () => {
      const keys = await Promise.all(
        Array(10).fill().map(() => keyManager.generateKey())
      );

      const startTime = process.hrtime();

      // Perform concurrent key operations
      await Promise.all(
        keys.map(key => keyManager.rotateKey(key.id))
      );

      const [seconds, nanoseconds] = process.hrtime(startTime);
      const duration = seconds * 1000 + nanoseconds / 1000000;

      // Verify performance
      expect(duration).to.be.below(1000); // Should complete within 1 second
    });
  });

  describe('Message Processing Performance', () => {
    it('should process messages within acceptable time', async () => {
      const message = {
        content: 'Test message',
        metadata: { timestamp: Date.now() }
      };
      const iterations = 100;
      const times = [];

      // Measure processing time
      for (let i = 0; i < iterations; i++) {
        const startTime = process.hrtime();
        await processMessage(message);
        const [seconds, nanoseconds] = process.hrtime(startTime);
        times.push(seconds * 1000 + nanoseconds / 1000000);
      }

      // Calculate statistics
      const avgTime = times.reduce((a, b) => a + b) / times.length;
      const maxTime = Math.max(...times);
      const minTime = Math.min(...times);

      // Verify performance metrics
      expect(avgTime).to.be.below(200); // Average time below 200ms
      expect(maxTime).to.be.below(500); // Maximum time below 500ms
      expect(minTime).to.be.above(0); // Minimum time above 0ms
    });

    it('should handle high message throughput', async () => {
      const messages = Array(100).fill().map((_, i) => ({
        content: `Message ${i}`,
        metadata: { timestamp: Date.now() }
      }));

      const startTime = process.hrtime();

      // Process messages concurrently
      await Promise.all(messages.map(processMessage));

      const [seconds, nanoseconds] = process.hrtime(startTime);
      const duration = seconds * 1000 + nanoseconds / 1000000;

      // Verify performance
      expect(duration).to.be.below(5000); // Should complete within 5 seconds
    });
  });

  describe('Feature Loading Performance', () => {
    it('should load features efficiently', async () => {
      const features = [
        'core-encryption',
        'key-management',
        'metadata-protection',
        'self-destruct'
      ];
      const times = [];

      // Measure feature loading time
      for (const feature of features) {
        const startTime = process.hrtime();
        await featureLoader.loadFeature(feature);
        const [seconds, nanoseconds] = process.hrtime(startTime);
        times.push(seconds * 1000 + nanoseconds / 1000000);
      }

      // Calculate statistics
      const avgTime = times.reduce((a, b) => a + b) / times.length;
      const maxTime = Math.max(...times);
      const minTime = Math.min(...times);

      // Verify performance metrics
      expect(avgTime).to.be.below(100); // Average time below 100ms
      expect(maxTime).to.be.below(200); // Maximum time below 200ms
      expect(minTime).to.be.above(0); // Minimum time above 0ms
    });

    it('should handle feature dependencies efficiently', async () => {
      const startTime = process.hrtime();

      // Load feature with dependencies
      await featureLoader.loadFeature('self-destruct');

      const [seconds, nanoseconds] = process.hrtime(startTime);
      const duration = seconds * 1000 + nanoseconds / 1000000;

      // Verify performance
      expect(duration).to.be.below(500); // Should complete within 500ms
    });
  });

  describe('Resource Usage', () => {
    it('should maintain stable memory usage', async () => {
      const initialMemory = process.memoryUsage().heapUsed;
      const iterations = 1000;
      const message = {
        content: 'Test message',
        metadata: { timestamp: Date.now() }
      };

      // Process messages
      for (let i = 0; i < iterations; i++) {
        await processMessage(message);
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;

      // Verify memory usage
      expect(memoryIncrease).to.be.below(50 * 1024 * 1024); // Less than 50MB increase
    });

    it('should handle resource cleanup', async () => {
      const initialMemory = process.memoryUsage().heapUsed;
      const message = {
        content: 'Test message',
        metadata: { timestamp: Date.now() }
      };

      // Create and process messages
      const messages = await Promise.all(
        Array(100).fill().map(() => processMessage(message))
      );

      // Wait for cleanup
      await new Promise(resolve => setTimeout(resolve, 1000));

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;

      // Verify memory cleanup
      expect(memoryIncrease).to.be.below(10 * 1024 * 1024); // Less than 10MB increase
    });
  });
});

// Helper function to process a message
async function processMessage(message) {
  const key = await keyManager.generateKey();
  const protectedMessage = await metadataProtection.protectMessage(message);
  const encryptedMessage = await aes.encrypt(
    Buffer.from(JSON.stringify(protectedMessage)),
    key.data
  );
  return selfDestruct.createMessage(
    encryptedMessage.toString('base64'),
    {
      ttl: 3600000,
      readOnce: true
    }
  );
} 