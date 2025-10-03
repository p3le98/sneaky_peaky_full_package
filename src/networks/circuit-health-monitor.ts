/**
 * @file circuit-health-monitor.ts
 * @description Implements monitoring of circuit health for the multi-layered distribution network
 * 
 * This component monitors the health of circuits in the mixnet router
 * and helps identify problematic circuits.
 */

import { EventEmitter } from 'events';
import { HybridMixnetRouter, MixnetCircuit, MixnetNetworkType } from '../routing/hybrid-mixnet-router';
import { SecurityLevel } from '../routing/smart-routing-manager';

/**
 * Circuit health metrics
 */
export interface CircuitHealthMetrics {
  circuitId: string;
  networkType: MixnetNetworkType;
  securityLevel: SecurityLevel;
  latency: number;
  throughput: number;
  reliability: number;
  errorRate: number;
  lastUsed: number;
  stability: number;
  score: number;
}

/**
 * Thresholds for circuit health metrics
 */
interface HealthThresholds {
  maxLatency: number;
  minThroughput: number;
  minReliability: number;
  maxErrorRate: number;
  maxAge: number;
  minStability: number;
}

/**
 * Default thresholds for circuit health
 */
const DEFAULT_THRESHOLDS: HealthThresholds = {
  maxLatency: 5000, // 5 seconds
  minThroughput: 5000, // 5 KB/s
  minReliability: 0.9, // 90%
  maxErrorRate: 0.1, // 10%
  maxAge: 3600000, // 1 hour
  minStability: 0.8 // 80%
};

/**
 * Circuit Health Monitor
 * 
 * This class monitors the health of circuits in the mixnet router
 * and helps identify and respond to problematic circuits.
 */
export class CircuitHealthMonitor extends EventEmitter {
  private mixnetRouter: HybridMixnetRouter;
  private circuitMetrics: Map<string, CircuitHealthMetrics> = new Map();
  private thresholds: HealthThresholds;
  private monitorInterval: NodeJS.Timeout | null = null;
  private isInitialized: boolean = false;
  
  /**
   * Create a new Circuit Health Monitor
   * @param mixnetRouter The mixnet router to monitor
   * @param thresholds Custom thresholds for circuit health
   */
  constructor(
    mixnetRouter: HybridMixnetRouter,
    thresholds: Partial<HealthThresholds> = {}
  ) {
    super();
    this.mixnetRouter = mixnetRouter;
    this.thresholds = { ...DEFAULT_THRESHOLDS, ...thresholds };
  }
  
  /**
   * Initialize the health monitor
   */
  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      return true;
    }
    
    try {
      // Subscribe to circuit events
      this.mixnetRouter.on('circuit-created', (circuit: MixnetCircuit) => {
        this.handleCircuitCreated(circuit);
      });
      
      this.mixnetRouter.on('circuit-destroyed', (circuitId: string) => {
        this.handleCircuitDestroyed(circuitId);
      });
      
      // Start the monitoring interval
      this.startMonitoring();
      
      this.isInitialized = true;
      return true;
    } catch (error) {
      console.error('Failed to initialize circuit health monitor:', error);
      return false;
    }
  }
  
  /**
   * Start monitoring circuits
   */
  startMonitoring(): void {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
    }
    
    // Check circuit health every 30 seconds
    this.monitorInterval = setInterval(() => {
      this.checkCircuitHealth();
    }, 30000);
    
    // Initial health check
    this.checkCircuitHealth();
  }
  
  /**
   * Stop monitoring circuits
   */
  stopMonitoring(): void {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
      this.monitorInterval = null;
    }
  }
  
  /**
   * Get the best circuit for a specific network type and security level
   */
  getBestCircuit(
    networkType: MixnetNetworkType,
    securityLevel: SecurityLevel
  ): MixnetCircuit | null {
    // Get circuits from the mixnet router
    const circuits = this.mixnetRouter.getCircuits();
    
    // Filter circuits by network type and security level
    const matchingCircuits = circuits.filter(circuit => 
      (networkType === MixnetNetworkType.HYBRID || 
       circuit.layers.entry.network === networkType) &&
      circuit.securityLevel === securityLevel &&
      circuit.isHealthy
    );
    
    if (matchingCircuits.length === 0) {
      return null;
    }
    
    // Get health metrics for matching circuits
    const circuitsWithMetrics = matchingCircuits
      .map(circuit => {
        const metrics = this.circuitMetrics.get(circuit.id);
        return { circuit, metrics };
      })
      .filter(item => item.metrics !== undefined);
    
    if (circuitsWithMetrics.length === 0) {
      // If no metrics available, just return the first healthy circuit
      return matchingCircuits[0];
    }
    
    // Sort by health score (higher is better)
    circuitsWithMetrics.sort((a, b) => {
      return (b.metrics?.score || 0) - (a.metrics?.score || 0);
    });
    
    return circuitsWithMetrics[0].circuit;
  }
  
  /**
   * Check the health of all circuits
   */
  private checkCircuitHealth(): void {
    const circuits = this.mixnetRouter.getCircuits();
    const now = Date.now();
    
    for (const circuit of circuits) {
      // Calculate health metrics
      const metrics = this.calculateHealthMetrics(circuit, now);
      
      // Store updated metrics
      this.circuitMetrics.set(circuit.id, metrics);
      
      // Check if circuit is unhealthy
      if (metrics.score < 0.5) {
        this.handleUnhealthyCircuit(circuit.id, metrics);
      }
    }
    
    // Clean up metrics for circuits that no longer exist
    for (const circuitId of this.circuitMetrics.keys()) {
      if (!circuits.some(c => c.id === circuitId)) {
        this.circuitMetrics.delete(circuitId);
      }
    }
  }
  
  /**
   * Calculate health metrics for a circuit
   */
  private calculateHealthMetrics(
    circuit: MixnetCircuit,
    now: number
  ): CircuitHealthMetrics {
    // Get existing metrics or create default
    const existingMetrics = this.circuitMetrics.get(circuit.id);
    
    // Age of the circuit
    const age = now - circuit.createdAt;
    
    // Basic usage metrics
    const messageCount = circuit.messageCount;
    const bytesSent = circuit.bytesSent;
    const bytesReceived = circuit.bytesReceived;
    
    // Calculate latency (simplified - in a real implementation would measure actual latency)
    const latency = existingMetrics?.latency || 1000; // Default 1 second
    
    // Calculate throughput (bytes per second)
    const throughput = (age > 0) ? (bytesSent + bytesReceived) / (age / 1000) : 0;
    
    // Calculate reliability (simplified)
    const reliability = circuit.isHealthy ? 1.0 : 0.5;
    
    // Error rate (simplified)
    const errorRate = existingMetrics?.errorRate || 0;
    
    // Stability (how consistently the circuit has been performing)
    const stability = existingMetrics?.stability || 1.0;
    
    // Calculate overall health score
    const score = this.calculateHealthScore({
      latency,
      throughput,
      reliability,
      errorRate,
      age,
      stability
    });
    
    return {
      circuitId: circuit.id,
      networkType: circuit.layers.entry.network,
      securityLevel: circuit.securityLevel,
      latency,
      throughput,
      reliability,
      errorRate,
      lastUsed: now,
      stability,
      score
    };
  }
  
  /**
   * Calculate a health score from metrics
   */
  private calculateHealthScore(metrics: {
    latency: number;
    throughput: number;
    reliability: number;
    errorRate: number;
    age: number;
    stability: number;
  }): number {
    // Normalize metrics to a 0-1 scale where 1 is better
    const latencyScore = Math.max(0, 1 - (metrics.latency / this.thresholds.maxLatency));
    const throughputScore = Math.min(1, metrics.throughput / this.thresholds.minThroughput);
    const reliabilityScore = metrics.reliability;
    const errorScore = 1 - metrics.errorRate;
    const ageScore = Math.max(0, 1 - (metrics.age / this.thresholds.maxAge));
    const stabilityScore = metrics.stability;
    
    // Weighted average (customize weights based on importance)
    const weightedScore = (
      (latencyScore * 0.2) +
      (throughputScore * 0.1) +
      (reliabilityScore * 0.3) +
      (errorScore * 0.2) +
      (ageScore * 0.1) +
      (stabilityScore * 0.1)
    );
    
    return weightedScore;
  }
  
  /**
   * Handle a newly created circuit
   */
  private handleCircuitCreated(circuit: MixnetCircuit): void {
    // Initialize metrics for the new circuit
    const now = Date.now();
    
    this.circuitMetrics.set(circuit.id, {
      circuitId: circuit.id,
      networkType: circuit.layers.entry.network,
      securityLevel: circuit.securityLevel,
      latency: 1000, // Default 1 second
      throughput: 0,
      reliability: 1.0,
      errorRate: 0,
      lastUsed: now,
      stability: 1.0,
      score: 0.8 // Start with a good score for new circuits
    });
  }
  
  /**
   * Handle a circuit being destroyed
   */
  private handleCircuitDestroyed(circuitId: string): void {
    // Remove metrics for the destroyed circuit
    this.circuitMetrics.delete(circuitId);
  }
  
  /**
   * Handle an unhealthy circuit
   */
  private handleUnhealthyCircuit(circuitId: string, metrics: CircuitHealthMetrics): void {
    // Determine the reason for poor health
    let issue = 'unknown_issue';
    
    if (metrics.latency > this.thresholds.maxLatency) {
      issue = 'high_latency';
    } else if (metrics.throughput < this.thresholds.minThroughput) {
      issue = 'low_throughput';
    } else if (metrics.reliability < this.thresholds.minReliability) {
      issue = 'low_reliability';
    } else if (metrics.errorRate > this.thresholds.maxErrorRate) {
      issue = 'high_error_rate';
    } else if (metrics.stability < this.thresholds.minStability) {
      issue = 'low_stability';
    }
    
    // Emit an alert about the unhealthy circuit
    this.emit('circuit-health-alert', circuitId, issue);
  }
  
  /**
   * Update error metrics for a circuit
   */
  recordCircuitError(circuitId: string, error: Error): void {
    const metrics = this.circuitMetrics.get(circuitId);
    if (!metrics) {
      return;
    }
    
    // Increase error rate
    metrics.errorRate = Math.min(1.0, metrics.errorRate + 0.1);
    
    // Decrease reliability
    metrics.reliability = Math.max(0, metrics.reliability - 0.1);
    
    // Decrease stability
    metrics.stability = Math.max(0, metrics.stability - 0.05);
    
    // Recalculate score
    metrics.score = this.calculateHealthScore({
      latency: metrics.latency,
      throughput: metrics.throughput,
      reliability: metrics.reliability,
      errorRate: metrics.errorRate,
      age: Date.now() - metrics.lastUsed,
      stability: metrics.stability
    });
    
    // Update metrics
    this.circuitMetrics.set(circuitId, metrics);
    
    // Check if the circuit is now unhealthy
    if (metrics.score < 0.5) {
      this.handleUnhealthyCircuit(circuitId, metrics);
    }
  }
  
  /**
   * Record a successful message through a circuit
   */
  recordCircuitSuccess(circuitId: string, bytesSent: number, latency: number): void {
    const metrics = this.circuitMetrics.get(circuitId);
    if (!metrics) {
      return;
    }
    
    // Update metrics based on successful transmission
    metrics.latency = (metrics.latency * 0.9) + (latency * 0.1); // Weighted average
    metrics.errorRate = Math.max(0, metrics.errorRate - 0.01);
    metrics.reliability = Math.min(1.0, metrics.reliability + 0.01);
    metrics.lastUsed = Date.now();
    
    // Update score
    metrics.score = this.calculateHealthScore({
      latency: metrics.latency,
      throughput: metrics.throughput,
      reliability: metrics.reliability,
      errorRate: metrics.errorRate,
      age: Date.now() - metrics.lastUsed,
      stability: metrics.stability
    });
    
    // Update metrics
    this.circuitMetrics.set(circuitId, metrics);
  }
  
  /**
   * Get health metrics for a specific circuit
   */
  getCircuitMetrics(circuitId: string): CircuitHealthMetrics | null {
    return this.circuitMetrics.get(circuitId) || null;
  }
  
  /**
   * Get health metrics for all circuits
   */
  getAllCircuitMetrics(): CircuitHealthMetrics[] {
    return Array.from(this.circuitMetrics.values());
  }
} 