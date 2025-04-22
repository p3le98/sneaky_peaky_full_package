/**
 * @fileoverview Anti-Flood Protection System
 * 
 * Security Controls:
 * - NIST 800-53 SC-5: Denial of Service Protection
 * - NIST 800-53 SC-7: Boundary Protection
 */

import { createHash } from 'crypto';
import { WebWorker } from './web-worker';

type MessageImportance = 'critical' | 'standard' | 'low';

interface ReputationScore {
  score: number;
  lastUpdate: number;
  messageCount: number;
  bandwidthUsage: number;
}

interface ProofOfWorkConfig {
  difficulty: number;
  timeout: number;
  maxAttempts: number;
}

export class AntiFloodSystem {
  private reputationScores: Map<string, ReputationScore>;
  private proofOfWorkConfig!: Map<MessageImportance, ProofOfWorkConfig>;
  private worker: WebWorker;
  private bandwidthQuotas: Map<string, number>;
  private readonly REPUTATION_DECAY = 0.95; // 5% decay per hour
  private readonly MIN_REPUTATION = 0.1;
  private readonly MAX_REPUTATION = 1.0;

  constructor() {
    this.reputationScores = new Map();
    this.bandwidthQuotas = new Map();
    this.worker = new WebWorker();
    this.initializeProofOfWorkConfig();
  }

  private initializeProofOfWorkConfig(): void {
    this.proofOfWorkConfig = new Map([
      ['critical', {
        difficulty: 4,  // Higher difficulty for critical messages
        timeout: 5000, // 5 second timeout
        maxAttempts: 1000
      }],
      ['standard', {
        difficulty: 2,  // Medium difficulty for standard messages
        timeout: 3000, // 3 second timeout
        maxAttempts: 500
      }],
      ['low', {
        difficulty: 1,  // Lower difficulty for low priority
        timeout: 2000, // 2 second timeout
        maxAttempts: 200
      }]
    ]);
  }

  public async validateMessage(
    message: Uint8Array,
    importance: MessageImportance,
    userId: string
  ): Promise<boolean> {
    // Check reputation score
    const reputation = this.getReputationScore(userId);
    if (reputation < this.MIN_REPUTATION) {
      return false;
    }

    // Check bandwidth quota
    if (!this.checkBandwidthQuota(userId)) {
      return false;
    }

    // Perform proof of work in background
    const config = this.proofOfWorkConfig.get(importance)!;
    const proof = await this.generateProofOfWork(message, config);

    // Update reputation and quotas
    this.updateReputation(userId, true);
    this.updateBandwidthQuota(userId, message.length);

    return proof;
  }

  private async generateProofOfWork(
    message: Uint8Array,
    config: ProofOfWorkConfig
  ): Promise<boolean> {
    // Offload proof of work to web worker
    return await this.worker.execute('proofOfWork', {
      message,
      difficulty: config.difficulty,
      timeout: config.timeout,
      maxAttempts: config.maxAttempts
    });
  }

  private getReputationScore(userId: string): number {
    const score = this.reputationScores.get(userId);
    if (!score) {
      return this.MIN_REPUTATION;
    }

    // Apply time-based decay
    const hoursSinceUpdate = (Date.now() - score.lastUpdate) / (1000 * 60 * 60);
    const decayedScore = score.score * Math.pow(this.REPUTATION_DECAY, hoursSinceUpdate);
    
    return Math.max(this.MIN_REPUTATION, decayedScore);
  }

  private updateReputation(userId: string, success: boolean): void {
    const currentScore = this.getReputationScore(userId);
    const newScore = success
      ? Math.min(this.MAX_REPUTATION, currentScore + 0.1)
      : Math.max(this.MIN_REPUTATION, currentScore - 0.2);

    this.reputationScores.set(userId, {
      score: newScore,
      lastUpdate: Date.now(),
      messageCount: (this.reputationScores.get(userId)?.messageCount || 0) + 1,
      bandwidthUsage: this.bandwidthQuotas.get(userId) || 0
    });
  }

  private checkBandwidthQuota(userId: string): boolean {
    const quota = this.bandwidthQuotas.get(userId) || 0;
    const reputation = this.getReputationScore(userId);
    
    // Higher reputation = higher quota
    const maxQuota = 1024 * 1024 * (1 + reputation * 4); // 1MB to 5MB based on reputation
    return quota < maxQuota;
  }

  private updateBandwidthQuota(userId: string, bytes: number): void {
    const currentQuota = this.bandwidthQuotas.get(userId) || 0;
    this.bandwidthQuotas.set(userId, currentQuota + bytes);

    // Reset quota every hour
    setTimeout(() => {
      this.bandwidthQuotas.set(userId, 0);
    }, 3600000);
  }
} 