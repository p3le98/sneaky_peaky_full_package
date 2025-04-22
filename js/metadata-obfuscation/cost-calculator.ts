/**
 * @fileoverview Cost calculator for tracking CPU and bandwidth usage
 * Implements per-message resource consumption tracking
 */

interface ResourceCost {
  cpu: number;
  bandwidth: number;
  memory: number;
  timestamp: number;
}

interface MessageMetrics {
  size: number;
  padding: number;
  chunks: number;
  circuits: number;
  circuitCount?: number;
  importance?: string;
}

export class CostCalculator {
  private costs: Map<string, ResourceCost[]>;
  private messageMetrics: Map<string, MessageMetrics>;
  private startTime: number;

  constructor() {
    this.costs = new Map();
    this.messageMetrics = new Map();
    this.startTime = Date.now();
  }

  /**
   * Start tracking costs for a message
   * @param messageId - Unique message identifier
   */
  public startTracking(messageId: string): void {
    if (this.costs.has(messageId)) {
      throw new Error(`Already tracking costs for message ${messageId}`);
    }

    this.costs.set(messageId, []);
    this.messageMetrics.set(messageId, {
      size: 0,
      chunks: 0,
      circuits: 0,
      padding: 0
    });
  }

  /**
   * Record resource usage for a message
   * @param messageId - Message identifier
   * @param cost - Resource cost metrics
   */
  public recordCost(messageId: string, cost: ResourceCost): void {
    const costs = this.costs.get(messageId);
    if (!costs) {
      throw new Error(`No cost tracking for message ${messageId}`);
    }

    costs.push({
      ...cost,
      timestamp: Date.now() - this.startTime
    });
  }

  /**
   * Update message metrics
   * @param messageId - Message identifier
   * @param metrics - Updated metrics
   */
  public updateMetrics(
    messageId: string,
    metrics: Partial<MessageMetrics>
  ): void {
    const currentMetrics = this.messageMetrics.get(messageId);
    if (!currentMetrics) {
      throw new Error(`No metrics for message ${messageId}`);
    }

    this.messageMetrics.set(messageId, {
      ...currentMetrics,
      ...metrics
    });
  }

  /**
   * Calculate total resource usage for a message
   * @param messageId - Message identifier
   * @returns Aggregated resource costs
   */
  public calculateTotalCost(messageId: string): ResourceCost {
    const costs = this.costs.get(messageId);
    if (!costs || costs.length === 0) {
      throw new Error(`No cost data for message ${messageId}`);
    }

    return costs.reduce(
      (total, cost) => ({
        cpu: total.cpu + cost.cpu,
        bandwidth: total.bandwidth + cost.bandwidth,
        memory: total.memory + cost.memory,
        timestamp: cost.timestamp
      }),
      { cpu: 0, bandwidth: 0, memory: 0, timestamp: 0 }
    );
  }

  /**
   * Get message metrics
   * @param messageId - Message identifier
   * @returns Message metrics
   */
  public getMetrics(messageId: string): MessageMetrics {
    const metrics = this.messageMetrics.get(messageId);
    if (!metrics) {
      throw new Error(`No metrics for message ${messageId}`);
    }
    return metrics;
  }

  /**
   * Get cost history for a message
   * @param messageId - Message identifier
   * @returns Array of resource costs over time
   */
  public getCostHistory(messageId: string): ResourceCost[] {
    const costs = this.costs.get(messageId);
    if (!costs) {
      throw new Error(`No cost history for message ${messageId}`);
    }
    return costs;
  }

  /**
   * Calculate average resource usage across all messages
   * @returns Average resource costs
   */
  public calculateAverageCosts(): ResourceCost {
    const messageCount = this.costs.size;
    if (messageCount === 0) {
      throw new Error('No cost data available');
    }

    const totals = Array.from(this.costs.values()).reduce(
      (sum, costs) => {
        const total = costs.reduce(
          (msgTotal, cost) => ({
            cpu: msgTotal.cpu + cost.cpu,
            bandwidth: msgTotal.bandwidth + cost.bandwidth,
            memory: msgTotal.memory + cost.memory,
            timestamp: Math.max(msgTotal.timestamp, cost.timestamp)
          }),
          { cpu: 0, bandwidth: 0, memory: 0, timestamp: 0 }
        );

        return {
          cpu: sum.cpu + total.cpu,
          bandwidth: sum.bandwidth + total.bandwidth,
          memory: sum.memory + total.memory,
          timestamp: Math.max(sum.timestamp, total.timestamp)
        };
      },
      { cpu: 0, bandwidth: 0, memory: 0, timestamp: 0 }
    );

    return {
      cpu: totals.cpu / messageCount,
      bandwidth: totals.bandwidth / messageCount,
      memory: totals.memory / messageCount,
      timestamp: totals.timestamp
    };
  }

  /**
   * Clear cost tracking for a message
   * @param messageId - Message identifier
   */
  public clearTracking(messageId: string): void {
    this.costs.delete(messageId);
    this.messageMetrics.delete(messageId);
  }

  /**
   * Reset all cost tracking
   */
  public reset(): void {
    this.costs.clear();
    this.messageMetrics.clear();
    this.startTime = Date.now();
  }
} 