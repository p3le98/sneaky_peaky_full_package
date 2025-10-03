import { SecurityTier, SecurityOptions, TrafficNormalizationStrategy } from '../types/security';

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

export const securityFeatures = {
  encryption: {
    title: 'Encryption',
    description: 'End-to-end encryption for all communications',
    icon: '🔒'
  },
  metadata: {
    title: 'Metadata Protection',
    description: 'Strips metadata from files and communications',
    icon: '📝'
  },
  fingerprint: {
    title: 'Fingerprint Protection',
    description: 'Prevents browser and device fingerprinting',
    icon: '👆'
  },
  tor: {
    title: 'Tor Network',
    description: 'Routes traffic through the Tor network',
    icon: '🌐'
  },
  bridges: {
    title: 'Tor Bridges',
    description: 'Uses Tor bridges to bypass network restrictions',
    icon: '🌉'
  },
  stealthMode: {
    title: 'Stealth Mode',
    description: 'Additional protections against traffic analysis',
    icon: '👻'
  },
  trafficNormalization: {
    title: 'Traffic Normalization',
    description: 'Disguises traffic patterns to prevent analysis',
    icon: '🔄'
  },
  coverTrafficGeneration: {
    title: 'Cover Traffic',
    description: 'Generates decoy traffic to mask real communications',
    icon: '🌫️'
  }
};

// Default traffic normalization configuration
export const defaultTrafficNormalizationConfig = {
  strategyConfigs: {
    none: {
      applyTimingNormalization: false,
      timingPrecision: 0,
      addPadding: false,
      fragmentMessages: false,
      fragmentationThreshold: 0,
      generateCoverTraffic: false,
      coverTrafficPatterns: 'browsing',
      coverTrafficIntensity: 'low',
      adaptToNetworkConditions: false,
      crossNetworkConsistency: false
    },
    basic: {
      applyTimingNormalization: true,
      timingPrecision: 50,
      addPadding: true,
      fragmentMessages: false,
      fragmentationThreshold: 2048,
      generateCoverTraffic: false,
      coverTrafficPatterns: 'browsing',
      coverTrafficIntensity: 'low',
      adaptToNetworkConditions: true,
      crossNetworkConsistency: false
    },
    advanced: {
      applyTimingNormalization: true,
      timingPrecision: 20,
      addPadding: true,
      fragmentMessages: true,
      fragmentationThreshold: 1024,
      generateCoverTraffic: true,
      coverTrafficPatterns: 'streaming',
      coverTrafficIntensity: 'medium',
      adaptToNetworkConditions: true,
      crossNetworkConsistency: true
    },
    maximum: {
      applyTimingNormalization: true,
      timingPrecision: 10,
      addPadding: true,
      fragmentMessages: true,
      fragmentationThreshold: 512,
      generateCoverTraffic: true,
      coverTrafficPatterns: 'quantum',
      coverTrafficIntensity: 'high',
      adaptToNetworkConditions: true,
      crossNetworkConsistency: true
    }
  }
}; 