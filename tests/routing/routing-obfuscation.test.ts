import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { RoutingManager } from '../../src/routing/RoutingManager';
import { TrafficObfuscator } from '../../src/routing/TrafficObfuscator';
import { DummyTrafficGenerator } from '../../src/routing/DummyTrafficGenerator';

describe('Routing and Obfuscation Tests', () => {
  let routingManager: RoutingManager;
  let trafficObfuscator: TrafficObfuscator;
  let dummyTrafficGenerator: DummyTrafficGenerator;
  
  const testMessage = 'Test message content';
  const testRoute = {
    hops: 3,
    regions: ['eu', 'na', 'asia'],
    priority: 'high'
  };

  beforeEach(async () => {
    routingManager = new RoutingManager();
    trafficObfuscator = new TrafficObfuscator();
    dummyTrafficGenerator = new DummyTrafficGenerator();
    await routingManager.initialize();
    await trafficObfuscator.initialize();
    await dummyTrafficGenerator.initialize();
  });

  afterEach(async () => {
    await routingManager.cleanup();
    await trafficObfuscator.cleanup();
    await dummyTrafficGenerator.cleanup();
  });

  describe('Hop Functionality', () => {
    it('should successfully route through multiple hops', async () => {
      const route = await routingManager.createRoute(testRoute);
      const routed = await routingManager.routeMessage(testMessage, route);
      
      expect(routed.hops).toHaveLength(testRoute.hops);
      expect(routed.success).toBe(true);
    });

    it('should maintain message integrity through hops', async () => {
      const route = await routingManager.createRoute(testRoute);
      const routed = await routingManager.routeMessage(testMessage, route);
      
      expect(routed.message).toBe(testMessage);
    });

    it('should handle hop failures gracefully', async () => {
      const route = await routingManager.createRoute(testRoute);
      // Simulate a failed hop
      route.hops[1].status = 'failed';
      
      const routed = await routingManager.routeMessage(testMessage, route);
      expect(routed.success).toBe(false);
      expect(routed.failedHop).toBe(1);
    });
  });

  describe('Dummy Traffic', () => {
    it('should generate realistic dummy traffic patterns', async () => {
      const patterns = await dummyTrafficGenerator.generatePatterns({
        duration: 1000,
        intensity: 'high'
      });
      
      expect(patterns).toHaveLength.greaterThan(0);
      expect(patterns[0]).toHaveProperty('timestamp');
      expect(patterns[0]).toHaveProperty('size');
    });

    it('should maintain consistent traffic patterns', async () => {
      const patterns1 = await dummyTrafficGenerator.generatePatterns({
        duration: 1000,
        intensity: 'medium'
      });
      
      const patterns2 = await dummyTrafficGenerator.generatePatterns({
        duration: 1000,
        intensity: 'medium'
      });
      
      // Compare statistical properties
      const stats1 = calculateTrafficStats(patterns1);
      const stats2 = calculateTrafficStats(patterns2);
      
      expect(Math.abs(stats1.mean - stats2.mean)).toBeLessThan(0.1);
      expect(Math.abs(stats1.stdDev - stats2.stdDev)).toBeLessThan(0.1);
    });
  });

  describe('Traffic Leak Prevention', () => {
    it('should prevent timing analysis', async () => {
      const start = performance.now();
      await trafficObfuscator.obfuscateTiming(testMessage);
      const duration = performance.now() - start;
      
      // Duration should be within expected range
      expect(duration).toBeGreaterThan(100);
      expect(duration).toBeLessThan(1000);
    });

    it('should prevent size analysis', async () => {
      const obfuscated = await trafficObfuscator.obfuscateSize(testMessage);
      
      // Size should be padded to a standard size
      expect(obfuscated.length % 16).toBe(0);
    });

    it('should prevent pattern analysis', async () => {
      const patterns = await trafficObfuscator.analyzePatterns(testMessage);
      const obfuscated = await trafficObfuscator.obfuscatePatterns(testMessage);
      const newPatterns = await trafficObfuscator.analyzePatterns(obfuscated);
      
      // Patterns should be significantly different
      expect(calculatePatternSimilarity(patterns, newPatterns)).toBeLessThan(0.3);
    });
  });

  describe('Integration Tests', () => {
    it('should combine routing and obfuscation effectively', async () => {
      const route = await routingManager.createRoute(testRoute);
      const obfuscated = await trafficObfuscator.obfuscateMessage(testMessage);
      const routed = await routingManager.routeMessage(obfuscated, route);
      
      expect(routed.success).toBe(true);
      expect(routed.message).toBe(testMessage);
    });

    it('should maintain performance under load', async () => {
      const messages = Array(50).fill(testMessage);
      const start = performance.now();
      
      for (const message of messages) {
        const route = await routingManager.createRoute(testRoute);
        const obfuscated = await trafficObfuscator.obfuscateMessage(message);
        await routingManager.routeMessage(obfuscated, route);
      }
      
      const duration = performance.now() - start;
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    });
  });
});

// Helper functions
function calculateTrafficStats(patterns: any[]) {
  const sizes = patterns.map(p => p.size);
  const mean = sizes.reduce((a, b) => a + b, 0) / sizes.length;
  const variance = sizes.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / sizes.length;
  return {
    mean,
    stdDev: Math.sqrt(variance)
  };
}

function calculatePatternSimilarity(pattern1: any[], pattern2: any[]) {
  // Simple cosine similarity implementation
  const dotProduct = pattern1.reduce((sum, p1, i) => sum + p1 * pattern2[i], 0);
  const magnitude1 = Math.sqrt(pattern1.reduce((sum, p) => sum + p * p, 0));
  const magnitude2 = Math.sqrt(pattern2.reduce((sum, p) => sum + p * p, 0));
  return dotProduct / (magnitude1 * magnitude2);
} 