/**
 * @file multi-path-telemetry.ts
 * @description Implements telemetry for monitoring multi-path routing performance
 *
 * Privacy-by-design: All metrics are aggregate per path, never per user or message.
 * Packet loss and jitter are tracked only at the path level.
 */

import { EventEmitter } from 'events';
import { BsiAuditor, AuditOperationType } from '../audit/bsi';

/**
 * Interface for path performance metrics
 */
interface PathMetrics {
  latency: number;
  bandwidth: number;
  packetLoss: number;
  jitter: number;
  timestamp: number;
}

/**
 * Interface for aggregated routing statistics
 */
interface RoutingStats {
  totalMessages: number;
  successfulDeliveries: number;
  failedDeliveries: number;
  averageLatency: number;
  averageBandwidth: number;
  averagePacketLoss: number;
  averageJitter: number;
  lastUpdated: number;
}

/**
 * Internal structure for tracking packet loss and jitter per path
 */
interface PathAggregate {
  sent: number;
  received: number;
  latencies: number[];
}

/**
 * Telemetry implementation for monitoring multi-path routing
 */
export class MultiPathTelemetry extends EventEmitter {
  private auditor: BsiAuditor;
  private pathMetrics: Map<string, PathMetrics[]>;
  private routingStats: RoutingStats;
  private readonly maxMetricsHistory: number = 1000;
  private readonly metricsRetentionPeriod: number = 24 * 60 * 60 * 1000; // 24 hours
  // Aggregate counters for packet loss and jitter
  private pathAggregates: Map<string, PathAggregate> = new Map();
  private readonly maxLatencyWindow: number = 20;

  constructor() {
    super();
    this.auditor = new BsiAuditor();
    this.pathMetrics = new Map();
    this.routingStats = this.initializeRoutingStats();
  }

  /**
   * Record metrics for a specific path
   *
   * @param pathId Unique identifier for the path
   * @param metrics Performance metrics for the path
   * @param delivered Whether the packet was successfully delivered (default: true)
   */
  async recordPathMetrics(pathId: string, metrics: PathMetrics, delivered: boolean = true): Promise<void> {
    try {
      // Get existing metrics for the path
      const existingMetrics = this.pathMetrics.get(pathId) || [];
      // Add new metrics
      existingMetrics.push(metrics);
      // Trim old metrics
      const trimmedMetrics = this.trimMetricsHistory(existingMetrics);
      // Update metrics map
      this.pathMetrics.set(pathId, trimmedMetrics);

      // Update aggregate counters
      let agg = this.pathAggregates.get(pathId);
      if (!agg) {
        agg = { sent: 0, received: 0, latencies: [] };
        this.pathAggregates.set(pathId, agg);
      }
      agg.sent++;
      if (delivered) {
        agg.received++;
        agg.latencies.push(metrics.latency);
        if (agg.latencies.length > this.maxLatencyWindow) {
          agg.latencies.shift();
        }
      }

      // Update routing stats
      this.updateRoutingStats();

      // Log operation
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'multi-path-telemetry',
        'metrics-recorded',
        {
          pathId,
          metrics,
          delivered
        },
        undefined // No correlation ID
      );

      // Emit metrics update event
      this.emit('metrics-updated', {
        pathId,
        metrics,
        stats: this.routingStats
      });
    } catch (error) {
      // Log error
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'multi-path-telemetry',
        'metrics-error',
        { error: error instanceof Error ? error.message : String(error) },
        undefined // No correlation ID
      );

      throw error;
    }
  }

  /**
   * Get current metrics for a specific path
   *
   * @param pathId Unique identifier for the path
   */
  getPathMetrics(pathId: string): PathMetrics[] {
    return this.pathMetrics.get(pathId) || [];
  }

  /**
   * Get current routing statistics
   */
  getRoutingStats(): RoutingStats {
    return this.routingStats;
  }

  /**
   * Get the best performing path based on current metrics
   */
  getBestPath(): string | null {
    let bestPath: string | null = null;
    let bestScore = -Infinity;

    for (const [pathId, metrics] of this.pathMetrics.entries()) {
      if (metrics.length === 0) continue;

      const latestMetrics = metrics[metrics.length - 1];
      const score = this.calculatePathScore(latestMetrics);

      if (score > bestScore) {
        bestScore = score;
        bestPath = pathId;
      }
    }

    return bestPath;
  }

  /**
   * Initialize routing statistics
   */
  private initializeRoutingStats(): RoutingStats {
    return {
      totalMessages: 0,
      successfulDeliveries: 0,
      failedDeliveries: 0,
      averageLatency: 0,
      averageBandwidth: 0,
      averagePacketLoss: 0,
      averageJitter: 0,
      lastUpdated: Date.now()
    };
  }

  /**
   * Trim metrics history to respect retention period and max history
   */
  private trimMetricsHistory(metrics: PathMetrics[]): PathMetrics[] {
    const now = Date.now();
    // Filter out old metrics
    const recentMetrics = metrics.filter(
      metric => now - metric.timestamp <= this.metricsRetentionPeriod
    );
    // Trim to max history if needed
    if (recentMetrics.length > this.maxMetricsHistory) {
      return recentMetrics.slice(-this.maxMetricsHistory);
    }
    return recentMetrics;
  }

  /**
   * Update routing statistics based on current metrics
   */
  private updateRoutingStats(): void {
    let totalLatency = 0;
    let totalBandwidth = 0;
    let totalPacketLoss = 0;
    let totalJitter = 0;
    let metricCount = 0;
    let totalMessages = 0;
    let successfulDeliveries = 0;
    let failedDeliveries = 0;

    // Aggregate metrics from all paths
    for (const [pathId, metrics] of this.pathMetrics.entries()) {
      for (const metric of metrics) {
        totalLatency += metric.latency;
        totalBandwidth += metric.bandwidth;
        totalPacketLoss += metric.packetLoss;
        totalJitter += metric.jitter;
        metricCount++;
      }
      // Use aggregate counters for packet loss and jitter
      const agg = this.pathAggregates.get(pathId);
      if (agg) {
        totalMessages += agg.sent;
        successfulDeliveries += agg.received;
        failedDeliveries += agg.sent - agg.received;
        // Calculate jitter for this path
        if (agg.latencies.length > 1) {
          let sumJitter = 0;
          for (let i = 1; i < agg.latencies.length; i++) {
            sumJitter += Math.abs(agg.latencies[i] - agg.latencies[i - 1]);
          }
          totalJitter += sumJitter / (agg.latencies.length - 1);
        }
      }
    }

    // Update averages if we have metrics
    if (metricCount > 0) {
      this.routingStats.averageLatency = totalLatency / metricCount;
      this.routingStats.averageBandwidth = totalBandwidth / metricCount;
      this.routingStats.averagePacketLoss = totalMessages > 0 ? 1 - (successfulDeliveries / totalMessages) : 0;
      this.routingStats.averageJitter = metricCount > 0 ? totalJitter / metricCount : 0;
    }
    this.routingStats.totalMessages = totalMessages;
    this.routingStats.successfulDeliveries = successfulDeliveries;
    this.routingStats.failedDeliveries = failedDeliveries;
    this.routingStats.lastUpdated = Date.now();
  }

  /**
   * Calculate a score for a path based on its metrics
   */
  private calculatePathScore(metrics: PathMetrics): number {
    // Weight factors for different metrics
    const weights = {
      latency: 0.3,
      bandwidth: 0.3,
      packetLoss: 0.2,
      jitter: 0.2
    };

    // Normalize metrics to 0-1 range
    const normalizedLatency = Math.max(0, 1 - (metrics.latency / 1000)); // Assuming max latency of 1s
    const normalizedBandwidth = Math.min(1, metrics.bandwidth / 1000000); // Assuming max bandwidth of 1Mbps
    const normalizedPacketLoss = Math.max(0, 1 - metrics.packetLoss);
    const normalizedJitter = Math.max(0, 1 - (metrics.jitter / 100)); // Assuming max jitter of 100ms

    // Calculate weighted score
    return (
      weights.latency * normalizedLatency +
      weights.bandwidth * normalizedBandwidth +
      weights.packetLoss * normalizedPacketLoss +
      weights.jitter * normalizedJitter
    );
  }
} 