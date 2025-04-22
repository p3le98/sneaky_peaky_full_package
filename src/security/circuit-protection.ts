/**
 * @fileoverview Circuit Protection System
 * 
 * Security Controls:
 * - NIST 800-53 SC-5: Denial of Service Protection
 * - NIST 800-53 SC-7: Boundary Protection
 */

import { TorCircuit } from '../tor/circuit';
import { FingerprintProtection } from './fingerprint-protection';

interface CircuitPool {
  reserved: TorCircuit[];
  available: TorCircuit[];
  maxSize: number;
}

interface CircuitQuota {
  userId: string;
  priority: 'critical' | 'standard' | 'low';
  usedCircuits: number;
  lastReset: number;
}

export class CircuitProtection {
  private readonly CRITICAL_POOL_SIZE = 5;
  private readonly STANDARD_POOL_SIZE = 10;
  private readonly LOW_POOL_SIZE = 15;
  private readonly QUOTA_RESET_INTERVAL = 3600000; // 1 hour

  private criticalPool!: CircuitPool;
  private standardPool!: CircuitPool;
  private lowPool!: CircuitPool;
  private circuitQuotas: Map<string, CircuitQuota>;
  private fingerprintProtection: FingerprintProtection;

  constructor() {
    this.initializePools();
    this.circuitQuotas = new Map();
    this.fingerprintProtection = new FingerprintProtection();
  }

  private initializePools(): void {
    this.criticalPool = {
      reserved: [],
      available: [],
      maxSize: this.CRITICAL_POOL_SIZE
    };

    this.standardPool = {
      reserved: [],
      available: [],
      maxSize: this.STANDARD_POOL_SIZE
    };

    this.lowPool = {
      reserved: [],
      available: [],
      maxSize: this.LOW_POOL_SIZE
    };
  }

  public async acquireCircuit(
    userId: string,
    priority: 'critical' | 'standard' | 'low'
  ): Promise<TorCircuit | null> {
    // Check quota
    if (!this.checkQuota(userId, priority)) {
      return null;
    }

    // Get appropriate pool
    const pool = this.getPool(priority);
    
    // Try to get a circuit from the pool
    let circuit = this.getCircuitFromPool(pool);
    
    if (!circuit) {
      // If no circuit available, try to create a new one
      circuit = await this.createNewCircuit(pool);
    }

    if (circuit) {
      this.updateQuota(userId, priority);
    }

    return circuit;
  }

  private getPool(priority: 'critical' | 'standard' | 'low'): CircuitPool {
    switch (priority) {
      case 'critical':
        return this.criticalPool;
      case 'standard':
        return this.standardPool;
      case 'low':
        return this.lowPool;
    }
  }

  private getCircuitFromPool(pool: CircuitPool): TorCircuit | null {
    // First try reserved circuits
    if (pool.reserved.length > 0) {
      return pool.reserved.pop()!;
    }

    // Then try available circuits
    if (pool.available.length > 0) {
      return pool.available.pop()!;
    }

    return null;
  }

  private async createNewCircuit(pool: CircuitPool): Promise<TorCircuit | null> {
    // Check if we can create more circuits
    const totalCircuits = pool.reserved.length + pool.available.length;
    if (totalCircuits >= pool.maxSize) {
      return null;
    }

    // Create new circuit with fingerprint protection
    const resourceData = await this.fingerprintProtection.getResourceData();
    const circuit = new TorCircuit({
      networkType: resourceData.networkType,
      batteryLevel: resourceData.batteryLevel,
      isCharging: resourceData.isCharging
    });

    // Add to available pool
    pool.available.push(circuit);
    return circuit;
  }

  private checkQuota(userId: string, priority: 'critical' | 'standard' | 'low'): boolean {
    const quota = this.getQuota(userId, priority);
    const maxCircuits = this.getMaxCircuits(priority);

    // Reset quota if interval has passed
    if (Date.now() - quota.lastReset > this.QUOTA_RESET_INTERVAL) {
      quota.usedCircuits = 0;
      quota.lastReset = Date.now();
    }

    return quota.usedCircuits < maxCircuits;
  }

  private getQuota(userId: string, priority: 'critical' | 'standard' | 'low'): CircuitQuota {
    if (!this.circuitQuotas.has(userId)) {
      this.circuitQuotas.set(userId, {
        userId,
        priority,
        usedCircuits: 0,
        lastReset: Date.now()
      });
    }
    return this.circuitQuotas.get(userId)!;
  }

  private getMaxCircuits(priority: 'critical' | 'standard' | 'low'): number {
    switch (priority) {
      case 'critical':
        return 5;
      case 'standard':
        return 3;
      case 'low':
        return 1;
    }
  }

  private updateQuota(userId: string, priority: 'critical' | 'standard' | 'low'): void {
    const quota = this.getQuota(userId, priority);
    quota.usedCircuits++;
  }

  public releaseCircuit(circuit: TorCircuit, priority: 'critical' | 'standard' | 'low'): void {
    const pool = this.getPool(priority);
    
    // Add circuit back to appropriate pool
    if (circuit.isReserved()) {
      pool.reserved.push(circuit);
    } else {
      pool.available.push(circuit);
    }
  }

  public reserveCircuit(circuit: TorCircuit, priority: 'critical' | 'standard' | 'low'): void {
    const pool = this.getPool(priority);
    const index = pool.available.indexOf(circuit);
    
    if (index !== -1) {
      pool.available.splice(index, 1);
      pool.reserved.push(circuit);
      circuit.setReserved(true);
    }
  }
} 