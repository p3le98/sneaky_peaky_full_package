/**
 * @file traffic-normalizer.ts
 * @description Implements traffic pattern normalization for preventing traffic analysis
 * 
 * This module provides comprehensive traffic pattern normalization to defend against
 * traffic analysis attacks by making all traffic patterns appear similar regardless
 * of actual content.
 */

import { SecurityLevel } from '../core/security-levels';
import { MarkovChain, TrafficPattern } from '../crypto/markov-chain';
import { PaddingGenerator } from '../crypto/padding-generator';
import { TrafficPatternGenerator, TrafficPattern as NetworkTrafficPattern } from './traffic-patterns';
import * as crypto from 'crypto';
import { CircuitHealthMonitor, CircuitHealthMetrics } from '../networks/circuit-health-monitor';
import { HybridMixnetRouter } from '../routing/hybrid-mixnet-router';
import { NetworkStateMonitor, NetworkState, NetworkCondition } from '../networks/network-state-monitor';

/**
 * Options for traffic normalization
 */
export interface TrafficNormalizationOptions {
  /**
   * Whether to apply timing normalization
   */
  applyTimingNormalization: boolean;
  
  /**
   * Whether to generate cover traffic
   */
  generateCoverTraffic: boolean;
  
  /**
   * Whether to perform message fragmentation
   */
  fragmentMessages: boolean;
  
  /**
   * Whether to add padding to messages
   */
  addPadding: boolean;
  
  /**
   * Pattern to mimic in normalized traffic
   */
  mimeticPattern?: NetworkTrafficPattern;
  
  /**
   * Timing precision (higher = more precise timing)
   */
  timingPrecision: number;
  
  /**
   * Security level for normalization
   */
  securityLevel: SecurityLevel;

  /**
   * Whether to use advanced correlation prevention
   */
  useCorrelationPrevention: boolean;

  /**
   * Whether to use pattern matching
   */
  usePatternMatching: boolean;

  /**
   * Whether to use adaptive padding
   */
  useAdaptivePadding: boolean;
}

/**
 * Default options for traffic normalization
 */
const DEFAULT_OPTIONS: TrafficNormalizationOptions = {
  applyTimingNormalization: true,
  generateCoverTraffic: true,
  fragmentMessages: true,
  addPadding: true,
  timingPrecision: 10, // milliseconds
  securityLevel: SecurityLevel.ENHANCED,
  useCorrelationPrevention: true,
  usePatternMatching: true,
  useAdaptivePadding: true
};

/**
 * Fragment metadata
 */
interface FragmentMetadata {
  totalFragments: number;
  fragmentIndex: number;
  messageId: string;
  paddingSize: number;
  correlationId: string;
  timestamp: number;
}

/**
 * Traffic normalization manager class
 */
export class TrafficNormalizer {
  private options: TrafficNormalizationOptions;
  private markovChain: MarkovChain;
  private paddingGenerator: PaddingGenerator;
  private trafficPatternGenerator: TrafficPatternGenerator;
  private coverTrafficTimers: Set<NodeJS.Timeout> = new Set();
  private fragmentationThreshold: number = 1024; // Messages larger than this will be fragmented
  private messageBuffer: Map<string, {fragments: Uint8Array[], metadata: FragmentMetadata}> = new Map();
  private patternHistory: Map<string, number[]> = new Map();
  private correlationPrevention: Map<string, Set<string>> = new Map();
  private lastPatternTime: number = Date.now();
  private patternVariance: number = 0.1;
  private circuitHealthMonitor: CircuitHealthMonitor;
  private circuitMetrics: Map<string, CircuitHealthMetrics> = new Map();
  private networkStateMonitor: NetworkStateMonitor;
  private networkState: NetworkState | null = null;
  
  /**
   * Create a new traffic normalizer
   * @param options Options for traffic normalization
   * @param mixnetRouter The mixnet router for circuit health monitoring
   * @param networkStateMonitor The network state monitor for network-aware normalization
   */
  constructor(
    options: Partial<TrafficNormalizationOptions> = {},
    mixnetRouter: HybridMixnetRouter,
    networkStateMonitor?: NetworkStateMonitor
  ) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.markovChain = new MarkovChain();
    this.paddingGenerator = new PaddingGenerator({
      highEntropy: this.options.securityLevel === SecurityLevel.MAXIMUM,
      pattern: 'random'
    });
    this.trafficPatternGenerator = new TrafficPatternGenerator(
      this.getTrafficPatternForSecurityLevel(this.options.securityLevel)
    );
    this.circuitHealthMonitor = new CircuitHealthMonitor(mixnetRouter);
    this.networkStateMonitor = networkStateMonitor || new NetworkStateMonitor();
    
    this.initializeCircuitHealthMonitoring();
    this.initializeNetworkStateMonitoring();
  }
  
  /**
   * Initialize circuit health monitoring
   * @private
   */
  private async initializeCircuitHealthMonitoring(): Promise<void> {
    try {
      await this.circuitHealthMonitor.initialize();
      
      // Subscribe to circuit health alerts
      this.circuitHealthMonitor.on('circuit-health-alert', (circuitId: string, issue: string) => {
        this.handleCircuitHealthAlert(circuitId, issue);
      });
    } catch (error) {
      console.error('Failed to initialize circuit health monitoring:', error);
    }
  }
  
  /**
   * Initialize network state monitoring
   * @private
   */
  private async initializeNetworkStateMonitoring(): Promise<void> {
    try {
      await this.networkStateMonitor.initialize();
      
      // Set traffic normalizer reference in network state monitor
      this.networkStateMonitor.setTrafficNormalizer(this);
      
      // Subscribe to network state changes
      this.networkStateMonitor.on('network-state-change', (networkState: NetworkState) => {
        this.handleNetworkStateChange(networkState);
      });
      
      // Get initial network state
      this.networkState = this.networkStateMonitor.getNetworkState();
    } catch (error) {
      console.error('Failed to initialize network state monitoring:', error);
    }
  }
  
  /**
   * Handle network state changes
   * @private
   */
  private handleNetworkStateChange(networkState: NetworkState): void {
    console.log('Network state changed:', {
      overallHealth: networkState.overallHealth,
      recommendedProtocol: networkState.recommendedProtocol,
      trafficLoad: networkState.trafficLoad,
      securityLevel: networkState.securityLevel
    });
    
    // Update local network state
    this.networkState = networkState;
    
    // Adjust traffic normalization based on network state
    this.adjustNormalizationForNetworkState(networkState);
  }
  
  /**
   * Adjust traffic normalization based on network state
   * @private
   */
  private adjustNormalizationForNetworkState(networkState: NetworkState): void {
    // Adjust pattern variance based on network health
    if (networkState.overallHealth < 0.5) {
      this.patternVariance = Math.max(0.05, this.patternVariance * 0.7);
    } else if (networkState.overallHealth > 0.8) {
      this.patternVariance = Math.min(0.2, this.patternVariance * 1.2);
    }
    
    // Adjust fragmentation threshold based on traffic load
    if (networkState.trafficLoad > 0.8) {
      this.fragmentationThreshold = Math.max(512, this.fragmentationThreshold * 0.8);
    } else if (networkState.trafficLoad < 0.3) {
      this.fragmentationThreshold = Math.min(2048, this.fragmentationThreshold * 1.2);
    }
    
    // Adjust security level based on network state
    if (networkState.securityLevel === 'MAXIMUM') {
      this.options.useCorrelationPrevention = true;
      this.options.usePatternMatching = true;
      this.options.useAdaptivePadding = true;
    } else if (networkState.securityLevel === 'ESSENTIAL') {
      this.options.useCorrelationPrevention = false;
      this.options.usePatternMatching = false;
      this.options.useAdaptivePadding = false;
    }
  }
  
  /**
   * Handle circuit health alerts
   * @private
   */
  private handleCircuitHealthAlert(circuitId: string, issue: string): void {
    console.log(`Circuit health alert for ${circuitId}: ${issue}`);
    
    // Get circuit metrics
    const metrics = this.circuitHealthMonitor.getCircuitMetrics(circuitId);
    if (!metrics) return;
    
    // Update our local metrics
    this.circuitMetrics.set(circuitId, metrics);
    
    // Adjust traffic patterns based on circuit health
    if (metrics.score < 0.5) {
      // Reduce pattern variance for unhealthy circuits
      this.patternVariance = Math.max(0.05, this.patternVariance * 0.8);
      
      // Increase padding for better obfuscation
      this.options.addPadding = true;
      
      // Enable correlation prevention
      this.options.useCorrelationPrevention = true;
    } else {
      // Reset pattern variance for healthy circuits
      this.patternVariance = 0.1;
    }
  }
  
  /**
   * Normalize a message to protect against traffic analysis
   * @param data Original message data
   * @param securityLevel Security level for normalization
   * @param circuitId Optional circuit ID for health monitoring
   * @param protocol Optional protocol for network-aware normalization
   * @returns Normalized message data
   */
  async normalizeMessage(
    data: Uint8Array, 
    securityLevel?: SecurityLevel,
    circuitId?: string,
    protocol?: string
  ): Promise<Uint8Array> {
    const effectiveSecurityLevel = securityLevel || this.options.securityLevel;
    
    // Generate unique correlation ID for this message
    const correlationId = this.generateCorrelationId(data);
    
    // Get pattern information
    const markovPattern = await this.markovChain.generatePattern();
    const trafficPattern = this.trafficPatternGenerator.generatePattern();
    
    // Apply network-aware adjustments
    if (protocol && this.networkState) {
      const networkCondition = this.networkState.networkConditions.get(protocol);
      if (networkCondition) {
        this.adjustPatternForNetworkCondition(trafficPattern, networkCondition);
      }
    }
    
    // Check circuit health if circuitId is provided
    if (circuitId) {
      const metrics = this.circuitHealthMonitor.getCircuitMetrics(circuitId);
      if (metrics && metrics.score < 0.5) {
        // Adjust pattern for unhealthy circuit
        trafficPattern.delay *= 1.5;
        trafficPattern.padding *= 1.2;
      }
    }
    
    // For lower security levels, apply minimal normalization
    if (effectiveSecurityLevel === SecurityLevel.ESSENTIAL) {
      if (this.options.applyTimingNormalization && markovPattern.timingJitter > 0) {
        await this.applyTimingJitter(markovPattern.timingJitter);
      }
      return data;
    }
    
    // For HIGH and MAXIMUM security, apply full normalization
    
    // 1. Apply correlation prevention if enabled
    if (this.options.useCorrelationPrevention) {
      await this.preventCorrelation(correlationId, data);
    }
    
    // 2. Fragment the message if needed
    const fragments = await this.fragmentMessage(
      data, 
      effectiveSecurityLevel, 
      trafficPattern.size
    );
    
    // 3. Apply pattern matching if enabled
    if (this.options.usePatternMatching) {
      await this.matchPattern(fragments, trafficPattern);
    }
    
    // 4. Apply padding to each fragment
    const paddedFragments = await Promise.all(
      fragments.map(fragment => this.applyPadding(
        fragment, 
        effectiveSecurityLevel, 
        trafficPattern.padding
      ))
    );
    
    // 5. Apply timing normalization
    if (this.options.applyTimingNormalization) {
      const delayTime = Math.max(markovPattern.timingJitter, trafficPattern.delay);
      await this.applyTimingJitter(delayTime);
    }
    
    // 6. Schedule cover traffic if needed
    if (this.options.generateCoverTraffic && 
        effectiveSecurityLevel === SecurityLevel.MAXIMUM &&
        markovPattern.syntheticTraffic) {
      this.scheduleCoverTraffic(trafficPattern);
    }
    
    // 7. Record circuit metrics if circuitId is provided
    if (circuitId) {
      const startTime = Date.now();
      const totalBytes = paddedFragments.reduce((sum, frag) => sum + frag.length, 0);
      
      // Record success after a simulated delay
      setTimeout(() => {
        const latency = Date.now() - startTime;
        this.circuitHealthMonitor.recordCircuitSuccess(circuitId, totalBytes, latency);
      }, 100);
    }
    
    // 8. Combine fragments back for this implementation
    // In a real-world implementation, we might send these separately
    if (paddedFragments.length === 1) {
      return paddedFragments[0];
    } else {
      return this.combineFragments(paddedFragments);
    }
  }
  
  /**
   * Adjust traffic pattern based on network condition
   * @private
   */
  private adjustPatternForNetworkCondition(
    trafficPattern: any, 
    networkCondition: NetworkCondition
  ): void {
    // Adjust delay based on network latency
    if (networkCondition.latency > 1000) {
      trafficPattern.delay *= 1.5;
    } else if (networkCondition.latency < 200) {
      trafficPattern.delay *= 0.8;
    }
    
    // Adjust padding based on packet loss
    if (networkCondition.packetLoss > 0.05) {
      trafficPattern.padding *= 1.3;
    }
    
    // Adjust size based on bandwidth
    if (networkCondition.bandwidth < 100000) {
      trafficPattern.size = Math.min(trafficPattern.size, 512);
    } else if (networkCondition.bandwidth > 500000) {
      trafficPattern.size = Math.max(trafficPattern.size, 1024);
    }
    
    // Adjust based on congestion
    if (networkCondition.congestion > 0.7) {
      trafficPattern.delay *= 1.2;
      trafficPattern.padding *= 1.1;
    }
  }
  
  /**
   * Generate a unique correlation ID for a message
   * @private
   */
  private generateCorrelationId(data: Uint8Array): string {
    const hash = crypto.createHash('sha256');
    hash.update(data);
    hash.update(Date.now().toString());
    return hash.digest('hex');
  }
  
  /**
   * Prevent correlation between messages
   * @private
   */
  private async preventCorrelation(correlationId: string, data: Uint8Array): Promise<void> {
    // Add random delay based on message size and pattern
    const delay = Math.floor(Math.random() * 100) + 50;
    await new Promise(resolve => setTimeout(resolve, delay));

    // Update correlation prevention map
    const now = Date.now();
    const correlations = this.correlationPrevention.get(correlationId) || new Set();
    correlations.add(now.toString());
    this.correlationPrevention.set(correlationId, correlations);

    // Clean up old correlations
    this.cleanupCorrelations();
  }
  
  /**
   * Match message fragments to a traffic pattern
   * @private
   */
  private async matchPattern(fragments: Uint8Array[], pattern: any): Promise<void> {
    // Calculate pattern statistics
    const patternStats = this.trafficPatternGenerator.getPatternStats();
    
    // Adjust fragment sizes to match pattern
    for (let i = 0; i < fragments.length; i++) {
      const fragment = fragments[i];
      const targetSize = patternStats.avgBytesPerSecond * (1 + (Math.random() - 0.5) * this.patternVariance);
      
      if (fragment.length < targetSize) {
        // Add padding to match pattern
        const padding = this.paddingGenerator.generatePadding(Math.floor(targetSize - fragment.length));
        fragments[i] = new Uint8Array([...fragment, ...padding]);
      }
    }
  }
  
  /**
   * Fragment a message into smaller chunks
   * @private
   */
  private async fragmentMessage(
    data: Uint8Array, 
    securityLevel: SecurityLevel,
    suggestedSize: number
  ): Promise<Uint8Array[]> {
    // Only fragment for maximum security and large messages
    if (securityLevel !== SecurityLevel.MAXIMUM || 
        !this.options.fragmentMessages || 
        data.length <= this.fragmentationThreshold) {
      return [data];
    }
    
    const messageId = crypto.randomUUID();
    const fragmentSize = Math.min(this.fragmentationThreshold, suggestedSize);
    const fragmentCount = Math.ceil(data.length / fragmentSize);
    const fragments: Uint8Array[] = [];
    
    // Prepare header with fragment information
    const headerSize = 16; // 16 bytes for metadata
    
    for (let i = 0; i < fragmentCount; i++) {
      const start = i * fragmentSize;
      const end = Math.min(start + fragmentSize, data.length);
      const fragmentData = data.slice(start, end);
      
      // Create fragment header
      const header = new Uint8Array(headerSize);
      const view = new DataView(header.buffer);
      
      // Populate header with metadata
      view.setUint32(0, fragmentCount, true); // Total fragments
      view.setUint32(4, i, true); // Fragment index
      
      // Add message ID (simplified, just using first 8 bytes of UUID)
      const idParts = messageId.split('-');
      const idBytes = parseInt(idParts[0], 16);
      view.setUint32(8, idBytes, true);
      
      // Combine header and fragment data
      const completeFragment = new Uint8Array(header.length + fragmentData.length);
      completeFragment.set(header);
      completeFragment.set(fragmentData, header.length);
      
      fragments.push(completeFragment);
    }
    
    return fragments;
  }
  
  /**
   * Apply padding to a fragment with adaptive sizing
   * @private
   */
  private async applyPadding(
    data: Uint8Array, 
    securityLevel: SecurityLevel,
    suggestedPadding: number
  ): Promise<Uint8Array> {
    if (!this.options.addPadding) {
      return data;
    }
    
    let paddingSize = suggestedPadding;
    
    if (this.options.useAdaptivePadding) {
      // Calculate adaptive padding based on message size and security level
      const basePadding = Math.floor(data.length * 0.1); // 10% base padding
      const randomPadding = Math.floor(Math.random() * 32); // Random additional padding
      paddingSize = basePadding + randomPadding;
      
      // Adjust for security level
      if (securityLevel === SecurityLevel.MAXIMUM) {
        paddingSize *= 2;
      } else if (securityLevel === SecurityLevel.ENHANCED) {
        paddingSize *= 1.5;
      }
    } else {
      // Use fixed padding strategy
    if (securityLevel === SecurityLevel.MAXIMUM) {
      const nextMultiple = 256 * Math.ceil((data.length + paddingSize) / 256);
      paddingSize = nextMultiple - data.length;
    } else if (securityLevel === SecurityLevel.ENHANCED) {
      paddingSize += Math.floor(Math.random() * 48) + 16;
      }
    }
    
    // Generate and apply padding
    const padding = this.paddingGenerator.generatePadding(paddingSize);
    
    // Add padding size at the beginning (2 bytes)
    const paddingSizeHeader = new Uint8Array(2);
    new DataView(paddingSizeHeader.buffer).setUint16(0, paddingSize, true);
    
    // Combine everything
    const paddedData = new Uint8Array(data.length + padding.length + paddingSizeHeader.length);
    paddedData.set(paddingSizeHeader);
    paddedData.set(data, paddingSizeHeader.length);
    paddedData.set(padding, data.length + paddingSizeHeader.length);
    
    return paddedData;
  }
  
  /**
   * Apply timing jitter to message transmission
   * @private
   */
  private async applyTimingJitter(delay: number): Promise<void> {
    if (delay <= 0) return;
    
    // Apply jitter with precision based on options
    const jitterRange = this.options.timingPrecision;
    const jitter = (Math.random() - 0.5) * 2 * jitterRange;
    const finalDelay = Math.max(0, delay + jitter);
    
    await new Promise(resolve => setTimeout(resolve, finalDelay));
  }
  
  /**
   * Schedule sending of cover traffic
   * @private
   */
  private scheduleCoverTraffic(pattern: { size: number; delay: number; padding: number }): void {
    const delay = pattern.delay + Math.floor(Math.random() * 100);
    
    const timer = setTimeout(() => {
      try {
        // Generate random cover traffic data
        const coverData = new Uint8Array(pattern.size);
        crypto.getRandomValues(coverData);
        
        // In a real implementation, this would send the cover traffic
        // through the network. Here we just log it.
        console.debug('Sending cover traffic', {
          size: pattern.size,
          time: new Date().toISOString()
        });
        
        // Schedule next cover traffic if needed
        if (Math.random() < 0.7) { // 70% chance to continue cover traffic
          this.scheduleCoverTraffic(pattern);
        }
        
        // Remove this timer from tracking set
        this.coverTrafficTimers.delete(timer);
      } catch (error) {
        console.error('Error sending cover traffic:', error);
      }
    }, delay);
    
    // Track the timer for cleanup
    this.coverTrafficTimers.add(timer);
  }
  
  /**
   * Combine multiple fragments into a single message
   * @private
   */
  private combineFragments(fragments: Uint8Array[]): Uint8Array {
    // Calculate total size
    let totalSize = 0;
    fragments.forEach(fragment => {
      totalSize += fragment.length;
    });
    
    // Combine all fragments
    const combined = new Uint8Array(totalSize);
    let offset = 0;
    
    fragments.forEach(fragment => {
      combined.set(fragment, offset);
      offset += fragment.length;
    });
    
    return combined;
  }
  
  /**
   * Get traffic pattern type based on security level
   * @private
   */
  private getTrafficPatternForSecurityLevel(securityLevel: SecurityLevel): NetworkTrafficPattern {
    switch (securityLevel) {
      case SecurityLevel.MAXIMUM:
        return NetworkTrafficPattern.QUANTUM_CHANNEL;
      case SecurityLevel.ENHANCED:
        return NetworkTrafficPattern.TOR_CIRCUIT;
      case SecurityLevel.ESSENTIAL:
      default:
        return NetworkTrafficPattern.HTTPS_BROWSING;
    }
  }
  
  /**
   * Update normalizer options
   * @param options New options
   */
  updateOptions(options: Partial<TrafficNormalizationOptions>): void {
    this.options = { ...this.options, ...options };
    
    // Update generator configs if security level changed
    if (options.securityLevel) {
      this.paddingGenerator.setOptions({
        highEntropy: options.securityLevel === SecurityLevel.MAXIMUM
      });
      
      this.trafficPatternGenerator = new TrafficPatternGenerator(
        this.getTrafficPatternForSecurityLevel(options.securityLevel)
      );
    }
  }
  
  /**
   * Clean up resources
   */
  dispose(): void {
    // Clear all cover traffic timers
    this.coverTrafficTimers.forEach(timer => {
      clearTimeout(timer);
    });
    this.coverTrafficTimers.clear();
    
    // Clear message buffer
    this.messageBuffer.clear();
  }
  
  /**
   * Clean up old correlation data
   * @private
   */
  private cleanupCorrelations(): void {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    
    for (const [correlationId, timestamps] of this.correlationPrevention.entries()) {
      const validTimestamps = new Set<string>();
      
      for (const timestamp of timestamps) {
        if (now - parseInt(timestamp) < maxAge) {
          validTimestamps.add(timestamp);
        }
      }
      
      if (validTimestamps.size === 0) {
        this.correlationPrevention.delete(correlationId);
      } else {
        this.correlationPrevention.set(correlationId, validTimestamps);
      }
    }
  }
  
  /**
   * Denormalize a previously normalized message to retrieve the original content
   * @param data The normalized message data
   * @returns The original message content
   */
  async denormalizeMessage(data: Uint8Array): Promise<Uint8Array> {
    // In a real implementation, this would:
    // 1. Remove any padding added during normalization
    // 2. Reassemble fragmented messages if needed
    // 3. Remove timing metadata
    // 4. Extract the original content
    
    // For this implementation, we'll provide a simple extraction:
    // We assume the first 4 bytes contain:
    // - 2 bytes: padding size
    // - 2 bytes: fragment info
    
    if (data.length < 4) {
      return data; // Too small, return as is
    }
    
    const view = new DataView(data.buffer, data.byteOffset, 4);
    const paddingSize = view.getUint16(0, true);
    const fragmentInfo = view.getUint16(2, true);
    
    // Basic sanity check
    if (paddingSize > data.length - 4) {
      return data; // Invalid padding size
    }
    
    // Extract the original content (between header and padding)
    const contentSize = data.length - 4 - paddingSize;
    return data.slice(4, 4 + contentSize);
  }
} 