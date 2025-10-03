# Traffic Normalization API Documentation

## Legal Notice
This API documentation is subject to the following legal requirements:

1. **BSI Compliance**
   - Implementation complies with BSI-TR-02102 and BSI-TR-03111
   - All traffic normalization measures follow recommended standards
   - Regular audits ensure compliance with security requirements

2. **Export Control**
   - Traffic normalization features may be subject to export controls
   - International distribution requires compliance with applicable laws
   - Implementation must meet export approval requirements

## Overview

The Traffic Normalization API provides tools for preventing traffic analysis attacks through pattern normalization, obfuscation, and cover traffic generation. These tools help developers build applications that resist network surveillance and traffic fingerprinting.

## Core Components

### TrafficNormalizer

The primary class for normalizing network traffic patterns.

```typescript
/**
 * Options for traffic normalization
 */
export interface TrafficNormalizationOptions {
  // Whether to apply timing normalization
  applyTimingNormalization: boolean;
  
  // Whether to generate cover traffic
  generateCoverTraffic: boolean;
  
  // Whether to fragment messages
  fragmentMessages: boolean;
  
  // Whether to add padding to messages
  addPadding: boolean;
  
  // Timing precision (in milliseconds)
  timingPrecision: number;
  
  // Security level for normalization
  securityLevel: SecurityLevel;
  
  // Maximum size of message fragments (bytes)
  fragmentationThreshold?: number;
  
  // Protocol pattern to mimic (browsing, streaming, voip, quantum)
  coverTrafficPatterns?: 'browsing' | 'streaming' | 'voip' | 'quantum';
  
  // Level of cover traffic (low, medium, high)
  coverTrafficIntensity?: 'low' | 'medium' | 'high';
  
  // Dynamically adjust normalization based on observed network conditions
  adaptToNetworkConditions?: boolean;
  
  // Maintain consistent traffic patterns across all supported networks
  crossNetworkConsistency?: boolean;
}

/**
 * Main class for traffic pattern normalization
 */
export class TrafficNormalizer {
  /**
   * Create a new traffic normalizer
   * @param options Configuration options
   */
  constructor(options: Partial<TrafficNormalizationOptions>);
  
  /**
   * Normalize a message to protect against traffic analysis
   * @param data Original message data
   * @param securityLevel Optional security level override
   * @returns Normalized message data
   */
  async normalizeMessage(data: Uint8Array, securityLevel?: SecurityLevel): Promise<Uint8Array>;
  
  /**
   * Extract the original message from normalized data
   * @param data Normalized message data
   * @returns Original message content
   */
  async denormalizeMessage(data: Uint8Array): Promise<Uint8Array>;
  
  /**
   * Update normalizer configuration
   * @param options New options to apply
   */
  updateOptions(options: Partial<TrafficNormalizationOptions>): void;
  
  /**
   * Clean up resources
   */
  dispose(): void;
}
```

### NetworkIntegration

Provides integration between traffic normalization and network services.

```typescript
/**
 * Network integration options
 */
export interface NetworkIntegrationOptions {
  // Message batching options
  messageBatching: {
    enabled: boolean;
    maxBatchSize: number;
    maxWaitTime: number;
    minMessagesPerBatch: number;
  };
  
  // Security level
  securityLevel: SecurityLevel;
  
  // Traffic pattern to mimic
  trafficPattern?: TrafficPattern;
  
  // Whether to adapt to network conditions
  adaptToNetworkConditions: boolean;
  
  // Whether to maintain cross-network consistency
  maintainCrossNetworkConsistency: boolean;
}

/**
 * Network integration class
 */
export class NetworkIntegration {
  /**
   * Create a new network integration
   * @param options Integration options
   * @param trafficNormalizer Optional custom normalizer
   */
  constructor(options: Partial<NetworkIntegrationOptions>, trafficNormalizer?: TrafficNormalizer);
  
  /**
   * Process an outgoing message for normalized transmission
   * @param data Message data
   * @param networkId Network identifier
   * @param securityLevel Optional security level override
   * @returns Normalized message data
   */
  async processOutgoingMessage(
    data: Uint8Array, 
    networkId: string, 
    securityLevel?: SecurityLevel
  ): Promise<Uint8Array>;
  
  /**
   * Process an incoming message, extracting original content
   * @param data Normalized message data
   * @returns Original message content
   */
  async processIncomingMessage(data: Uint8Array): Promise<Uint8Array>;
  
  /**
   * Get current traffic statistics
   */
  getTrafficStats(): NetworkTrafficStats;
  
  /**
   * Analyze current traffic pattern and return fingerprint
   */
  analyzeTrafficPattern(): TrafficFingerprint;
  
  /**
   * Update integration options
   * @param options New options
   */
  updateOptions(options: Partial<NetworkIntegrationOptions>): void;
  
  /**
   * Clean up resources
   */
  dispose(): void;
}
```

## Usage Examples

### Basic Usage

```typescript
import { TrafficNormalizer } from '../obfuscation/traffic-normalizer';
import { SecurityLevel } from '../routing/smart-routing-manager';

// Create a normalizer with default options
const normalizer = new TrafficNormalizer();

// Normalize a message before sending
async function sendSecureMessage(message: Uint8Array) {
  // Apply normalization
  const normalizedMessage = await normalizer.normalizeMessage(
    message, 
    SecurityLevel.HIGH
  );
  
  // Send through secure channel
  await secureChannel.send(normalizedMessage);
}

// Process a received message
async function receiveSecureMessage(encryptedMessage: Uint8Array) {
  // Extract original content
  const originalContent = await normalizer.denormalizeMessage(encryptedMessage);
  return originalContent;
}
```

### Integration with Network Services

```typescript
import { NetworkIntegration } from '../obfuscation/network-integration';
import { SecurityLevel } from '../routing/smart-routing-manager';

// Create network integration
const networkIntegration = new NetworkIntegration({
  messageBatching: {
    enabled: true,
    maxBatchSize: 4096,
    maxWaitTime: 200,
    minMessagesPerBatch: 2
  },
  securityLevel: SecurityLevel.MAXIMUM,
  adaptToNetworkConditions: true
});

// Send message through network with normalization
async function sendThroughNetwork(data: Uint8Array, networkId: string) {
  const processedData = await networkIntegration.processOutgoingMessage(
    data,
    networkId,
    SecurityLevel.MAXIMUM
  );
  
  // Send through appropriate network
  return await networkService.send(networkId, processedData);
}

// Receive and process normalized message
async function receiveFromNetwork(data: Uint8Array) {
  return await networkIntegration.processIncomingMessage(data);
}
```

### Custom Configuration

```typescript
import { TrafficNormalizer } from '../obfuscation/traffic-normalizer';
import { SecurityLevel } from '../routing/smart-routing-manager';

// Create a custom configured normalizer
const customNormalizer = new TrafficNormalizer({
  securityLevel: SecurityLevel.STANDARD,
  applyTimingNormalization: true,
  generateCoverTraffic: false,
  fragmentMessages: true,
  addPadding: true,
  timingPrecision: 25
});

// Update configuration based on changing conditions
function updateNormalizerForBatteryLevel(batteryLevel: number) {
  if (batteryLevel < 20) {
    // Conserve battery
    customNormalizer.updateOptions({
      generateCoverTraffic: false,
      fragmentMessages: false
    });
  } else {
    // Full protection
    customNormalizer.updateOptions({
      generateCoverTraffic: true,
      fragmentMessages: true
    });
  }
}
```

## Integration with Tor and I2P

Both the Tor and I2P services have been updated to leverage traffic normalization:

```typescript
// Tor service with traffic normalization
const torService = new TorService({
  enableTrafficNormalization: true,
  securityLevel: SecurityLevel.HIGH
});

// I2P service with traffic normalization
const i2pService = new I2PService({
  enableTrafficNormalization: true,
  securityLevel: SecurityLevel.MAXIMUM
});
```

## Best Practices

1. **Match Security Levels**: Ensure traffic normalization security level matches your application's overall security requirements.

2. **Resource Management**: Higher security levels consume more resources. Consider device capabilities when configuring normalization.

3. **Network Conditions**: Enable `adaptToNetworkConditions` to optimize performance in varying network environments.

4. **Dispose Properly**: Always call `dispose()` when normalizer is no longer needed to clean up resources.

5. **Cross-Network Consistency**: Enable `maintainCrossNetworkConsistency` when using multiple network types to prevent correlation.

## Compliance Requirements

When implementing traffic normalization, ensure you meet these compliance requirements:

- [ ] Use appropriate security levels based on threat model
- [ ] Properly handle normalized data between endpoints
- [ ] Implement resource management and monitoring
- [ ] Conduct regular security testing against traffic analysis
- [ ] Document security measures for audit purposes

## Support and Contact

For technical support:
- Email: dev-support@sneakypeaky.de
- Documentation: docs.sneakypeaky.de
- Security Issues: security@sneakypeaky.de 