/**
 * @file network-state-monitor.ts
 * @description Implements monitoring of network state for multi-layered distribution network
 * 
 * This component monitors the overall network state and conditions to help
 * make optimal routing decisions.
 */

import { EventEmitter } from 'events';

/**
 * Network conditions for a specific protocol
 */
export interface NetworkCondition {
  protocol: string;
  latency: number;
  packetLoss: number;
  jitter: number;
  bandwidth: number;
  congestion: number;
  availability: number;
  lastChecked: number;
  errorRate: number;
  connectionCount: number;
  activeConnections: number;
  circuitHealth: number;
  routingEfficiency: number;
}

/**
 * Network state including conditions for all protocols
 */
export interface NetworkState {
  networkConditions: Map<string, NetworkCondition>;
  internetConnected: boolean;
  externalAddressesAvailable: boolean;
  natType: string;
  firewallActive: boolean;
  vpnActive: boolean;
  lastUpdated: number;
  overallHealth: number;
  recommendedProtocol: string;
  trafficLoad: number;
  securityLevel: string;
}

/**
 * Network anomaly types
 */
export enum NetworkAnomalyType {
  HIGH_LATENCY = 'high_latency',
  PACKET_LOSS = 'packet_loss',
  CONGESTION = 'congestion',
  BANDWIDTH_DROP = 'bandwidth_drop',
  CONNECTION_FAILURE = 'connection_failure',
  CIRCUIT_FAILURE = 'circuit_failure',
  ROUTING_INEFFICIENCY = 'routing_inefficiency',
  SECURITY_THREAT = 'security_threat'
}

/**
 * Network anomaly information
 */
export interface NetworkAnomaly {
  type: NetworkAnomalyType;
  protocol: string;
  severity: number; // 0-1 scale
  timestamp: number;
  details: string;
  resolved: boolean;
  mitigationStrategy?: string;
  autoResolved?: boolean;
}

/**
 * Network performance metrics
 */
export interface NetworkPerformanceMetrics {
  protocol: string;
  avgLatency: number;
  avgBandwidth: number;
  successRate: number;
  errorRate: number;
  circuitEfficiency: number;
  routingEfficiency: number;
  securityScore: number;
  timestamp: number;
}

/**
 * Network State Monitor
 * 
 * This class monitors network conditions across different protocols
 * to help with routing decisions and detect anomalies.
 */
export class NetworkStateMonitor extends EventEmitter {
  private networkState: NetworkState;
  private anomalies: NetworkAnomaly[] = [];
  private monitorInterval: NodeJS.Timeout | null = null;
  private probes: Map<string, NodeJS.Timeout> = new Map();
  private isInitialized: boolean = false;
  private performanceHistory: Map<string, NetworkPerformanceMetrics[]> = new Map();
  private anomalyThresholds: Map<string, number> = new Map();
  private autoMitigationEnabled: boolean = true;
  private trafficNormalizer: any = null; // Will be set by integration
  
  constructor() {
    super();
    
    // Initialize with default state
    this.networkState = {
      networkConditions: new Map(),
      internetConnected: true,
      externalAddressesAvailable: false,
      natType: 'UNKNOWN',
      firewallActive: false,
      vpnActive: false,
      lastUpdated: Date.now(),
      overallHealth: 1.0,
      recommendedProtocol: 'tor',
      trafficLoad: 0.5,
      securityLevel: 'ENHANCED'
    };
    
    // Initialize network conditions for different protocols
    this.initializeNetworkConditions();
    this.initializeAnomalyThresholds();
  }
  
  /**
   * Initialize network conditions for all protocols
   */
  private initializeNetworkConditions(): void {
    const now = Date.now();
    
    // Initialize conditions for different protocols
    const protocols = ['tor', 'i2p', 'p2p', 'clearnet'];
    
    for (const protocol of protocols) {
      this.networkState.networkConditions.set(protocol, {
        protocol,
        latency: 0,
        packetLoss: 0,
        jitter: 0,
        bandwidth: 0,
        congestion: 0,
        availability: 1.0,
        lastChecked: now,
        errorRate: 0,
        connectionCount: 0,
        activeConnections: 0,
        circuitHealth: 1.0,
        routingEfficiency: 1.0
      });
    }
  }
  
  /**
   * Initialize anomaly thresholds
   */
  private initializeAnomalyThresholds(): void {
    this.anomalyThresholds.set('latency', 2000);
    this.anomalyThresholds.set('packetLoss', 0.05);
    this.anomalyThresholds.set('congestion', 0.7);
    this.anomalyThresholds.set('bandwidth', 50000);
    this.anomalyThresholds.set('errorRate', 0.1);
    this.anomalyThresholds.set('circuitHealth', 0.5);
    this.anomalyThresholds.set('routingEfficiency', 0.6);
  }
  
  /**
   * Set traffic normalizer for integration
   */
  setTrafficNormalizer(trafficNormalizer: any): void {
    this.trafficNormalizer = trafficNormalizer;
  }
  
  /**
   * Initialize the network state monitor
   */
  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      return true;
    }
    
    try {
      // Detect initial network state
      await this.detectNetworkState();
      
      // Start continuous monitoring
      this.startMonitoring();
      
      this.isInitialized = true;
      return true;
    } catch (error) {
      console.error('Failed to initialize network state monitor:', error);
      return false;
    }
  }
  
  /**
   * Start monitoring network state
   */
  startMonitoring(): void {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
    }
    
    // Check network state every minute
    this.monitorInterval = setInterval(() => {
      this.detectNetworkState().catch(error => {
        console.error('Error detecting network state:', error);
      });
    }, 60000);
    
    // Set up protocol-specific probes
    this.setupNetworkProbes();
    
    // Start performance tracking
    this.startPerformanceTracking();
  }
  
  /**
   * Stop monitoring network state
   */
  stopMonitoring(): void {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
      this.monitorInterval = null;
    }
    
    // Clear all probe timers
    for (const timer of this.probes.values()) {
      clearInterval(timer);
    }
    this.probes.clear();
  }
  
  /**
   * Start performance tracking
   */
  private startPerformanceTracking(): void {
    // Track performance metrics every 5 minutes
    setInterval(() => {
      this.updatePerformanceMetrics();
    }, 300000);
  }
  
  /**
   * Update performance metrics for all protocols
   */
  private updatePerformanceMetrics(): void {
    const protocols = ['tor', 'i2p', 'p2p', 'clearnet'];
    
    for (const protocol of protocols) {
      const condition = this.networkState.networkConditions.get(protocol);
      if (!condition) continue;
      
      const metrics: NetworkPerformanceMetrics = {
        protocol,
        avgLatency: condition.latency,
        avgBandwidth: condition.bandwidth,
        successRate: 1 - condition.errorRate,
        errorRate: condition.errorRate,
        circuitEfficiency: condition.circuitHealth,
        routingEfficiency: condition.routingEfficiency,
        securityScore: this.calculateSecurityScore(protocol),
        timestamp: Date.now()
      };
      
      // Store in history (keep last 24 entries = 2 hours)
      const history = this.performanceHistory.get(protocol) || [];
      history.push(metrics);
      if (history.length > 24) {
        history.shift();
      }
      this.performanceHistory.set(protocol, history);
    }
  }
  
  /**
   * Calculate security score for a protocol
   */
  private calculateSecurityScore(protocol: string): number {
    switch (protocol) {
      case 'tor': return 0.95;
      case 'i2p': return 0.90;
      case 'p2p': return 0.85;
      case 'clearnet': return 0.30;
      default: return 0.50;
    }
  }
  
  /**
   * Set up network probes for different protocols
   */
  private setupNetworkProbes(): void {
    // Clear existing probes
    for (const timer of this.probes.values()) {
      clearInterval(timer);
    }
    this.probes.clear();
    
    // Set up probe for Tor
    this.probes.set('tor', setInterval(() => {
      this.probeTorNetwork().catch(error => {
        console.error('Error probing Tor network:', error);
      });
    }, 30000)); // Every 30 seconds
    
    // Set up probe for I2P
    this.probes.set('i2p', setInterval(() => {
      this.probeI2PNetwork().catch(error => {
        console.error('Error probing I2P network:', error);
      });
    }, 45000)); // Every 45 seconds
    
    // Set up probe for P2P
    this.probes.set('p2p', setInterval(() => {
      this.probeP2PNetwork().catch(error => {
        console.error('Error probing P2P network:', error);
      });
    }, 40000)); // Every 40 seconds
    
    // Set up probe for clearnet
    this.probes.set('clearnet', setInterval(() => {
      this.probeClearnetNetwork().catch(error => {
        console.error('Error probing clearnet network:', error);
      });
    }, 20000)); // Every 20 seconds
  }
  
  /**
   * Detect overall network state
   */
  private async detectNetworkState(): Promise<void> {
    try {
      const now = Date.now();
      
      // In a real implementation, these would be actual checks
      const internetConnected = await this.checkInternetConnection();
      const externalAddressesAvailable = await this.checkExternalAddressAvailability();
      const natType = await this.detectNatType();
      const firewallActive = await this.detectFirewall();
      const vpnActive = await this.detectVpn();
      
      // Calculate overall health
      const overallHealth = this.calculateOverallHealth();
      
      // Determine recommended protocol
      const recommendedProtocol = this.getBestProtocol(['tor', 'i2p', 'p2p', 'clearnet']) || 'tor';
      
      // Calculate traffic load
      const trafficLoad = this.calculateTrafficLoad();
      
      // Determine security level
      const securityLevel = this.determineSecurityLevel();
      
      // Update network state
      const prevState = { ...this.networkState };
      
      this.networkState = {
        ...this.networkState,
        internetConnected,
        externalAddressesAvailable,
        natType,
        firewallActive,
        vpnActive,
        lastUpdated: now,
        overallHealth,
        recommendedProtocol,
        trafficLoad,
        securityLevel
      };
      
      // Check for significant state changes
      if (prevState.internetConnected !== internetConnected ||
          prevState.firewallActive !== firewallActive ||
          prevState.vpnActive !== vpnActive ||
          Math.abs(prevState.overallHealth - overallHealth) > 0.1) {
        
        // Emit state change event
        this.emit('network-state-change', this.networkState);
        
        // Update traffic normalizer if available
        if (this.trafficNormalizer) {
          this.updateTrafficNormalizer();
        }
      }
    } catch (error) {
      console.error('Error detecting network state:', error);
    }
  }
  
  /**
   * Calculate overall network health
   */
  private calculateOverallHealth(): number {
    const conditions = Array.from(this.networkState.networkConditions.values());
    if (conditions.length === 0) return 0;
    
    const healthScores = conditions.map(condition => {
      const latencyScore = Math.max(0, 1 - (condition.latency / this.getLatencyThreshold(condition.protocol)));
      const packetLossScore = Math.max(0, 1 - (condition.packetLoss * 10));
      const bandwidthScore = Math.min(1, condition.bandwidth / this.getBandwidthThreshold(condition.protocol));
      const availabilityScore = condition.availability;
      const errorScore = Math.max(0, 1 - condition.errorRate);
      
      return (latencyScore + packetLossScore + bandwidthScore + availabilityScore + errorScore) / 5;
    });
    
    return healthScores.reduce((sum, score) => sum + score, 0) / healthScores.length;
  }
  
  /**
   * Calculate current traffic load
   */
  private calculateTrafficLoad(): number {
    const conditions = Array.from(this.networkState.networkConditions.values());
    if (conditions.length === 0) return 0;
    
    const totalCongestion = conditions.reduce((sum, condition) => sum + condition.congestion, 0);
    return totalCongestion / conditions.length;
  }
  
  /**
   * Determine current security level
   */
  private determineSecurityLevel(): string {
    const conditions = Array.from(this.networkState.networkConditions.values());
    const torCondition = conditions.find(c => c.protocol === 'tor');
    const i2pCondition = conditions.find(c => c.protocol === 'i2p');
    
    if (torCondition && torCondition.availability > 0.8) {
      return 'MAXIMUM';
    } else if (i2pCondition && i2pCondition.availability > 0.8) {
      return 'ENHANCED';
    } else {
      return 'ESSENTIAL';
    }
  }
  
  /**
   * Update traffic normalizer based on network state
   */
  private updateTrafficNormalizer(): void {
    if (!this.trafficNormalizer) return;
    
    // Adjust traffic normalizer settings based on network state
    const options = {
      applyTimingNormalization: this.networkState.overallHealth > 0.7,
      generateCoverTraffic: this.networkState.securityLevel === 'MAXIMUM',
      fragmentMessages: this.networkState.trafficLoad > 0.8,
      addPadding: this.networkState.overallHealth < 0.8,
      useCorrelationPrevention: this.networkState.securityLevel !== 'ESSENTIAL',
      usePatternMatching: this.networkState.overallHealth > 0.6,
      useAdaptivePadding: true
    };
    
    // Update traffic normalizer options
    Object.assign(this.trafficNormalizer.options, options);
  }
  
  /**
   * Probe the Tor network for conditions
   */
  private async probeTorNetwork(): Promise<void> {
    // In a real implementation, this would send probes through the Tor network
    // to measure real-world conditions
    
    const condition = this.networkState.networkConditions.get('tor');
    if (!condition) return;
    
    // Simulate network condition updates
    condition.latency = this.simulateLatency(condition.latency, 500, 2000);
    condition.packetLoss = this.simulateValue(condition.packetLoss, 0, 0.1);
    condition.jitter = this.simulateValue(condition.jitter, 0, 100);
    condition.bandwidth = this.simulateValue(condition.bandwidth, 50000, 150000);
    condition.congestion = this.simulateValue(condition.congestion, 0, 0.5);
    condition.availability = this.simulateValue(condition.availability, 0.9, 1.0);
    condition.lastChecked = Date.now();
    
    // Update the network condition
    this.networkState.networkConditions.set('tor', condition);
    
    // Check for anomalies
    this.detectAnomalies('tor', condition);
  }
  
  /**
   * Probe the I2P network for conditions
   */
  private async probeI2PNetwork(): Promise<void> {
    // Similar to Tor, but for I2P
    const condition = this.networkState.networkConditions.get('i2p');
    if (!condition) return;
    
    // Simulate network condition updates
    condition.latency = this.simulateLatency(condition.latency, 200, 1500);
    condition.packetLoss = this.simulateValue(condition.packetLoss, 0, 0.08);
    condition.jitter = this.simulateValue(condition.jitter, 0, 80);
    condition.bandwidth = this.simulateValue(condition.bandwidth, 80000, 200000);
    condition.congestion = this.simulateValue(condition.congestion, 0, 0.4);
    condition.availability = this.simulateValue(condition.availability, 0.92, 1.0);
    condition.lastChecked = Date.now();
    
    // Update the network condition
    this.networkState.networkConditions.set('i2p', condition);
    
    // Check for anomalies
    this.detectAnomalies('i2p', condition);
  }
  
  /**
   * Probe the P2P network for conditions
   */
  private async probeP2PNetwork(): Promise<void> {
    // Similar to above, but for P2P
    const condition = this.networkState.networkConditions.get('p2p');
    if (!condition) return;
    
    // Simulate network condition updates
    condition.latency = this.simulateLatency(condition.latency, 100, 800);
    condition.packetLoss = this.simulateValue(condition.packetLoss, 0, 0.05);
    condition.jitter = this.simulateValue(condition.jitter, 0, 50);
    condition.bandwidth = this.simulateValue(condition.bandwidth, 100000, 500000);
    condition.congestion = this.simulateValue(condition.congestion, 0, 0.3);
    condition.availability = this.simulateValue(condition.availability, 0.95, 1.0);
    condition.lastChecked = Date.now();
    
    // Update the network condition
    this.networkState.networkConditions.set('p2p', condition);
    
    // Check for anomalies
    this.detectAnomalies('p2p', condition);
  }
  
  /**
   * Probe the clearnet for conditions
   */
  private async probeClearnetNetwork(): Promise<void> {
    // Similar to above, but for clearnet
    const condition = this.networkState.networkConditions.get('clearnet');
    if (!condition) return;
    
    // Simulate network condition updates
    condition.latency = this.simulateLatency(condition.latency, 50, 300);
    condition.packetLoss = this.simulateValue(condition.packetLoss, 0, 0.02);
    condition.jitter = this.simulateValue(condition.jitter, 0, 30);
    condition.bandwidth = this.simulateValue(condition.bandwidth, 500000, 1000000);
    condition.congestion = this.simulateValue(condition.congestion, 0, 0.2);
    condition.availability = this.simulateValue(condition.availability, 0.98, 1.0);
    condition.lastChecked = Date.now();
    
    // Update the network condition
    this.networkState.networkConditions.set('clearnet', condition);
    
    // Check for anomalies
    this.detectAnomalies('clearnet', condition);
  }
  
  /**
   * Detect anomalies in network conditions
   */
  private detectAnomalies(protocol: string, condition: NetworkCondition): void {
    const anomalies: NetworkAnomaly[] = [];
    
    // Check for high latency
    if (condition.latency > this.getLatencyThreshold(protocol)) {
      anomalies.push({
        type: NetworkAnomalyType.HIGH_LATENCY,
        protocol,
        severity: Math.min(1.0, condition.latency / (this.getLatencyThreshold(protocol) * 2)),
        timestamp: Date.now(),
        details: `High latency detected: ${condition.latency}ms`,
        resolved: false
      });
    }
    
    // Check for packet loss
    if (condition.packetLoss > 0.05) {
      anomalies.push({
        type: NetworkAnomalyType.PACKET_LOSS,
        protocol,
        severity: Math.min(1.0, condition.packetLoss * 10),
        timestamp: Date.now(),
        details: `Packet loss detected: ${condition.packetLoss * 100}%`,
        resolved: false
      });
    }
    
    // Check for congestion
    if (condition.congestion > 0.7) {
      anomalies.push({
        type: NetworkAnomalyType.CONGESTION,
        protocol,
        severity: Math.min(1.0, condition.congestion),
        timestamp: Date.now(),
        details: `Network congestion detected: ${condition.congestion * 100}%`,
        resolved: false
      });
    }
    
    // Check for bandwidth drops
    if (condition.bandwidth < this.getBandwidthThreshold(protocol)) {
      anomalies.push({
        type: NetworkAnomalyType.BANDWIDTH_DROP,
        protocol,
        severity: Math.min(1.0, 1 - (condition.bandwidth / this.getBandwidthThreshold(protocol))),
        timestamp: Date.now(),
        details: `Low bandwidth detected: ${Math.round(condition.bandwidth / 1024)}kbps`,
        resolved: false
      });
    }
    
    // Check for availability issues
    if (condition.availability < 0.9) {
      anomalies.push({
        type: NetworkAnomalyType.CONNECTION_FAILURE,
        protocol,
        severity: Math.min(1.0, 1 - condition.availability),
        timestamp: Date.now(),
        details: `Network availability issues: ${condition.availability * 100}%`,
        resolved: false
      });
    }
    
    // Emit anomaly events for new anomalies
    for (const anomaly of anomalies) {
      // Check if this is a new anomaly
      const existing = this.anomalies.find(a => 
        a.type === anomaly.type && 
        a.protocol === anomaly.protocol &&
        !a.resolved
      );
      
      if (!existing) {
        this.anomalies.push(anomaly);
        this.emit('network-anomaly', anomaly);
      }
    }
    
    // Update or resolve existing anomalies
    this.anomalies = this.anomalies.map(anomaly => {
      // Skip if already resolved or different protocol
      if (anomaly.resolved || anomaly.protocol !== protocol) {
        return anomaly;
      }
      
      // Check if the anomaly is still present
      let stillPresent = false;
      
      switch (anomaly.type) {
        case NetworkAnomalyType.HIGH_LATENCY:
          stillPresent = condition.latency > this.getLatencyThreshold(protocol);
          break;
          
        case NetworkAnomalyType.PACKET_LOSS:
          stillPresent = condition.packetLoss > 0.05;
          break;
          
        case NetworkAnomalyType.CONGESTION:
          stillPresent = condition.congestion > 0.7;
          break;
          
        case NetworkAnomalyType.BANDWIDTH_DROP:
          stillPresent = condition.bandwidth < this.getBandwidthThreshold(protocol);
          break;
          
        case NetworkAnomalyType.CONNECTION_FAILURE:
          stillPresent = condition.availability < 0.9;
          break;
      }
      
      // If the anomaly is resolved
      if (!stillPresent) {
        const resolved = {
          ...anomaly,
          resolved: true
        };
        
        // Emit anomaly resolved event
        this.emit('network-anomaly-resolved', resolved);
        
        return resolved;
      }
      
      return anomaly;
    });
  }
  
  /**
   * Get the latency threshold for a protocol
   */
  private getLatencyThreshold(protocol: string): number {
    switch (protocol) {
      case 'tor': return 2000; // 2 seconds
      case 'i2p': return 1500; // 1.5 seconds
      case 'p2p': return 800; // 800 ms
      case 'clearnet': return 300; // 300 ms
      default: return 1000; // 1 second
    }
  }
  
  /**
   * Get the bandwidth threshold for a protocol
   */
  private getBandwidthThreshold(protocol: string): number {
    switch (protocol) {
      case 'tor': return 50000; // 50 kbps
      case 'i2p': return 80000; // 80 kbps
      case 'p2p': return 100000; // 100 kbps
      case 'clearnet': return 500000; // 500 kbps
      default: return 100000; // 100 kbps
    }
  }
  
  /**
   * Simulate a value within a range and maintain some continuity with the previous value
   */
  private simulateValue(current: number, min: number, max: number): number {
    // Random walk with bounds
    const change = (Math.random() - 0.5) * ((max - min) / 10);
    const newValue = current + change;
    return Math.max(min, Math.min(max, newValue));
  }
  
  /**
   * Simulate latency with some variability
   */
  private simulateLatency(current: number, min: number, max: number): number {
    // Add some jitter to latency simulation
    const baseChange = (Math.random() - 0.5) * 100;
    // Occasional spikes
    const spike = (Math.random() < 0.05) ? Math.random() * 500 : 0;
    const newValue = current + baseChange + spike;
    return Math.max(min, Math.min(max, newValue));
  }
  
  /**
   * Check internet connection
   */
  private async checkInternetConnection(): Promise<boolean> {
    // In a real implementation, this would check for internet connectivity
    // For now, simulate with high probability of success
    return Math.random() < 0.98;
  }
  
  /**
   * Check if external addresses are available
   */
  private async checkExternalAddressAvailability(): Promise<boolean> {
    // In a real implementation, this would check if we can obtain external addresses
    // For now, simulate with high probability of success
    return Math.random() < 0.95;
  }
  
  /**
   * Detect NAT type
   */
  private async detectNatType(): Promise<string> {
    // In a real implementation, this would use STUN/TURN to detect NAT type
    // For now, return a random NAT type
    const natTypes = ['OPEN', 'FULL_CONE', 'RESTRICTED', 'PORT_RESTRICTED', 'SYMMETRIC'];
    return natTypes[Math.floor(Math.random() * natTypes.length)];
  }
  
  /**
   * Detect if a firewall is active
   */
  private async detectFirewall(): Promise<boolean> {
    // In a real implementation, this would try to detect firewall presence
    // For now, simulate with low probability
    return Math.random() < 0.15;
  }
  
  /**
   * Detect if a VPN is active
   */
  private async detectVpn(): Promise<boolean> {
    // In a real implementation, this would try to detect VPN usage
    // For now, simulate with medium probability
    return Math.random() < 0.3;
  }
  
  /**
   * Get the current network state
   */
  getNetworkState(): NetworkState {
    return { ...this.networkState };
  }
  
  /**
   * Get the network condition for a specific protocol
   */
  getNetworkCondition(protocol: string): NetworkCondition | undefined {
    return this.networkState.networkConditions.get(protocol);
  }
  
  /**
   * Get all active network anomalies
   */
  getActiveAnomalies(): NetworkAnomaly[] {
    return this.anomalies.filter(anomaly => !anomaly.resolved);
  }
  
  /**
   * Get network availability score for a protocol
   */
  getAvailabilityScore(protocol: string): number {
    const condition = this.networkState.networkConditions.get(protocol);
    return condition ? condition.availability : 0;
  }
  
  /**
   * Get the best protocol based on current network conditions
   */
  getBestProtocol(protocols: string[]): string | null {
    if (protocols.length === 0) {
      return null;
    }
    
    // Score each protocol based on conditions
    const scores = protocols.map(protocol => {
      const condition = this.networkState.networkConditions.get(protocol);
      if (!condition) {
        return { protocol, score: 0 };
      }
      
      // Calculate a score based on network conditions
      const latencyScore = Math.max(0, 1 - (condition.latency / this.getLatencyThreshold(protocol)));
      const packetLossScore = Math.max(0, 1 - (condition.packetLoss * 10));
      const bandwidthScore = Math.min(1, condition.bandwidth / this.getBandwidthThreshold(protocol));
      const congestionScore = Math.max(0, 1 - condition.congestion);
      const availabilityScore = condition.availability;
      
      // Weighted average of scores
      const score = (
        (latencyScore * 0.2) +
        (packetLossScore * 0.2) +
        (bandwidthScore * 0.2) +
        (congestionScore * 0.2) +
        (availabilityScore * 0.2)
      );
      
      return { protocol, score };
    });
    
    // Sort by score (highest first)
    scores.sort((a, b) => b.score - a.score);
    
    // Return the protocol with the highest score
    return scores[0].protocol;
  }
} 