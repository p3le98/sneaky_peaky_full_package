/**
 * @fileoverview Crypto Performance Monitoring
 * Tracks performance metrics for cryptographic operations
 */

import { CryptoLogger, LogLevel } from './logging';

/**
 * Performance metric data
 */
export interface PerformanceMetric {
  operation: string;
  timestamp: Date;
  durationMs: number;
  success: boolean;
  hardwareAccelerated: boolean;
  parameters?: {
    inputSize?: number;
    outputSize?: number;
    [key: string]: any;
  };
}

/**
 * Performance thresholds for operations
 */
export interface PerformanceThresholds {
  [operation: string]: {
    warning: number; // milliseconds
    critical: number; // milliseconds
  };
}

/**
 * Default performance thresholds (in milliseconds)
 */
const DEFAULT_THRESHOLDS: PerformanceThresholds = {
  'generateKeyPair': { warning: 500, critical: 2000 },
  'calculateSharedSecret': { warning: 100, critical: 500 },
  'deriveKey': { warning: 50, critical: 200 },
  'encrypt': { warning: 50, critical: 200 },
  'decrypt': { warning: 50, critical: 200 },
  'calculateMAC': { warning: 20, critical: 100 },
  'verifyMAC': { warning: 20, critical: 100 },
  'secureWipe': { warning: 10, critical: 50 },
};

/**
 * Performance monitoring for cryptographic operations
 */
export class CryptoPerformance {
  private metrics: PerformanceMetric[] = [];
  private thresholds: PerformanceThresholds;
  private maxMetrics: number = 1000;
  private static instance: CryptoPerformance;
  private logger = CryptoLogger.getInstance();

  /**
   * Get the singleton instance
   */
  public static getInstance(): CryptoPerformance {
    if (!CryptoPerformance.instance) {
      CryptoPerformance.instance = new CryptoPerformance(DEFAULT_THRESHOLDS);
    }
    return CryptoPerformance.instance;
  }

  private constructor(thresholds: PerformanceThresholds) {
    this.thresholds = thresholds;
  }

  /**
   * Set custom thresholds for operations
   */
  public setThresholds(thresholds: PerformanceThresholds): void {
    this.thresholds = { ...this.thresholds };
    
    // Safely merge the thresholds
    Object.keys(thresholds).forEach(key => {
      this.thresholds[key] = thresholds[key];
    });
  }

  /**
   * Set maximum number of metrics to store
   */
  public setMaxMetrics(max: number): void {
    this.maxMetrics = max;
  }

  /**
   * Record performance metric for an operation
   */
  public recordMetric(metric: PerformanceMetric): void {
    // Add to metrics
    this.metrics.push(metric);

    // Check if we need to trim the metrics
    if (this.metrics.length > this.maxMetrics) {
      this.metrics.shift();
    }

    // Check against thresholds and log if needed
    this.checkThresholds(metric);
  }

  /**
   * Measure the duration of a function execution
   */
  public async measure<T>(
    operation: string,
    fn: () => Promise<T>,
    parameters?: { [key: string]: any },
    hardwareAccelerated: boolean = false
  ): Promise<T> {
    const startTime = performance.now();
    let success = false;

    try {
      const result = await fn();
      success = true;
      return result;
    } finally {
      const endTime = performance.now();
      const durationMs = endTime - startTime;

      this.recordMetric({
        operation,
        timestamp: new Date(),
        durationMs,
        success,
        hardwareAccelerated,
        parameters
      });
    }
  }

  /**
   * Check operation duration against thresholds
   */
  private checkThresholds(metric: PerformanceMetric): void {
    const threshold = this.thresholds[metric.operation];
    if (!threshold) return;

    if (metric.durationMs >= threshold.critical) {
      this.logger.error(
        'CryptoPerformance',
        `Critical performance issue in ${metric.operation}: ${metric.durationMs.toFixed(2)}ms exceeds critical threshold of ${threshold.critical}ms`,
        undefined,
        {
          metric,
          threshold: threshold.critical
        }
      );
    } else if (metric.durationMs >= threshold.warning) {
      this.logger.warn(
        'CryptoPerformance',
        `Performance warning in ${metric.operation}: ${metric.durationMs.toFixed(2)}ms exceeds warning threshold of ${threshold.warning}ms`,
        {
          metric,
          threshold: threshold.warning
        }
      );
    } else {
      this.logger.debug(
        'CryptoPerformance',
        `Operation ${metric.operation} completed in ${metric.durationMs.toFixed(2)}ms`,
        {
          metric
        }
      );
    }
  }

  /**
   * Get all metrics
   */
  public getMetrics(): ReadonlyArray<PerformanceMetric> {
    return this.metrics;
  }

  /**
   * Get metrics for a specific operation
   */
  public getMetricsForOperation(operation: string): ReadonlyArray<PerformanceMetric> {
    return this.metrics.filter(m => m.operation === operation);
  }

  /**
   * Calculate average duration for an operation
   */
  public getAverageDuration(operation: string): number {
    const metrics = this.getMetricsForOperation(operation);
    if (metrics.length === 0) return 0;

    const sum = metrics.reduce((total, metric) => total + metric.durationMs, 0);
    return sum / metrics.length;
  }

  /**
   * Get success rate for an operation
   */
  public getSuccessRate(operation: string): number {
    const metrics = this.getMetricsForOperation(operation);
    if (metrics.length === 0) return 1;

    const successful = metrics.filter(m => m.success).length;
    return successful / metrics.length;
  }

  /**
   * Get hardware acceleration rate for an operation
   */
  public getHardwareAccelerationRate(operation: string): number {
    const metrics = this.getMetricsForOperation(operation);
    if (metrics.length === 0) return 0;

    const accelerated = metrics.filter(m => m.hardwareAccelerated).length;
    return accelerated / metrics.length;
  }

  /**
   * Generate performance report for all operations
   */
  public generateReport(): any {
    const operations = new Set(this.metrics.map(m => m.operation));
    const report: any = {};

    operations.forEach(operation => {
      const opThreshold = this.thresholds[operation] || { warning: 0, critical: 0 };
      
      report[operation] = {
        totalCalls: this.getMetricsForOperation(operation).length,
        averageDuration: this.getAverageDuration(operation),
        successRate: this.getSuccessRate(operation),
        hardwareAccelerationRate: this.getHardwareAccelerationRate(operation),
        thresholds: opThreshold
      };
    });

    return report;
  }

  /**
   * Clear all metrics
   */
  public clearMetrics(): void {
    this.metrics = [];
  }
} 