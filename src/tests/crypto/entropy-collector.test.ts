/**
 * @file entropy-collector.test.ts
 * @description Tests for the entropy collection system (refactored to match implementation)
 */

import { EntropyCollector } from '../../crypto/entropy-collector';

describe('Entropy Collector', () => {
  let entropyCollector: EntropyCollector;

  beforeEach(() => {
    entropyCollector = new EntropyCollector();
  });

  describe('Initialization', () => {
    test('should initialize entropy pool and stats', () => {
      const stats = entropyCollector.getStats();
      expect(stats.poolSize).toBeGreaterThan(0);
      expect(stats.entropyQuality).toBeGreaterThanOrEqual(0);
      expect(Array.isArray(stats.availableCollectionMethods)).toBe(true);
    });
  });

  describe('Entropy Collection', () => {
    test('should start and stop collection', () => {
      entropyCollector.startCollection();
      const stats = entropyCollector.getStats();
      expect(stats.isCollecting).toBe(true);
      entropyCollector.stopCollection();
      expect(entropyCollector.getStats().isCollecting).toBe(false);
    });
  });

  describe('Entropy Quality', () => {
    test('should report entropy quality as a percentage', () => {
      const quality = entropyCollector.getEntropyQuality();
      expect(typeof quality).toBe('number');
      expect(quality).toBeGreaterThanOrEqual(0);
      expect(quality).toBeLessThanOrEqual(100);
    });
  });

  describe('Randomness', () => {
    test('should provide random bytes', async () => {
      const bytes = await entropyCollector.getEntropy(32);
      expect(bytes.length).toBe(32);
      // Check that not all bytes are the same
      const unique = new Set(bytes);
      expect(unique.size).toBeGreaterThan(1);
    });
  });

  describe('Stats', () => {
    test('should provide stats with available and active methods', () => {
      entropyCollector.startCollection();
      const stats = entropyCollector.getStats();
      expect(Array.isArray(stats.activeCollectionMethods)).toBe(true);
      expect(Array.isArray(stats.availableCollectionMethods)).toBe(true);
    });
  });
}); 