/**
 * Security tier levels for the application
 * Used across various security modules to configure protection levels
 */
export type SecurityTier = 'essential' | 'enhanced' | 'maximum';

/**
 * Traffic normalization strategy options
 */
export type TrafficNormalizationStrategy = 'none' | 'basic' | 'advanced' | 'maximum';

/**
 * Security options for different tiers
 */
export interface SecurityOptions {
  // Core Encryption
  encryption: boolean;
  perfectForwardSecrecy: boolean;
  postQuantum: boolean;
  
  // Privacy Features
  metadata: boolean;
  anonymousRouting: boolean;
  fingerprint: boolean;
  
  // Network Features
  tor: boolean;
  bridges: boolean;
  stealthMode: boolean;
  
  // Traffic Normalization
  trafficNormalization: boolean;
  trafficNormalizationStrategy: TrafficNormalizationStrategy;
  coverTrafficGeneration: boolean;
  
  // Advanced Protections
  metadataProtectionLevel: 'basic' | 'comprehensive' | 'complete';
  routingStrategy: 'direct' | 'smart' | 'anonymous';
  quantumResistance: boolean;
  
  // Maximum Tier Features
  zeroKnowledgeProof: boolean;
  airGapProtocol: boolean;
}

/**
 * Security configuration based on security tier
 */
export const securityConfig: Record<SecurityTier, SecurityOptions> = {
  essential: {
    encryption: true,
    metadata: true,
    fingerprint: true,
    tor: true,
    bridges: true,
    stealthMode: false,
    perfectForwardSecrecy: false,
    postQuantum: false,
    anonymousRouting: false,
    trafficNormalization: false,
    trafficNormalizationStrategy: 'none',
    coverTrafficGeneration: false,
    metadataProtectionLevel: 'basic',
    routingStrategy: 'direct',
    quantumResistance: false,
    zeroKnowledgeProof: false,
    airGapProtocol: false
  },
  enhanced: {
    encryption: true,
    metadata: true,
    fingerprint: true,
    tor: true,
    bridges: true,
    stealthMode: true,
    perfectForwardSecrecy: true,
    postQuantum: false,
    anonymousRouting: false,
    trafficNormalization: true,
    trafficNormalizationStrategy: 'basic',
    coverTrafficGeneration: false,
    metadataProtectionLevel: 'comprehensive',
    routingStrategy: 'smart',
    quantumResistance: false,
    zeroKnowledgeProof: false,
    airGapProtocol: false
  },
  maximum: {
    encryption: true,
    metadata: true,
    fingerprint: true,
    tor: true,
    bridges: true,
    stealthMode: true,
    perfectForwardSecrecy: true,
    postQuantum: true,
    anonymousRouting: true,
    trafficNormalization: true,
    trafficNormalizationStrategy: 'maximum',
    coverTrafficGeneration: true,
    metadataProtectionLevel: 'complete',
    routingStrategy: 'anonymous',
    quantumResistance: true,
    zeroKnowledgeProof: true,
    airGapProtocol: true
  }
};

/**
 * Tor configuration options
 */
export interface TorConfig {
  transportType: 'obfs4' | 'meek' | 'snowflake' | 'vanilla';
  stealthMode: boolean;
  bridges?: {
    address: string;
    port: number;
    fingerprint: string;
    transportType: 'obfs4' | 'meek' | 'snowflake' | 'vanilla';
  }[];
  retryAttempts: number;
  timeout: number;
  circuitRotationInterval: number;
  bridgeRotationInterval: number;
  maxCircuits: number;
  maxMessageCount: number;
  maxCircuitAge: number;
  enableTrafficNormalization?: boolean;
}

/**
 * Traffic normalization configuration
 */
export interface TrafficNormalizationConfig {
  enabled: boolean;
  strategy: TrafficNormalizationStrategy;
  
  // Timing normalization
  applyTimingNormalization: boolean;
  timingPrecision: number;
  
  // Size normalization
  addPadding: boolean;
  fragmentMessages: boolean;
  fragmentationThreshold: number;
  
  // Cover traffic
  generateCoverTraffic: boolean;
  coverTrafficPatterns: 'browsing' | 'streaming' | 'voip' | 'quantum';
  coverTrafficIntensity: 'low' | 'medium' | 'high';
  
  // Advanced settings
  adaptToNetworkConditions: boolean;
  crossNetworkConsistency: boolean;
} 