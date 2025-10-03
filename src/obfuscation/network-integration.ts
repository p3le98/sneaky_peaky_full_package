/**
 * @file network-integration.ts
 * @description Network integration for traffic normalization.
 * 
 * This module provides integration between traffic normalization and the 
 * network layer, ensuring consistent patterns across different networks.
 */

import { TrafficNormalizer } from './traffic-normalizer';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { PaddingGenerator } from '../crypto/padding-generator';
import { TrafficPatternGenerator, TrafficPattern } from './traffic-patterns';

/**
 * Message batching options
 */
export interface MessageBatchingOptions {
  /**
   * Whether batching is enabled
   */
  enabled: boolean;
  
  /**
   * Maximum batch size in bytes
   */
  maxBatchSize: number;
  
  /**
   * Maximum wait time before sending incomplete batch (ms)
   */
  maxWaitTime: number;
  
  /**
   * Minimum messages per batch
   */
  minMessagesPerBatch: number;
}

/**
 * Network integration options
 */
export interface NetworkIntegrationOptions {
  /**
   * Message batching options
   */
  messageBatching: MessageBatchingOptions;
  
  /**
   * Security level
   */
  securityLevel: SecurityLevel;
  
  /**
   * Traffic pattern to mimic
   */
  trafficPattern?: TrafficPattern;
  
  /**
   * Whether to adapt to network conditions
   */
  adaptToNetworkConditions: boolean;
  
  /**
   * Whether to maintain cross-network consistency
   */
  maintainCrossNetworkConsistency: boolean;
}

/**
 * Default network integration options
 */
const DEFAULT_OPTIONS: NetworkIntegrationOptions = {
  messageBatching: {
    enabled: true,
    maxBatchSize: 4096,
    maxWaitTime: 200,
    minMessagesPerBatch: 1
  },
  securityLevel: SecurityLevel.STANDARD,
  adaptToNetworkConditions: true,
  maintainCrossNetworkConsistency: true
};

/**
 * Network traffic statistics
 */
export interface NetworkTrafficStats {
  /**
   * Average message size in bytes
   */
  avgMessageSize: number;
  
  /**
   * Messages per second
   */
  messagesPerSecond: number;
  
  /**
   * Bytes per second
   */
  bytesPerSecond: number;
  
  /**
   * Average delay between messages (ms)
   */
  avgDelay: number;
  
  /**
   * Standard deviation of message sizes
   */
  sizeStdDev: number;
  
  /**
   * Standard deviation of message delays
   */
  delayStdDev: number;
}

/**
 * Statistical fingerprint of traffic pattern
 */
export interface TrafficFingerprint {
  /**
   * Message size distribution
   */
  sizeDistribution: number[];
  
  /**
   * Message timing distribution
   */
  timingDistribution: number[];
  
  /**
   * Entropy score (0-1)
   */
  entropyScore: number;
  
  /**
   * Correlation coefficient
   */
  correlationCoefficient: number;
}

/**
 * Network integration class for traffic normalization
 */
export class NetworkIntegration {
  private options: NetworkIntegrationOptions;
  private trafficNormalizer: TrafficNormalizer;
  private paddingGenerator: PaddingGenerator;
  private trafficPatternGenerator: TrafficPatternGenerator;
  private messageBatches: Map<string, { 
    messages: Uint8Array[],
    timeout: NodeJS.Timeout | null,
    totalSize: number,
    createdAt: number
  }> = new Map();
  private messageStats: {
    sizes: number[],
    delays: number[],
    timestamps: number[],
    count: number
  } = {
    sizes: [],
    delays: [],
    timestamps: [],
    count: 0
  };
  private lastMessageTime: number = Date.now();
  private networkConditions: Map<string, {
    latency: number,
    throughput: number,
    reliability: number
  }> = new Map();
  
  /**
   * Create a new network integration instance
   * @param options Integration options
   * @param trafficNormalizer Traffic normalizer to use
   */
  constructor(
    options: Partial<NetworkIntegrationOptions> = {},
    trafficNormalizer?: TrafficNormalizer
  ) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.trafficNormalizer = trafficNormalizer || new TrafficNormalizer({
      securityLevel: this.options.securityLevel,
      applyTimingNormalization: true,
      addPadding: true,
      fragmentMessages: this.options.securityLevel >= SecurityLevel.HIGH,
      generateCoverTraffic: this.options.securityLevel >= SecurityLevel.HIGH
    });
    this.paddingGenerator = new PaddingGenerator({
      highEntropy: this.options.securityLevel === SecurityLevel.MAXIMUM,
      pattern: 'random'
    });
    this.trafficPatternGenerator = new TrafficPatternGenerator(
      this.options.trafficPattern || TrafficPattern.HTTPS_BROWSING
    );
  }
  
  /**
   * Process a message for normalized transmission
   * @param data Message data
   * @param networkId Network identifier
   * @param securityLevel Security level
   * @returns Normalized message data
   */
  async processOutgoingMessage(
    data: Uint8Array, 
    networkId: string, 
    securityLevel?: SecurityLevel
  ): Promise<Uint8Array> {
    const effectiveSecurityLevel = securityLevel || this.options.securityLevel;
    
    // Apply padding consistent with the traffic pattern
    const patternStats = this.trafficPatternGenerator.getPatternStats();
    const paddingSize = this.calculatePaddingForPattern(
      data.length, 
      patternStats.avgBytesPerSecond, 
      patternStats.paddingRatio
    );
    
    // Generate padding
    const padding = this.paddingGenerator.generatePadding(paddingSize);
    
    // Apply padding to message
    const paddedData = new Uint8Array(data.length + padding.length + 2);
    const paddingView = new DataView(paddedData.buffer);
    paddingView.setUint16(0, padding.length, true);
    paddedData.set(data, 2);
    paddedData.set(padding, data.length + 2);
    
    // If batching is enabled, add to batch instead of sending immediately
    if (this.options.messageBatching.enabled) {
      return this.addToBatch(paddedData, networkId, effectiveSecurityLevel);
    }
    
    // Otherwise normalize and return immediately
    return this.trafficNormalizer.normalizeMessage(paddedData, effectiveSecurityLevel);
  }
  
  /**
   * Process an incoming message, extracting original content
   * @param data Normalized message data
   * @returns Original message content
   */
  async processIncomingMessage(data: Uint8Array): Promise<Uint8Array> {
    // Extract message from batch if necessary
    const messages = this.extractBatchedMessages(data);
    
    if (messages.length === 1) {
      // Single message, extract padding and return content
      return this.removePadding(messages[0]);
    } else {
      // Multiple messages, process each and combine
      const processedMessages = await Promise.all(
        messages.map(msg => this.removePadding(msg))
      );
      
      // Determine total size
      const totalSize = processedMessages.reduce(
        (total, msg) => total + msg.length, 0
      );
      
      // Combine messages
      const combined = new Uint8Array(totalSize);
      let offset = 0;
      
      for (const msg of processedMessages) {
        combined.set(msg, offset);
        offset += msg.length;
      }
      
      return combined;
    }
  }
  
  /**
   * Remove padding from a message
   * @private
   */
  private removePadding(data: Uint8Array): Uint8Array {
    if (data.length < 2) {
      return data; // No padding header
    }
    
    // Extract padding size from header
    const paddingSize = new DataView(data.buffer, data.byteOffset, 2).getUint16(0, true);
    
    // Calculate message size (total - padding - header)
    const messageSize = data.length - paddingSize - 2;
    
    if (messageSize <= 0 || messageSize + paddingSize + 2 > data.length) {
      return data; // Invalid padding information
    }
    
    // Extract the original message
    return data.slice(2, 2 + messageSize);
  }
  
  /**
   * Add a message to a batch for the specified network
   * @private
   */
  private async addToBatch(
    data: Uint8Array, 
    networkId: string, 
    securityLevel: SecurityLevel
  ): Promise<Uint8Array> {
    // Create batch if it doesn't exist
    if (!this.messageBatches.has(networkId)) {
      this.messageBatches.set(networkId, {
        messages: [],
        timeout: null,
        totalSize: 0,
        createdAt: Date.now()
      });
    }
    
    const batch = this.messageBatches.get(networkId)!;
    
    // Add message to batch
    batch.messages.push(data);
    batch.totalSize += data.length;
    
    // If this is the first message, set timeout for batch sending
    if (batch.messages.length === 1) {
      batch.timeout = setTimeout(() => {
        this.sendBatch(networkId, securityLevel).catch(error => {
          console.error(`Failed to send batch for network ${networkId}:`, error);
        });
      }, this.options.messageBatching.maxWaitTime);
    }
    
    // If batch is full, send immediately
    if (batch.totalSize >= this.options.messageBatching.maxBatchSize || 
        batch.messages.length >= this.options.messageBatching.minMessagesPerBatch * 2) {
      await this.sendBatch(networkId, securityLevel);
    }
    
    // Return the processed data (the batch will be sent asynchronously)
    return data;
  }
  
  /**
   * Send a batch of messages
   * @private
   */
  private async sendBatch(networkId: string, securityLevel: SecurityLevel): Promise<void> {
    const batch = this.messageBatches.get(networkId);
    if (!batch || batch.messages.length === 0) {
      return;
    }
    
    // Clear the timeout
    if (batch.timeout) {
      clearTimeout(batch.timeout);
      batch.timeout = null;
    }
    
    // Combine messages into a single batch with header
    const batchHeader = new Uint8Array(4); // 4-byte header
    const view = new DataView(batchHeader.buffer);
    view.setUint16(0, batch.messages.length, true); // Message count
    view.setUint16(2, 0, true); // Reserved for future use
    
    // Calculate total batch size
    const totalSize = batch.messages.reduce((sum, msg) => sum + msg.length, 0) + batchHeader.length;
    const batchData = new Uint8Array(totalSize);
    
    // Copy header
    batchData.set(batchHeader);
    
    // Copy messages
    let offset = batchHeader.length;
    for (const message of batch.messages) {
      batchData.set(message, offset);
      offset += message.length;
    }
    
    // Clear the batch
    this.messageBatches.set(networkId, {
      messages: [],
      timeout: null,
      totalSize: 0,
      createdAt: Date.now()
    });
    
    // Normalize the batch
    const normalizedBatch = await this.trafficNormalizer.normalizeMessage(batchData, securityLevel);
    
    // Update statistics
    this.updateMessageStats(normalizedBatch.length);
    
    // In a real implementation, the normalized batch would be sent to the network
    console.debug(`Sending normalized batch to network ${networkId}: ${normalizedBatch.length} bytes`);
    
    // Return the normalized batch
    return;
  }
  
  /**
   * Extract messages from a batch
   * @private
   */
  private extractBatchedMessages(batchData: Uint8Array): Uint8Array[] {
    // Check if this is a batch (minimum size: 4-byte header)
    if (batchData.length < 4) {
      return [batchData]; // Not a batch, return as is
    }
    
    // Extract batch header
    const view = new DataView(batchData.buffer, batchData.byteOffset, 4);
    const messageCount = view.getUint16(0, true);
    
    // Sanity check
    if (messageCount <= 0 || messageCount > 1000) {
      return [batchData]; // Invalid batch or not a batch
    }
    
    try {
      const messages: Uint8Array[] = [];
      let offset = 4; // Start after header
      
      for (let i = 0; i < messageCount; i++) {
        // Each message should have at least a 2-byte length header
        if (offset + 2 > batchData.length) {
          // Invalid batch structure
          return [batchData];
        }
        
        // Extract message length
        const msgLengthView = new DataView(batchData.buffer, batchData.byteOffset + offset, 2);
        const msgLength = msgLengthView.getUint16(0, true);
        
        // Sanity check
        if (msgLength <= 0 || offset + 2 + msgLength > batchData.length) {
          // Invalid message length
          return [batchData];
        }
        
        // Extract message
        const message = batchData.slice(offset + 2, offset + 2 + msgLength);
        messages.push(message);
        
        // Move offset to next message
        offset += 2 + msgLength;
      }
      
      return messages;
    } catch (error) {
      console.error('Error extracting batched messages:', error);
      return [batchData]; // On error, return original data
    }
  }
  
  /**
   * Calculate padding size based on traffic pattern
   * @private
   */
  private calculatePaddingForPattern(
    messageSize: number, 
    avgBytesPerSecond: number, 
    paddingRatio: number
  ): number {
    // Base padding calculation
    let basePadding = Math.floor(messageSize * paddingRatio);
    
    // Adjust based on security level
    if (this.options.securityLevel === SecurityLevel.MAXIMUM) {
      // Add random padding within 20-50% of message size
      basePadding += Math.floor(messageSize * (0.2 + Math.random() * 0.3));
    } else if (this.options.securityLevel === SecurityLevel.HIGH) {
      // Add random padding within 10-30% of message size
      basePadding += Math.floor(messageSize * (0.1 + Math.random() * 0.2));
    } else if (this.options.securityLevel === SecurityLevel.STANDARD) {
      // Add random padding within 5-15% of message size
      basePadding += Math.floor(messageSize * (0.05 + Math.random() * 0.1));
    } else {
      // Minimal padding for PERFORMANCE mode
      basePadding = Math.min(basePadding, 16);
    }
    
    // Ensure minimum padding (at least 1 byte)
    return Math.max(1, basePadding);
  }
  
  /**
   * Update message statistics
   * @private
   */
  private updateMessageStats(messageSize: number): void {
    const now = Date.now();
    const delay = now - this.lastMessageTime;
    
    // Update statistics
    this.messageStats.sizes.push(messageSize);
    this.messageStats.delays.push(delay);
    this.messageStats.timestamps.push(now);
    this.messageStats.count++;
    
    // Keep only last 100 messages for statistics
    if (this.messageStats.sizes.length > 100) {
      this.messageStats.sizes.shift();
      this.messageStats.delays.shift();
      this.messageStats.timestamps.shift();
    }
    
    this.lastMessageTime = now;
  }
  
  /**
   * Get current traffic statistics
   */
  getTrafficStats(): NetworkTrafficStats {
    if (this.messageStats.count === 0) {
      return {
        avgMessageSize: 0,
        messagesPerSecond: 0,
        bytesPerSecond: 0,
        avgDelay: 0,
        sizeStdDev: 0,
        delayStdDev: 0
      };
    }
    
    // Calculate basic statistics
    const avgSize = this.messageStats.sizes.reduce((sum, size) => sum + size, 0) / 
      this.messageStats.sizes.length;
      
    const avgDelay = this.messageStats.delays.reduce((sum, delay) => sum + delay, 0) / 
      this.messageStats.delays.length;
    
    // Calculate standard deviations
    const sizeVariance = this.messageStats.sizes.reduce(
      (sum, size) => sum + Math.pow(size - avgSize, 2), 0
    ) / this.messageStats.sizes.length;
    
    const delayVariance = this.messageStats.delays.reduce(
      (sum, delay) => sum + Math.pow(delay - avgDelay, 2), 0
    ) / this.messageStats.delays.length;
    
    // Calculate messages per second
    const timeRange = this.messageStats.timestamps.length > 1 ? 
      (this.messageStats.timestamps[this.messageStats.timestamps.length - 1] - 
       this.messageStats.timestamps[0]) / 1000 : 
      1;
    
    const messagesPerSecond = this.messageStats.timestamps.length / timeRange;
    const bytesPerSecond = this.messageStats.sizes.reduce((sum, size) => sum + size, 0) / timeRange;
    
    return {
      avgMessageSize: avgSize,
      messagesPerSecond,
      bytesPerSecond,
      avgDelay,
      sizeStdDev: Math.sqrt(sizeVariance),
      delayStdDev: Math.sqrt(delayVariance)
    };
  }
  
  /**
   * Analyze current traffic pattern and generate a fingerprint
   */
  analyzeTrafficPattern(): TrafficFingerprint {
    // Create size distribution buckets (0-100, 100-500, 500-1000, 1000-2000, 2000+)
    const sizeBuckets = [0, 0, 0, 0, 0];
    
    for (const size of this.messageStats.sizes) {
      if (size < 100) sizeBuckets[0]++;
      else if (size < 500) sizeBuckets[1]++;
      else if (size < 1000) sizeBuckets[2]++;
      else if (size < 2000) sizeBuckets[3]++;
      else sizeBuckets[4]++;
    }
    
    // Normalize size distribution
    const totalMessages = this.messageStats.sizes.length;
    const sizeDistribution = sizeBuckets.map(count => 
      totalMessages > 0 ? count / totalMessages : 0
    );
    
    // Create timing distribution buckets (0-50ms, 50-200ms, 200-500ms, 500-1000ms, 1000ms+)
    const timingBuckets = [0, 0, 0, 0, 0];
    
    for (const delay of this.messageStats.delays) {
      if (delay < 50) timingBuckets[0]++;
      else if (delay < 200) timingBuckets[1]++;
      else if (delay < 500) timingBuckets[2]++;
      else if (delay < 1000) timingBuckets[3]++;
      else timingBuckets[4]++;
    }
    
    // Normalize timing distribution
    const timingDistribution = timingBuckets.map(count => 
      totalMessages > 0 ? count / totalMessages : 0
    );
    
    // Calculate Shannon entropy for size distribution
    const sizeProbabilities = sizeDistribution.filter(p => p > 0);
    const sizeEntropy = -sizeProbabilities.reduce(
      (sum, p) => sum + p * Math.log2(p), 0
    );
    
    // Calculate Shannon entropy for timing distribution
    const timingProbabilities = timingDistribution.filter(p => p > 0);
    const timingEntropy = -timingProbabilities.reduce(
      (sum, p) => sum + p * Math.log2(p), 0
    );
    
    // Calculate correlation coefficient between message size and delay
    let correlation = 0;
    if (this.messageStats.sizes.length > 1) {
      const stats = this.getTrafficStats();
      
      let numerator = 0;
      for (let i = 0; i < this.messageStats.sizes.length; i++) {
        numerator += (this.messageStats.sizes[i] - stats.avgMessageSize) * 
                    (this.messageStats.delays[i] - stats.avgDelay);
      }
      
      const denominator = stats.sizeStdDev * stats.delayStdDev * this.messageStats.sizes.length;
      correlation = denominator !== 0 ? numerator / denominator : 0;
    }
    
    // Combine entropies and normalize to 0-1 scale
    // Max entropy for 5 buckets is log2(5) ≈ 2.32
    const maxEntropy = Math.log2(5);
    const entropyScore = (sizeEntropy + timingEntropy) / (2 * maxEntropy);
    
    return {
      sizeDistribution,
      timingDistribution,
      entropyScore,
      correlationCoefficient: correlation
    };
  }
  
  /**
   * Update network integration options
   */
  updateOptions(options: Partial<NetworkIntegrationOptions>): void {
    this.options = { ...this.options, ...options };
    
    // Update traffic normalizer options
    this.trafficNormalizer.updateOptions({
      securityLevel: this.options.securityLevel,
      applyTimingNormalization: true,
      addPadding: true,
      fragmentMessages: this.options.securityLevel >= SecurityLevel.HIGH,
      generateCoverTraffic: this.options.securityLevel >= SecurityLevel.HIGH
    });
  }
  
  /**
   * Update observed network conditions for a specific network
   */
  updateNetworkConditions(
    networkId: string, 
    latency: number, 
    throughput: number, 
    reliability: number
  ): void {
    this.networkConditions.set(networkId, {
      latency,
      throughput,
      reliability
    });
    
    // Adapt to network conditions if enabled
    if (this.options.adaptToNetworkConditions) {
      this.adaptToNetworkConditions(networkId);
    }
  }
  
  /**
   * Adapt to current network conditions
   * @private
   */
  private adaptToNetworkConditions(networkId: string): void {
    const conditions = this.networkConditions.get(networkId);
    if (!conditions) return;
    
    // Adjust batching parameters based on network conditions
    const newBatchingOptions: MessageBatchingOptions = { ...this.options.messageBatching };
    
    // Adjust batch size based on throughput
    if (conditions.throughput < 500) { // Low throughput (<500 kbps)
      newBatchingOptions.maxBatchSize = 1024; // Smaller batches
    } else if (conditions.throughput > 5000) { // High throughput (>5 Mbps)
      newBatchingOptions.maxBatchSize = 8192; // Larger batches
    }
    
    // Adjust wait time based on latency
    if (conditions.latency > 200) { // High latency
      newBatchingOptions.maxWaitTime = 400; // Longer wait time
    } else if (conditions.latency < 50) { // Low latency
      newBatchingOptions.maxWaitTime = 100; // Shorter wait time
    }
    
    // Update options
    this.updateOptions({
      messageBatching: newBatchingOptions
    });
  }
  
  /**
   * Dispose of resources
   */
  dispose(): void {
    // Clear all batches and their timeouts
    for (const [networkId, batch] of this.messageBatches.entries()) {
      if (batch.timeout) {
        clearTimeout(batch.timeout);
      }
    }
    this.messageBatches.clear();
    
    // Reset statistics
    this.messageStats = {
      sizes: [],
      delays: [],
      timestamps: [],
      count: 0
    };
  }
} 