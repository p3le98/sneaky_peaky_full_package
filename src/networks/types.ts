export interface Peer {
    id: string;
    address: string;
    publicKey: string;
    metrics: NodeMetrics;
}

export interface NodeMetrics {
    uptime: number;
    bandwidth: number;
    jurisdictionalRisk: number;
}

export interface TunnelConfig {
    encryption: 'quantum-resistant' | 'post-quantum';
    protocol: 'tor' | 'i2p' | 'ipfs';
    timeout: number;
}

export interface TopologyConfig {
    maxNodes: number;
    minNodes: number;
    optimizationInterval: number;
} 