/**
 * @file path-manager.ts
 * @description Implements path management for multi-path routing
 */

import { EventEmitter } from 'events';
import { BsiAuditor, AuditOperationType } from '../audit/bsi';
import { MultiPathTelemetry } from '../telemetry/multi-path-telemetry';

/**
 * Interface for path configuration
 */
interface PathConfig {
  id: string;
  protocol: string;
  priority: number;
  maxRetries: number;
  timeout: number;
  enabled: boolean;
  // Optional protocol-specific fields
  circuitId?: string; // For Tor
  destination?: string; // For I2P
  peerId?: string; // For P2P
}

/**
 * Interface for path status
 */
interface PathStatus {
  id: string;
  protocol: string;
  isActive: boolean;
  lastUsed: number;
  failureCount: number;
  successCount: number;
}

/**
 * Path manager implementation for handling path selection and management
 */
export class PathManager extends EventEmitter {
  private auditor: BsiAuditor;
  private telemetry: MultiPathTelemetry;
  private paths: Map<string, PathConfig>;
  private pathStatus: Map<string, PathStatus>;
  private readonly maxFailureCount: number = 3;
  private readonly pathCooldownPeriod: number = 5 * 60 * 1000; // 5 minutes

  constructor(telemetry: MultiPathTelemetry) {
    super();
    this.auditor = new BsiAuditor();
    this.telemetry = telemetry;
    this.paths = new Map();
    this.pathStatus = new Map();
  }

  /**
   * Add a new path configuration
   * 
   * @param config Path configuration to add
   */
  async addPath(config: PathConfig): Promise<void> {
    try {
      this.paths.set(config.id, config);
      this.pathStatus.set(config.id, {
        id: config.id,
        protocol: config.protocol,
        isActive: config.enabled,
        lastUsed: 0,
        failureCount: 0,
        successCount: 0
      });

      // Log operation
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'path-manager',
        'path-added',
        { pathId: config.id },
        undefined // No correlation ID
      );

      // Emit path added event
      this.emit('path-added', config);
    } catch (error) {
      // Log error
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'path-manager',
        'add-path-error',
        { error: error instanceof Error ? error.message : String(error) },
        undefined // No correlation ID
      );

      throw error;
    }
  }

  /**
   * Remove a path configuration
   * 
   * @param pathId ID of the path to remove
   */
  async removePath(pathId: string): Promise<void> {
    try {
      this.paths.delete(pathId);
      this.pathStatus.delete(pathId);

      // Log operation
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'path-manager',
        'path-removed',
        { pathId },
        undefined // No correlation ID
      );

      // Emit path removed event
      this.emit('path-removed', pathId);
    } catch (error) {
      // Log error
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'path-manager',
        'remove-path-error',
        { error: error instanceof Error ? error.message : String(error) },
        undefined // No correlation ID
      );

      throw error;
    }
  }

  /**
   * Get the best available path for routing
   */
  getBestPath(): string | null {
    const now = Date.now();
    let bestPath: string | null = null;
    let bestScore = -Infinity;

    // First check telemetry for best performing path
    const telemetryBestPath = this.telemetry.getBestPath();
    if (telemetryBestPath && this.isPathAvailable(telemetryBestPath)) {
      return telemetryBestPath;
    }

    // If no telemetry data, fall back to priority-based selection
    for (const [pathId, config] of this.paths.entries()) {
      if (!this.isPathAvailable(pathId)) continue;

      const status = this.pathStatus.get(pathId)!;
      const score = this.calculatePathScore(config, status, now);

      if (score > bestScore) {
        bestScore = score;
        bestPath = pathId;
      }
    }

    return bestPath;
  }

  /**
   * Record a successful path usage
   * 
   * @param pathId ID of the path that was used
   */
  async recordSuccess(pathId: string): Promise<void> {
    try {
      const status = this.pathStatus.get(pathId);
      if (!status) return;

      status.successCount++;
      status.lastUsed = Date.now();
      status.failureCount = 0;

      // Log operation
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'path-manager',
        'path-success',
        { pathId },
        undefined // No correlation ID
      );

      // Emit success event
      this.emit('path-success', pathId);
    } catch (error) {
      // Log error
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'path-manager',
        'record-success-error',
        { error: error instanceof Error ? error.message : String(error) },
        undefined // No correlation ID
      );

      throw error;
    }
  }

  /**
   * Record a failed path usage
   * 
   * @param pathId ID of the path that failed
   */
  async recordFailure(pathId: string): Promise<void> {
    try {
      const status = this.pathStatus.get(pathId);
      if (!status) return;

      status.failureCount++;
      status.lastUsed = Date.now();

      // Disable path if it exceeds max failure count
      if (status.failureCount >= this.maxFailureCount) {
        status.isActive = false;
      }

      // Log operation
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'path-manager',
        'path-failure',
        { pathId },
        undefined // No correlation ID
      );

      // Emit failure event
      this.emit('path-failure', pathId);
    } catch (error) {
      // Log error
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'path-manager',
        'record-failure-error',
        { error: error instanceof Error ? error.message : String(error) },
        undefined // No correlation ID
      );

      throw error;
    }
  }

  /**
   * Check if a path is available for use
   * 
   * @param pathId ID of the path to check
   */
  private isPathAvailable(pathId: string): boolean {
    const config = this.paths.get(pathId);
    const status = this.pathStatus.get(pathId);
    const now = Date.now();

    if (!config || !status) return false;
    if (!config.enabled || !status.isActive) return false;
    if (now - status.lastUsed < this.pathCooldownPeriod) return false;

    return true;
  }

  /**
   * Calculate a score for a path based on its configuration and status
   */
  private calculatePathScore(
    config: PathConfig,
    status: PathStatus,
    now: number
  ): number {
    // Base score from priority
    let score = config.priority;

    // Adjust for success/failure ratio
    const totalUses = status.successCount + status.failureCount;
    if (totalUses > 0) {
      const successRatio = status.successCount / totalUses;
      score *= (0.5 + successRatio * 0.5); // Weight between 0.5 and 1.0
    }

    // Penalize recently used paths
    const timeSinceLastUse = now - status.lastUsed;
    if (timeSinceLastUse < this.pathCooldownPeriod) {
      const cooldownFactor = timeSinceLastUse / this.pathCooldownPeriod;
      score *= cooldownFactor;
    }

    return score;
  }

  /**
   * Get the configuration for a specific path
   * @param pathId ID of the path
   */
  getPathConfig(pathId: string): PathConfig | undefined {
    return this.paths.get(pathId);
  }
} 