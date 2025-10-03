import { describe, it, expect, beforeEach } from 'vitest';
import { MetadataProtector } from '../../src/metadata/MetadataProtector';
import { PatternAnalyzer } from '../../src/metadata/PatternAnalyzer';
import { CorrelationPreventer } from '../../src/metadata/CorrelationPreventer';

describe('Metadata Protection Tests', () => {
  let metadataProtector: MetadataProtector;
  let patternAnalyzer: PatternAnalyzer;
  let correlationPreventer: CorrelationPreventer;
  
  const testMessage = {
    content: 'Test message content',
    timestamp: Date.now(),
    size: 1024,
    routing: {
      hops: 3,
      regions: ['eu', 'na', 'asia']
    }
  };

  beforeEach(async () => {
    metadataProtector = new MetadataProtector();
    patternAnalyzer = new PatternAnalyzer();
    correlationPreventer = new CorrelationPreventer();
    await metadataProtector.initialize();
    await patternAnalyzer.initialize();
    await correlationPreventer.initialize();
  });

  describe('Message Timing Protection', () => {
    it('should obfuscate message timestamps', async () => {
      const protected = await metadataProtector.protectTiming(testMessage);
      
      expect(protected.timestamp).not.toBe(testMessage.timestamp);
      expect(Math.abs(protected.timestamp - testMessage.timestamp)).toBeLessThan(3600000); // Within 1 hour
    });

    it('should maintain message ordering', async () => {
      const messages = [
        { ...testMessage, timestamp: Date.now() - 1000 },
        { ...testMessage, timestamp: Date.now() },
        { ...testMessage, timestamp: Date.now() + 1000 }
      ];
      
      const protected = await Promise.all(
        messages.map(msg => metadataProtector.protectTiming(msg))
      );
      
      expect(protected[0].timestamp).toBeLessThan(protected[1].timestamp);
      expect(protected[1].timestamp).toBeLessThan(protected[2].timestamp);
    });
  });

  describe('Message Size Protection', () => {
    it('should obfuscate message sizes', async () => {
      const protected = await metadataProtector.protectSize(testMessage);
      
      expect(protected.size).not.toBe(testMessage.size);
      expect(protected.size % 16).toBe(0); // Should be padded to block size
    });

    it('should maintain size categories', async () => {
      const sizes = [100, 1000, 10000];
      const protected = await Promise.all(
        sizes.map(size => metadataProtector.protectSize({ ...testMessage, size }))
      );
      
      // Sizes should be in same relative order
      expect(protected[0].size).toBeLessThan(protected[1].size);
      expect(protected[1].size).toBeLessThan(protected[2].size);
    });
  });

  describe('Routing Pattern Protection', () => {
    it('should obfuscate routing patterns', async () => {
      const protected = await metadataProtector.protectRouting(testMessage);
      
      expect(protected.routing.hops).not.toEqual(testMessage.routing.hops);
      expect(protected.routing.regions).not.toEqual(testMessage.routing.regions);
    });

    it('should maintain routing efficiency', async () => {
      const protected = await metadataProtector.protectRouting(testMessage);
      
      expect(protected.routing.hops).toHaveLength(testMessage.routing.hops.length);
      expect(protected.routing.regions).toHaveLength(testMessage.routing.regions.length);
    });
  });

  describe('Pattern Analysis Prevention', () => {
    it('should prevent message pattern correlation', async () => {
      const patterns = await patternAnalyzer.analyzePatterns(testMessage);
      const protected = await metadataProtector.protectPatterns(testMessage);
      const newPatterns = await patternAnalyzer.analyzePatterns(protected);
      
      expect(calculatePatternSimilarity(patterns, newPatterns)).toBeLessThan(0.3);
    });

    it('should prevent timing pattern correlation', async () => {
      const messages = Array(10).fill(testMessage).map((msg, i) => ({
        ...msg,
        timestamp: Date.now() + (i * 1000)
      }));
      
      const patterns = await patternAnalyzer.analyzeTimingPatterns(messages);
      const protected = await Promise.all(
        messages.map(msg => metadataProtector.protectTiming(msg))
      );
      const newPatterns = await patternAnalyzer.analyzeTimingPatterns(protected);
      
      expect(calculatePatternSimilarity(patterns, newPatterns)).toBeLessThan(0.3);
    });
  });

  describe('Correlation Prevention', () => {
    it('should prevent message correlation', async () => {
      const messages = Array(5).fill(testMessage);
      const protected = await correlationPreventer.preventCorrelation(messages);
      
      for (let i = 0; i < protected.length; i++) {
        for (let j = i + 1; j < protected.length; j++) {
          expect(calculateMessageSimilarity(protected[i], protected[j])).toBeLessThan(0.3);
        }
      }
    });

    it('should prevent metadata correlation', async () => {
      const messages = Array(5).fill(testMessage);
      const protected = await correlationPreventer.preventMetadataCorrelation(messages);
      
      for (let i = 0; i < protected.length; i++) {
        for (let j = i + 1; j < protected.length; j++) {
          expect(calculateMetadataSimilarity(protected[i], protected[j])).toBeLessThan(0.3);
        }
      }
    });
  });

  describe('Integration Tests', () => {
    it('should protect all metadata aspects', async () => {
      const protected = await metadataProtector.protectAll(testMessage);
      
      expect(protected.timestamp).not.toBe(testMessage.timestamp);
      expect(protected.size).not.toBe(testMessage.size);
      expect(protected.routing).not.toEqual(testMessage.routing);
    });

    it('should maintain message functionality', async () => {
      const protected = await metadataProtector.protectAll(testMessage);
      
      expect(protected.content).toBe(testMessage.content);
      expect(protected.routing.hops).toHaveLength(testMessage.routing.hops.length);
    });
  });
});

// Helper functions
function calculatePatternSimilarity(pattern1: any[], pattern2: any[]) {
  const dotProduct = pattern1.reduce((sum, p1, i) => sum + p1 * pattern2[i], 0);
  const magnitude1 = Math.sqrt(pattern1.reduce((sum, p) => sum + p * p, 0));
  const magnitude2 = Math.sqrt(pattern2.reduce((sum, p) => sum + p * p, 0));
  return dotProduct / (magnitude1 * magnitude2);
}

function calculateMessageSimilarity(msg1: any, msg2: any) {
  const fields = ['content', 'timestamp', 'size'];
  return fields.reduce((sum, field) => {
    const val1 = msg1[field];
    const val2 = msg2[field];
    return sum + (val1 === val2 ? 1 : 0);
  }, 0) / fields.length;
}

function calculateMetadataSimilarity(msg1: any, msg2: any) {
  const fields = ['timestamp', 'size', 'routing'];
  return fields.reduce((sum, field) => {
    const val1 = msg1[field];
    const val2 = msg2[field];
    return sum + (JSON.stringify(val1) === JSON.stringify(val2) ? 1 : 0);
  }, 0) / fields.length;
} 