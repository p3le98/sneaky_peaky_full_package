/**
 * @fileoverview Decentralized reputation system using EigenTrust algorithm
 */

import { ReputationMetrics } from './types';

interface TrustRelationship {
  from: string;
  to: string;
  value: number;
  timestamp: number;
}

interface ReputationSystemOptions {
  decayRate?: number;
  minTrust?: number;
  maxTrust?: number;
  eigentrustIterations?: number;
}

export class ReputationSystem {
  private initialized: boolean = false;
  private readonly options: Required<ReputationSystemOptions>;
  private trustGraph: Map<string, Map<string, TrustRelationship>> = new Map();
  private reputationCache: Map<string, { value: number; timestamp: number }> = new Map();
  private metrics: ReputationMetrics = {
    averageTrust: 0,
    activeUsers: 0,
    trustGraphSize: 0
  };

  constructor(options: ReputationSystemOptions = {}) {
    this.options = {
      decayRate: options.decayRate ?? 0.1,
      minTrust: options.minTrust ?? 0,
      maxTrust: options.maxTrust ?? 1,
      eigentrustIterations: options.eigentrustIterations ?? 10
    };
  }

  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    // Initialize GunDB connection
    await this.initializeGunDB();
    this.initialized = true;
  }

  private async initializeGunDB(): Promise<void> {
    // Placeholder for GunDB initialization
    // In a real implementation, this would:
    // 1. Connect to GunDB peers
    // 2. Load trust graph from distributed storage
    // 3. Set up sync listeners
  }

  public async getUserReputation(userId: string): Promise<number> {
    if (!this.initialized) {
      throw new Error('Reputation system not initialized');
    }

    const cached = this.reputationCache.get(userId);
    if (cached && Date.now() - cached.timestamp < 60000) {
      return cached.value;
    }

    const reputation = await this.calculateEigenTrust(userId);
    this.reputationCache.set(userId, {
      value: reputation,
      timestamp: Date.now()
    });

    return reputation;
  }

  public async updateReputation(userId: string, delta: number): Promise<void> {
    if (!this.initialized) {
      throw new Error('Reputation system not initialized');
    }

    // Update local trust graph
    const userTrust = this.trustGraph.get(userId) || new Map();
    const systemTrust: TrustRelationship = {
      from: 'system',
      to: userId,
      value: Math.max(this.options.minTrust,
                     Math.min(this.options.maxTrust, delta)),
      timestamp: Date.now()
    };

    userTrust.set('system', systemTrust);
    this.trustGraph.set(userId, userTrust);

    // Update distributed storage
    await this.syncToGunDB(userId, systemTrust);
    this.reputationCache.delete(userId);
    this.updateMetrics();
  }

  public async recordTrust(fromUserId: string, toUserId: string, value: number): Promise<void> {
    if (!this.initialized) {
      throw new Error('Reputation system not initialized');
    }

    // Validate and normalize trust value
    const normalizedValue = Math.max(this.options.minTrust,
                                   Math.min(this.options.maxTrust, value));

    // Update local trust graph
    const fromTrust = this.trustGraph.get(fromUserId) || new Map();
    const relationship: TrustRelationship = {
      from: fromUserId,
      to: toUserId,
      value: normalizedValue,
      timestamp: Date.now()
    };

    fromTrust.set(toUserId, relationship);
    this.trustGraph.set(fromUserId, fromTrust);

    // Update distributed storage
    await this.syncToGunDB(fromUserId, relationship);
    this.reputationCache.delete(toUserId);
    this.updateMetrics();
  }

  private async calculateEigenTrust(userId: string): Promise<number> {
    // Initialize trust vector
    const users = Array.from(this.trustGraph.keys());
    const n = users.length;
    const userIndex = users.indexOf(userId);
    
    if (userIndex === -1) {
      return this.options.minTrust;
    }

    // Create normalized local trust matrix
    const C = Array(n).fill(0).map(() => Array(n).fill(0));
    
    for (let i = 0; i < n; i++) {
      const fromUser = users[i];
      const relationships = this.trustGraph.get(fromUser);
      if (!relationships) continue;

      // Calculate sum of trust values for normalization
      let sum = 0;
      for (const [_, rel] of relationships) {
        sum += this.applyDecay(rel.value, rel.timestamp);
      }

      // Normalize trust values
      for (const [toUser, rel] of relationships) {
        const j = users.indexOf(toUser);
        if (j !== -1) {
          C[i][j] = sum > 0 ? this.applyDecay(rel.value, rel.timestamp) / sum : 0;
        }
      }
    }

    // Initialize trust vector
    let t = Array(n).fill(1 / n);

    // Power iteration
    for (let iter = 0; iter < this.options.eigentrustIterations; iter++) {
      const tNew = Array(n).fill(0);
      
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          tNew[i] += C[j][i] * t[j];
        }
      }

      // Normalize
      const sum = tNew.reduce((a, b) => a + b, 0);
      t = tNew.map(v => v / sum);
    }

    return t[userIndex];
  }

  private applyDecay(value: number, timestamp: number): number {
    const age = (Date.now() - timestamp) / (1000 * 60 * 60 * 24); // Age in days
    return value * Math.exp(-this.options.decayRate * age);
  }

  private async syncToGunDB(userId: string, relationship: TrustRelationship): Promise<void> {
    // Placeholder for GunDB sync
    // In a real implementation, this would:
    // 1. Store the trust relationship in GunDB
    // 2. Handle conflicts and merges
    // 3. Propagate changes to peers
  }

  private updateMetrics(): void {
    let totalTrust = 0;
    let relationshipCount = 0;
    const activeUsers = new Set<string>();

    for (const [fromUser, relationships] of this.trustGraph) {
      activeUsers.add(fromUser);
      for (const [toUser, rel] of relationships) {
        activeUsers.add(toUser);
        totalTrust += this.applyDecay(rel.value, rel.timestamp);
        relationshipCount++;
      }
    }

    this.metrics = {
      averageTrust: relationshipCount > 0 ? totalTrust / relationshipCount : 0,
      activeUsers: activeUsers.size,
      trustGraphSize: relationshipCount
    };
  }

  public getMetrics(): ReputationMetrics {
    return { ...this.metrics };
  }

  public async cleanup(): Promise<void> {
    this.trustGraph.clear();
    this.reputationCache.clear();
    this.initialized = false;
  }
} 