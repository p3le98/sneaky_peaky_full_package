/**
 * @fileoverview Metadata obfuscation system implementing RFC 9221 padding
 * and traffic splitting across Tor circuits for secure chat communications
 */

import { MarkovChain } from './markov-chain';
import { MessageSplitter } from './message-splitter';
import { PaddingGenerator } from './padding-generator';
import { CostCalculator } from './cost-calculator';
import { TorCircuit } from './tor-circuit';
import { TLSFingerprint } from './tls-fingerprint';

interface ObfuscatorOptions {
  minCircuits?: number;
  maxCircuits?: number;
  paddingDistribution?: 'uniform' | 'exponential' | 'gaussian';
  syntheticTrafficDuration?: number;
  keepAliveInterval?: number;
}

interface ObfuscationResult {
  messageId: string;
  circuits: string[];
  stats: {
    cpu: number;
    bandwidth: number;
    memory: number;
  };
}

/**
 * Defines message importance levels that determine circuit usage
 */
export type MessageImportance = 'critical' | 'standard' | 'low';

/**
 * Circuit configuration per importance tier
 */
interface ImportanceTier {
  minCircuits: number;
  maxCircuits: number;
  paddingRatio: number; // 0-1, percentage of extra padding to add
}

interface CircuitMetrics {
  latency: number;
  bandwidth: number;
  stability: number;
  batteryImpact: number;
}

interface NetworkState {
  type: 'wifi' | 'cellular' | 'ethernet';
  quality: 'excellent' | 'good' | 'fair' | 'poor';
  batteryLevel: number;
  isCharging: boolean;
}

export class MetadataObfuscator {
  private readonly minCircuits: number;
  private readonly maxCircuits: number;
  private readonly paddingDistribution: 'uniform' | 'exponential' | 'gaussian';
  private readonly syntheticTrafficDuration: number;
  private readonly keepAliveInterval: number;
  private readonly importanceTiers: Record<MessageImportance, ImportanceTier>;
  private readonly batteryThresholds = {
    low: 0.2,    // 20%
    medium: 0.5, // 50%
    high: 0.8    // 80%
  };

  private markovChain: MarkovChain;
  private messageSplitter: MessageSplitter;
  private paddingGenerator: PaddingGenerator;
  private costCalculator: CostCalculator;
  private circuits: TorCircuit[];
  private tlsFingerprint: TLSFingerprint;
  private networkState: NetworkState;
  private circuitMetrics: Map<string, CircuitMetrics>;

  constructor(options: ObfuscatorOptions = {}) {
    this.minCircuits = options.minCircuits || 3;
    this.maxCircuits = options.maxCircuits || 10;
    this.paddingDistribution = options.paddingDistribution || 'uniform';
    this.syntheticTrafficDuration = options.syntheticTrafficDuration || 3600000;
    this.keepAliveInterval = options.keepAliveInterval || 60000;

    // Define tiered protection levels
    this.importanceTiers = {
      critical: {
        minCircuits: 3,
        maxCircuits: 5,
        paddingRatio: 1.0 // Full padding
      },
      standard: {
        minCircuits: 2,
        maxCircuits: 3,
        paddingRatio: 0.5 // Medium padding
      },
      low: {
        minCircuits: 1,
        maxCircuits: 2,
        paddingRatio: 0.2 // Minimal padding
      }
    };

    this.markovChain = new MarkovChain();
    this.messageSplitter = new MessageSplitter();
    this.paddingGenerator = new PaddingGenerator({
      distribution: this.paddingDistribution
    });
    this.costCalculator = new CostCalculator();
    this.circuits = [];
    this.tlsFingerprint = new TLSFingerprint();

    this.networkState = {
      type: 'wifi',
      quality: 'good',
      batteryLevel: 1.0,
      isCharging: false
    };

    this.circuitMetrics = new Map();
    this.initializeNetworkMonitoring();
  }

  private initializeNetworkMonitoring(): void {
    // Monitor network changes
    window.addEventListener('online', () => this.updateNetworkState());
    window.addEventListener('offline', () => this.updateNetworkState());
    
    // Monitor battery status
    if ('getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        this.updateBatteryState(battery);
        battery.addEventListener('levelchange', () => this.updateBatteryState(battery));
        battery.addEventListener('chargingchange', () => this.updateBatteryState(battery));
      });
    }
  }

  private updateNetworkState(): void {
    const connection = (navigator as any).connection;
    if (connection) {
      this.networkState = {
        type: connection.type,
        quality: this.getNetworkQuality(connection),
        batteryLevel: this.networkState.batteryLevel,
        isCharging: this.networkState.isCharging
      };
    }
  }

  private updateBatteryState(battery: any): void {
    this.networkState.batteryLevel = battery.level;
    this.networkState.isCharging = battery.charging;
  }

  private getNetworkQuality(connection: any): 'excellent' | 'good' | 'fair' | 'poor' {
    if (connection.effectiveType === '4g' || connection.effectiveType === '5g') {
      return 'excellent';
    } else if (connection.effectiveType === '3g') {
      return 'good';
    } else if (connection.effectiveType === '2g') {
      return 'fair';
    }
    return 'poor';
  }

  private calculateOptimalCircuits(importance: MessageImportance): number {
    const tier = this.importanceTiers[importance];
    let baseCircuits = tier.minCircuits;

    // Adjust based on network quality
    switch (this.networkState.quality) {
      case 'excellent':
        baseCircuits = Math.min(tier.maxCircuits, baseCircuits + 1);
        break;
      case 'poor':
        baseCircuits = Math.max(tier.minCircuits, baseCircuits - 1);
        break;
    }

    // Adjust based on battery level
    if (!this.networkState.isCharging) {
      if (this.networkState.batteryLevel < this.batteryThresholds.low) {
        baseCircuits = Math.max(1, baseCircuits - 1);
      } else if (this.networkState.batteryLevel < this.batteryThresholds.medium) {
        baseCircuits = Math.max(tier.minCircuits, baseCircuits - 1);
      }
    }

    return baseCircuits;
  }

  /**
   * Initialize the obfuscation system
   */
  public async initialize(): Promise<void> {
    // Initialize Tor circuits (use max possible for any importance level)
    const maxPossibleCircuits = this.importanceTiers.critical.maxCircuits;
    
    for (let i = 0; i < maxPossibleCircuits; i++) {
      const circuit = new TorCircuit({
        keepAlive: true,
        keepAliveInterval: this.keepAliveInterval
      });
      await circuit.initialize([`node-${i}`]); // Placeholder node IDs
      this.circuits.push(circuit);
    }

    // Initialize message splitter with circuits
    this.messageSplitter.initialize(this.circuits);

    // Start synthetic traffic generation
    this.markovChain.generateTraffic(this.syntheticTrafficDuration);
  }

  /**
   * Obfuscate message metadata and distribute across circuits
   * @param message - Message to obfuscate
   * @param importance - Message importance level determining protection strength
   * @returns Obfuscation result with statistics
   */
  public async obfuscateMessage(
    message: Uint8Array,
    importance: MessageImportance = 'standard'
  ): Promise<ObfuscationResult> {
    const messageId = `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    this.costCalculator.startTracking(messageId);

    // Calculate optimal circuit count based on current conditions
    const optimalCircuits = this.calculateOptimalCircuits(importance);
    
    // Select circuits based on metrics
    const selectedCircuits = this.selectOptimalCircuits(optimalCircuits);
    
    // Configure message splitter with selected circuits
    this.messageSplitter.setActiveCircuits(selectedCircuits);
    
    // Record initial CPU usage
    this.costCalculator.recordCost(messageId, {
      cpu: process.cpuUsage().user,
      bandwidth: 0,
      memory: process.memoryUsage().heapUsed,
      timestamp: Date.now()
    });

    // Add padding to message based on tier padding ratio
    const paddedMessage = this.paddingGenerator.addPadding(
      message,
      message.length * this.importanceTiers[importance].paddingRatio
    );
    
    this.costCalculator.updateMetrics(messageId, {
      size: paddedMessage.length,
      padding: paddedMessage.length - message.length,
      importance: importance
    });

    // Split and distribute message
    await this.messageSplitter.splitAndDistribute(paddedMessage, messageId);
    const metrics = this.messageSplitter.getTransferStatus(messageId);
    
    this.costCalculator.updateMetrics(messageId, {
      chunks: metrics.total,
      circuits: metrics.sent,
      circuitCount: selectedCircuits.length
    });

    // Record final resource usage
    const finalCost = this.costCalculator.calculateTotalCost(messageId);

    return {
      messageId,
      circuits: selectedCircuits.map(circuit => circuit.getInfo().circuitId),
      stats: {
        cpu: finalCost.cpu,
        bandwidth: finalCost.bandwidth,
        memory: finalCost.memory
      }
    };
  }

  private selectOptimalCircuits(count: number): TorCircuit[] {
    // Sort circuits by metrics
    const sortedCircuits = [...this.circuits].sort((a, b) => {
      const metricsA = this.circuitMetrics.get(a.getInfo().circuitId) || {
        latency: Infinity,
        bandwidth: 0,
        stability: 0,
        batteryImpact: 1
      };
      const metricsB = this.circuitMetrics.get(b.getInfo().circuitId) || {
        latency: Infinity,
        bandwidth: 0,
        stability: 0,
        batteryImpact: 1
      };

      // Weight metrics based on current conditions
      const scoreA = this.calculateCircuitScore(metricsA);
      const scoreB = this.calculateCircuitScore(metricsB);

      return scoreB - scoreA;
    });

    return sortedCircuits.slice(0, count);
  }

  private calculateCircuitScore(metrics: CircuitMetrics): number {
    let score = 0;

    // Weight based on network quality
    switch (this.networkState.quality) {
      case 'excellent':
        score += metrics.bandwidth * 0.4 + metrics.latency * 0.3 + metrics.stability * 0.3;
        break;
      case 'good':
        score += metrics.bandwidth * 0.3 + metrics.latency * 0.4 + metrics.stability * 0.3;
        break;
      case 'fair':
        score += metrics.bandwidth * 0.2 + metrics.latency * 0.5 + metrics.stability * 0.3;
        break;
      case 'poor':
        score += metrics.bandwidth * 0.1 + metrics.latency * 0.6 + metrics.stability * 0.3;
        break;
    }

    // Adjust for battery level if not charging
    if (!this.networkState.isCharging) {
      score *= (1 - metrics.batteryImpact * (1 - this.networkState.batteryLevel));
    }

    return score;
  }

  /**
   * Reconstruct message from distributed chunks
   * @param messageId - Message identifier
   * @returns Reconstructed message
   */
  public async reconstructMessage(messageId: string): Promise<Uint8Array> {
    const paddedMessage = await this.messageSplitter.reconstructMessage(messageId);
    const metrics = this.messageSplitter.getTransferStatus(messageId);
    
    // Remove padding
    const originalMessage = this.paddingGenerator.removePadding(
      paddedMessage,
      paddedMessage.length - metrics.total
    );

    return originalMessage;
  }

  /**
   * Get system statistics
   * @returns System-wide statistics
   */
  public getStats(): {
    circuits: number;
    activeTransfers: number;
    averageCosts: {
      cpu: number;
      bandwidth: number;
      memory: number;
    };
  } {
    return {
      circuits: this.circuits.length,
      activeTransfers: this.messageSplitter.getTransferStatus('').total,
      averageCosts: this.costCalculator.calculateAverageCosts()
    };
  }

  /**
   * Clean up resources
   */
  public async cleanup(): Promise<void> {
    // Stop synthetic traffic
    this.markovChain.stopGeneration();

    // Close all circuits
    await Promise.all(this.circuits.map(circuit => circuit.close()));

    // Clear cost tracking
    this.costCalculator.reset();
  }
} 