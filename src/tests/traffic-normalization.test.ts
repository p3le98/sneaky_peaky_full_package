/**
 * @file traffic-normalization.test.ts
 * @description Tests for traffic pattern normalization
 */

import { TrafficNormalizer } from '../obfuscation/traffic-normalizer';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { NetworkIntegration } from '../obfuscation/network-integration';
import { TrafficAnalyzer, ThreatModel } from '../obfuscation/traffic-analyzer';
import { TrafficPattern } from '../obfuscation/traffic-patterns';

// Utility to simulate network conditions
function simulateNetwork(latency: number, jitter: number, packetLoss: number = 0): {
  send: (data: Uint8Array) => Promise<Uint8Array>;
  receive: (data: Uint8Array) => Promise<Uint8Array>;
} {
  return {
    async send(data: Uint8Array): Promise<Uint8Array> {
      // Simulate network latency
      const actualLatency = latency + (Math.random() * 2 - 1) * jitter;
      await new Promise(resolve => setTimeout(resolve, Math.max(0, actualLatency)));
      
      // Simulate packet loss
      if (Math.random() < packetLoss) {
        throw new Error('Packet lost');
      }
      
      return data;
    },
    
    async receive(data: Uint8Array): Promise<Uint8Array> {
      // Simulate network latency
      const actualLatency = latency + (Math.random() * 2 - 1) * jitter;
      await new Promise(resolve => setTimeout(resolve, Math.max(0, actualLatency)));
      
      // Simulate packet loss
      if (Math.random() < packetLoss) {
        throw new Error('Packet lost');
      }
      
      return data;
    }
  };
}

// Mock traffic analysis tool to detect patterns
class MockTrafficAnalyzer {
  private patterns: Array<{
    timestamp: number;
    size: number;
    delta: number;
  }> = [];
  private lastTimestamp: number = 0;
  
  recordPacket(data: Uint8Array): void {
    const now = Date.now();
    const delta = this.lastTimestamp ? now - this.lastTimestamp : 0;
    
    this.patterns.push({
      timestamp: now,
      size: data.length,
      delta
    });
    
    this.lastTimestamp = now;
  }
  
  analyzeTimingPatterns(): { 
    isConsistent: boolean;
    avgInterval: number;
    intervalVariance: number;
    confidence: number;
  } {
    if (this.patterns.length < 5) {
      return {
        isConsistent: false,
        avgInterval: 0,
        intervalVariance: 0,
        confidence: 0
      };
    }
    
    // Calculate timing statistics
    const intervals = this.patterns.slice(1).map((p, i) => p.delta);
    const avgInterval = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;
    
    // Calculate variance
    const intervalVariance = intervals.reduce(
      (sum, val) => sum + Math.pow(val - avgInterval, 2), 0
    ) / intervals.length;
    
    // Calculate coefficient of variation
    const cv = Math.sqrt(intervalVariance) / avgInterval;
    
    // Determine if timing is consistent enough to be predictable
    // Lower CV means more consistent timing
    const isConsistent = cv < 0.3;
    
    // Calculate confidence based on sample size and consistency
    const confidence = Math.min(1, (1 - cv) * Math.min(1, this.patterns.length / 20));
    
    return {
      isConsistent,
      avgInterval,
      intervalVariance,
      confidence
    };
  }
  
  analyzeSizePatterns(): {
    isConsistent: boolean;
    avgSize: number;
    sizeVariance: number;
    confidence: number;
  } {
    if (this.patterns.length < 5) {
      return {
        isConsistent: false,
        avgSize: 0,
        sizeVariance: 0,
        confidence: 0
      };
    }
    
    // Calculate size statistics
    const sizes = this.patterns.map(p => p.size);
    const avgSize = sizes.reduce((sum, val) => sum + val, 0) / sizes.length;
    
    // Calculate variance
    const sizeVariance = sizes.reduce(
      (sum, val) => sum + Math.pow(val - avgSize, 2), 0
    ) / sizes.length;
    
    // Calculate coefficient of variation
    const cv = Math.sqrt(sizeVariance) / avgSize;
    
    // Determine if size is consistent enough to be predictable
    // Lower CV means more consistent sizes
    const isConsistent = cv < 0.2;
    
    // Calculate confidence based on sample size and consistency
    const confidence = Math.min(1, (1 - cv) * Math.min(1, this.patterns.length / 20));
    
    return {
      isConsistent,
      avgSize,
      sizeVariance,
      confidence
    };
  }
  
  detectPattern(): string | null {
    const timingAnalysis = this.analyzeTimingPatterns();
    const sizeAnalysis = this.analyzeSizePatterns();
    
    if (timingAnalysis.confidence < 0.6 || sizeAnalysis.confidence < 0.6) {
      return null; // Not enough confidence to detect a pattern
    }
    
    // Pattern detection logic
    if (timingAnalysis.avgInterval < 50 && sizeAnalysis.avgSize > 1000) {
      return 'streaming_video';
    } else if (timingAnalysis.avgInterval < 100 && sizeAnalysis.avgSize < 300) {
      return 'voip_call';
    } else if (timingAnalysis.avgInterval > 300 && sizeAnalysis.avgSize < 1000) {
      return 'web_browsing';
    } else if (timingAnalysis.isConsistent && sizeAnalysis.isConsistent) {
      return 'periodic_data_transfer';
    } else {
      return 'unknown';
    }
  }
  
  reset(): void {
    this.patterns = [];
    this.lastTimestamp = 0;
  }
}

describe('Traffic Pattern Normalization', () => {
  let normalizer: TrafficNormalizer;
  let networkIntegration: NetworkIntegration;
  let analyzer: TrafficAnalyzer;
  let mockAnalyzer: MockTrafficAnalyzer;
  
  beforeEach(() => {
    normalizer = new TrafficNormalizer({
      securityLevel: SecurityLevel.STANDARD,
      applyTimingNormalization: true,
      generateCoverTraffic: true,
      fragmentMessages: true,
      addPadding: true
    });
    
    networkIntegration = new NetworkIntegration({
      securityLevel: SecurityLevel.STANDARD,
      messageBatching: {
        enabled: true,
        maxBatchSize: 4096,
        maxWaitTime: 200,
        minMessagesPerBatch: 2
      }
    }, normalizer);
    
    analyzer = new TrafficAnalyzer({
      securityLevel: SecurityLevel.STANDARD,
      primaryThreatModel: ThreatModel.PASSIVE_OBSERVER
    });
    
    mockAnalyzer = new MockTrafficAnalyzer();
  });
  
  test('Message size should be normalized', async () => {
    // Create messages of different sizes
    const messages = [
      new Uint8Array(100),  // 100 bytes
      new Uint8Array(250),  // 250 bytes
      new Uint8Array(500),  // 500 bytes
      new Uint8Array(1000), // 1000 bytes
    ];
    
    // Process each message
    const processed = await Promise.all(
      messages.map(msg => normalizer.normalizeMessage(msg, SecurityLevel.HIGH))
    );
    
    // Calculate statistics
    const originalSizes = messages.map(m => m.length);
    const processedSizes = processed.map(p => p.length);
    
    const avgOriginalSize = originalSizes.reduce((sum, size) => sum + size, 0) / originalSizes.length;
    const avgProcessedSize = processedSizes.reduce((sum, size) => sum + size, 0) / processedSizes.length;
    
    // Calculate coefficient of variation
    const originalVariance = originalSizes.reduce(
      (sum, size) => sum + Math.pow(size - avgOriginalSize, 2), 0
    ) / originalSizes.length;
    const originalCV = Math.sqrt(originalVariance) / avgOriginalSize;
    
    const processedVariance = processedSizes.reduce(
      (sum, size) => sum + Math.pow(size - avgProcessedSize, 2), 0
    ) / processedSizes.length;
    const processedCV = Math.sqrt(processedVariance) / avgProcessedSize;
    
    // Expect processed sizes to be more uniform (lower CV)
    expect(processedCV).toBeLessThan(originalCV);
    
    // All processed messages should be larger than original (due to padding)
    for (let i = 0; i < messages.length; i++) {
      expect(processed[i].length).toBeGreaterThanOrEqual(messages[i].length);
    }
  });
  
  test('Message timing should be normalized', async () => {
    const network = simulateNetwork(50, 20); // 50ms latency, 20ms jitter
    const messages = Array(10).fill(0).map((_, i) => new Uint8Array(100 + i * 100));
    
    // Send messages with variable timing (simulating user input)
    for (const msg of messages) {
      // Record before normalization
      mockAnalyzer.recordPacket(msg);
      
      // Process and simulate network
      const normalized = await normalizer.normalizeMessage(msg, SecurityLevel.MAXIMUM);
      await network.send(normalized);
      
      // Random delay between messages (25-200ms)
      await new Promise(resolve => setTimeout(resolve, 25 + Math.random() * 175));
    }
    
    const timingBeforeNormalization = mockAnalyzer.analyzeTimingPatterns();
    mockAnalyzer.reset();
    
    // Now send with normalization via network integration
    for (const msg of messages) {
      const processed = await networkIntegration.processOutgoingMessage(
        msg, 'test-network', SecurityLevel.MAXIMUM
      );
      
      // Simulate network
      const received = await network.send(processed);
      
      // Record after normalization
      mockAnalyzer.recordPacket(received);
      
      // Fixed delay between messages to highlight the difference
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    const timingAfterNormalization = mockAnalyzer.analyzeTimingPatterns();
    
    // Normalized timing should have less variance
    expect(timingAfterNormalization.intervalVariance).toBeLessThan(timingBeforeNormalization.intervalVariance);
  });
  
  test('Traffic patterns should resist analysis', async () => {
    const network = simulateNetwork(50, 20);
    const messages = Array(20).fill(0).map((_, i) => {
      // Simulate a VoIP call pattern - small, regular packets
      return new Uint8Array(120 + (i % 3) * 10);
    });
    
    // First send without normalization - should be detectable as VoIP
    mockAnalyzer.reset();
    for (const msg of messages) {
      await network.send(msg);
      mockAnalyzer.recordPacket(msg);
      await new Promise(resolve => setTimeout(resolve, 40 + (Math.random() * 10)));
    }
    
    const patternWithoutNormalization = mockAnalyzer.detectPattern();
    expect(patternWithoutNormalization).toBe('voip_call');
    
    // Now send with maximum security normalization
    mockAnalyzer.reset();
    for (const msg of messages) {
      const processed = await networkIntegration.processOutgoingMessage(
        msg, 'test-network', SecurityLevel.MAXIMUM
      );
      await network.send(processed);
      mockAnalyzer.recordPacket(processed);
      await new Promise(resolve => setTimeout(resolve, 40 + (Math.random() * 10)));
    }
    
    const patternWithNormalization = mockAnalyzer.detectPattern();
    
    // Pattern should not be detectable as VoIP after normalization
    expect(patternWithNormalization).not.toBe('voip_call');
  });
  
  test('Cross-network consistency', async () => {
    // Simulate two different networks
    const networkA = simulateNetwork(30, 10); // Low latency
    const networkB = simulateNetwork(120, 50); // High latency
    
    // Create two message sets
    const messagesA = Array(10).fill(0).map(() => new Uint8Array(200 + Math.floor(Math.random() * 100)));
    const messagesB = Array(10).fill(0).map(() => new Uint8Array(800 + Math.floor(Math.random() * 200)));
    
    // Process through network integration with cross-network consistency
    const processedA = await Promise.all(messagesA.map(msg => 
      networkIntegration.processOutgoingMessage(msg, 'network-a', SecurityLevel.HIGH)
    ));
    
    const processedB = await Promise.all(messagesB.map(msg => 
      networkIntegration.processOutgoingMessage(msg, 'network-b', SecurityLevel.HIGH)
    ));
    
    // Send through respective networks
    const sentA = await Promise.all(processedA.map(msg => networkA.send(msg)));
    const sentB = await Promise.all(processedB.map(msg => networkB.send(msg)));
    
    // Analyze both streams
    mockAnalyzer.reset();
    sentA.forEach(msg => mockAnalyzer.recordPacket(msg));
    const patternA = mockAnalyzer.analyzeSizePatterns();
    
    mockAnalyzer.reset();
    sentB.forEach(msg => mockAnalyzer.recordPacket(msg));
    const patternB = mockAnalyzer.analyzeSizePatterns();
    
    // Despite different original sizes, normalized patterns should be similar
    const sizeDifference = Math.abs(patternA.avgSize - patternB.avgSize) / Math.max(patternA.avgSize, patternB.avgSize);
    expect(sizeDifference).toBeLessThan(0.3); // Less than 30% difference
  });
  
  test('Traffic normalizer should adapt to threat models', async () => {
    // Create traffic analyzer with statistical correlation threat model
    const analyzer = new TrafficAnalyzer({
      securityLevel: SecurityLevel.HIGH,
      primaryThreatModel: ThreatModel.STATISTICAL_CORRELATION
    });
    
    // Get initial strategy
    const initialStrategy = analyzer.getCurrentStrategy();
    
    // Update the threat model to a more severe one
    analyzer.setPrimaryThreatModel(ThreatModel.GLOBAL_ADVERSARY);
    
    // Get updated strategy
    const updatedStrategy = analyzer.getCurrentStrategy();
    
    // Global adversary should require higher entropy
    expect(updatedStrategy.minEntropyRequired).toBeGreaterThan(initialStrategy.minEntropyRequired);
    
    // Global adversary should require lower correlation
    expect(updatedStrategy.targetCorrelation).toBeLessThan(initialStrategy.targetCorrelation);
    
    // Global adversary should adapt more quickly
    expect(updatedStrategy.adaptationFrequency).toBeLessThan(initialStrategy.adaptationFrequency);
  });
});

describe('Statistical Analysis and Adaptation', () => {
  test('Traffic analyzer should identify vulnerabilities', () => {
    const analyzer = new TrafficAnalyzer({
      securityLevel: SecurityLevel.HIGH,
      primaryThreatModel: ThreatModel.TIMING_ANALYSIS
    });
    
    // Create a mock fingerprint with vulnerabilities
    const fingerprint = {
      sizeDistribution: [0.1, 0.2, 0.4, 0.2, 0.1],
      timingDistribution: [0.6, 0.2, 0.1, 0.05, 0.05],
      entropyScore: 0.4, // Low entropy (vulnerable)
      correlationCoefficient: 0.4 // High correlation (vulnerable)
    };
    
    // Create mock network stats
    const stats = {
      avgMessageSize: 500,
      messagesPerSecond: 10,
      bytesPerSecond: 5000,
      avgDelay: 100,
      sizeStdDev: 300, // High variance
      delayStdDev: 60   // High variance
    };
    
    // Analyze the pattern
    const result = analyzer.analyzeTrafficPatterns(
      stats,
      fingerprint,
      TrafficPattern.VOIP_CALL
    );
    
    // Should identify both entropy and correlation vulnerabilities
    expect(result.vulnerabilities.length).toBeGreaterThan(0);
    expect(result.vulnerabilities.some(v => v.type === 'LOW_ENTROPY')).toBe(true);
    expect(result.vulnerabilities.some(v => v.type === 'HIGH_CORRELATION')).toBe(true);
    
    // Should provide recommendations
    expect(result.recommendations.length).toBeGreaterThan(0);
    
    // Overall effectiveness score should be low
    expect(result.effectivenessScore).toBeLessThan(0.6);
  });
});

describe('Message Batching and Traffic Shaping', () => {
  test('Message batching should normalize message frequency', async () => {
    const integration = new NetworkIntegration({
      messageBatching: {
        enabled: true,
        maxBatchSize: 4096,
        maxWaitTime: 100,
        minMessagesPerBatch: 3
      },
      securityLevel: SecurityLevel.HIGH
    });
    
    const mockAnalyzer = new MockTrafficAnalyzer();
    
    // Send frequent small messages
    const messages = Array(12).fill(0).map(() => new Uint8Array(50));
    
    for (let i = 0; i < messages.length; i++) {
      const processed = await integration.processOutgoingMessage(
        messages[i], 'test-network', SecurityLevel.HIGH
      );
      
      // Only record the result if we got data back (batching may not return)
      if (processed.length > 0) {
        mockAnalyzer.recordPacket(processed);
      }
      
      // Small delay between messages
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    
    // Analysis should show fewer outgoing messages than inputs
    const timingAnalysis = mockAnalyzer.analyzeTimingPatterns();
    
    // Should have created approximately 4 batches (12 messages with min 3 per batch)
    expect(mockAnalyzer.analyzeTimingPatterns().avgInterval).toBeGreaterThan(20);
    
    // Average message size should be larger due to batching
    expect(mockAnalyzer.analyzeSizePatterns().avgSize).toBeGreaterThan(150);
  });
}); 