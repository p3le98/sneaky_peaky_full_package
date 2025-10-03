/**
 * @file tor-circuit.ts
 * @description Implements Tor circuit management for anonymous routing
 */

export interface TorNode {
  id: string;
  address: string;
  port: number;
  fingerprint: string;
  country?: string;
  name?: string;
  flags?: string[];
  bandwidth?: number;
}

export class TorCircuit {
  readonly id: string;
  readonly nodes: TorNode[];
  readonly createdAt: number;
  readonly purpose: string;
  private isActive: boolean = true;
  private messageCount: number = 0;
  private readonly metrics: CircuitMetrics = {
    bytesIn: 0,
    bytesOut: 0,
    packetsIn: 0,
    packetsOut: 0,
    errors: 0,
    lastActive: Date.now(),
    rtt: []
  };

  constructor(id: string, nodes: TorNode[], createdAt: number, purpose: string) {
    this.id = id;
    this.nodes = nodes;
    this.createdAt = createdAt;
    this.purpose = purpose;
  }

  /**
   * Record metrics for the circuit
   */
  recordMetrics(metrics: Partial<CircuitMetrics>): void {
    if (metrics.bytesIn) this.metrics.bytesIn += metrics.bytesIn;
    if (metrics.bytesOut) this.metrics.bytesOut += metrics.bytesOut;
    if (metrics.packetsIn) this.metrics.packetsIn += metrics.packetsIn;
    if (metrics.packetsOut) this.metrics.packetsOut += metrics.packetsOut;
    if (metrics.errors) this.metrics.errors += metrics.errors;
    if (metrics.rtt && metrics.rtt.length > 0) {
      this.metrics.rtt = [...this.metrics.rtt, ...metrics.rtt].slice(-10);
    }
    
    this.metrics.lastActive = Date.now();
  }

  /**
   * Increment the message count for this circuit
   */
  incrementMessageCount(): void {
    this.messageCount++;
    this.metrics.lastActive = Date.now();
  }

  /**
   * Add bytes sent to the circuit metrics
   * @param bytes Number of bytes sent
   */
  addBytesSent(bytes: number): void {
    this.metrics.bytesOut += bytes;
    this.metrics.packetsOut++;
    this.metrics.lastActive = Date.now();
  }

  /**
   * Record an error on this circuit
   * @param errorDetails Optional error details
   */
  recordError(errorDetails?: string): void {
    this.metrics.errors++;
    
    // If too many errors, mark circuit as potentially unhealthy
    if (this.metrics.errors > 5) {
      this.isActive = false;
    }
  }

  /**
   * Get the total message count sent through this circuit
   */
  getMessageCount(): number {
    return this.messageCount;
  }

  /**
   * Get full circuit path
   */
  getPath(): string {
    return this.nodes.map(node => node.fingerprint).join('-');
  }

  /**
   * Get circuit metrics
   */
  getMetrics(): CircuitMetrics {
    return { ...this.metrics };
  }

  /**
   * Get the average round trip time for the circuit
   */
  getAverageRTT(): number {
    if (this.metrics.rtt.length === 0) return 0;
    const sum = this.metrics.rtt.reduce((acc, rtt) => acc + rtt, 0);
    return sum / this.metrics.rtt.length;
  }

  /**
   * Check if the circuit is active
   */
  isAlive(): boolean {
    return this.isActive;
  }

  /**
   * Mark the circuit as inactive
   */
  markAsInactive(): void {
    this.isActive = false;
  }

  /**
   * Mark the circuit as active
   */
  markAsActive(): void {
    this.isActive = true;
  }

  /**
   * Get circuit age in milliseconds
   */
  getAge(): number {
    return Date.now() - this.createdAt;
  }

  /**
   * Get time since last activity in milliseconds
   */
  getIdleTime(): number {
    return Date.now() - this.metrics.lastActive;
  }

  /**
   * Check if the circuit has any nodes in a specific country
   */
  hasNodesInCountry(countryCode: string): boolean {
    return this.nodes.some(node => 
      node.country && node.country.toLowerCase() === countryCode.toLowerCase()
    );
  }

  /**
   * Check if circuit has a guard node with specific flags
   */
  hasNodeWithFlags(flags: string[]): boolean {
    return this.nodes.some(node => 
      node.flags && flags.every(flag => node.flags!.includes(flag))
    );
  }

  /**
   * Get entry node (guard)
   */
  getEntryNode(): TorNode {
    return this.nodes[0];
  }

  /**
   * Get middle node
   */
  getMiddleNode(): TorNode | null {
    return this.nodes.length > 1 ? this.nodes[1] : null;
  }

  /**
   * Get exit node
   */
  getExitNode(): TorNode | null {
    return this.nodes.length > 2 ? this.nodes[this.nodes.length - 1] : null;
  }

  /**
   * Check if circuit has an exit node
   */
  hasExitNode(): boolean {
    const exit = this.getExitNode();
    return exit !== null && exit.flags?.includes('Exit') === true;
  }

  /**
   * Calculate circuit quality score (0-100)
   * Higher score means better circuit
   */
  getQualityScore(): number {
    if (!this.isActive) return 0;
    
    let score = 100;
    
    // Reduce score based on error count
    score -= Math.min(50, this.metrics.errors * 5);
    
    // Reduce score based on RTT
    const avgRtt = this.getAverageRTT();
    if (avgRtt > 0) {
      score -= Math.min(30, Math.floor(avgRtt / 50));
    }
    
    // Reduce score based on age
    const ageHours = this.getAge() / (1000 * 60 * 60);
    if (ageHours > 24) {
      score -= Math.min(20, Math.floor((ageHours - 24) / 2));
    }
    
    // Reduce score based on bandwidth
    const totalBandwidth = this.nodes.reduce((sum, node) => sum + (node.bandwidth || 0), 0);
    const avgBandwidth = totalBandwidth / this.nodes.length;
    if (avgBandwidth < 1000000) { // 1 MB/s
      score -= Math.min(20, Math.floor((1000000 - avgBandwidth) / 50000));
    }
    
    return Math.max(0, score);
  }

  /**
   * Convert circuit to JSON-compatible object
   */
  toJSON(): object {
    return {
      id: this.id,
      nodes: this.nodes,
      createdAt: this.createdAt,
      purpose: this.purpose,
      isActive: this.isActive,
      messageCount: this.messageCount,
      metrics: this.metrics,
      quality: this.getQualityScore()
    };
  }
}

interface CircuitMetrics {
  bytesIn: number;
  bytesOut: number;
  packetsIn: number;
  packetsOut: number;
  errors: number;
  lastActive: number;
  rtt: number[]; // round trip time measurements in ms
} 