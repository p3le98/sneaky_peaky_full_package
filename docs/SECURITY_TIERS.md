# Security Tiers Documentation

## Overview

Sneaky Peaky implements a tiered security approach, allowing users to select the level of security that best fits their needs and hardware capabilities. Each tier builds upon the previous one, adding additional security features and protections.

## Security Tier Structure

The application offers three security tiers:

### 1. Essential Tier (~50MB)

**Core Features:**
- Standard PGP encryption for emails
- Key management and generation
- Basic secure messaging
- Self-destructing messages
- Autocrypt integration for opportunistic encryption
- DNS-based key discovery (lightweight implementation)

**Implementation Details:**
- Loaded by default on application startup
- Minimal resource requirements
- Compatible with all supported devices
- Implemented in `js/self-destruct.js`, `js/key-discovery.js`, and core encryption modules

### 2. Enhanced Tier (~35MB)

**Additional Features:**
- All Essential tier features
- ChaCha20 stream cipher encryption
- X25519 key exchange
- Poly1305 message authentication
- Subject line and header obfuscation
- Time variance for sending
- Dummy traffic generation
- Enhanced metadata protection
- Traffic morphing and timing randomization

**Implementation Details:**
- Dynamically loaded when selected via the feature-loader's `loadTierFeatures('enhanced')`
- Implemented in `js/crypto/enhanced/chacha20.ts`, `js/crypto/enhanced/x25519.ts`, `js/crypto/enhanced/poly1305.ts`, and other enhanced modules
- Requires moderate system resources
- Optimized for modern browsers with WebCrypto API support

### 3. Maximum Tier (~500MB)

**Additional Features:**
- All Enhanced tier features
- Tor network integration
- Circuit management
- Multiple transport methods
- Bridge support
- Advanced cryptographic algorithms
- TensorFlow-based traffic analysis
- WebAuthn support for hardware-backed key security
- WASM-optimized Tor circuit creation

**Implementation Details:**
- Dynamically loaded when selected via the feature-loader's `loadTierFeatures('maximum')`
- Implemented in `js/tor-service.js`, `js/webauthn-manager.js`, `wasm/optimized-circuits.js`, and related modules
- Features like TensorFlow are loaded with dynamic imports using webpack chunk separation
- Requires significant system resources
- Substantial performance impact on lower-end devices

## Feature Dependencies

```
Essential Tier
├── Self-destruct messages
├── PGP encryption
├── Key management
├── Autocrypt integration
└── DNS-based key discovery (basic)

Enhanced Tier
├── All Essential tier features
├── ChaCha20 encryption
├── X25519 key exchange
├── Poly1305 MAC
├── Metadata protection
├── Dummy traffic generation
├── Traffic morphing
└── Timing randomization

Maximum Tier
├── All Enhanced tier features
├── Tor integration
├── Advanced circuit management
├── TensorFlow analysis
├── WebAuthn integration
└── WASM-optimized circuits
```

## Dynamic Loading Implementation

The feature-loader module (`js/feature-loader.js`) manages the dynamic loading and unloading of features:

1. **Feature Registry:** Features are registered with their ID, load/unload functions, dependencies, and security tier
2. **Tier-based Loading:** The `loadTierFeatures(tier)` function loads all features for a specified tier and its lower tiers
3. **Dependency Management:** When loading a feature, all its dependencies are automatically loaded first
4. **Unloading Higher Tiers:** When switching to a lower tier, features from higher tiers are automatically unloaded
5. **Code Splitting:** Webpack chunk naming is used to ensure features are properly separated in the build

Example of registering a feature:
```javascript
registerFeature(
  'feature-id',
  async () => { /* Load the feature */ },
  async () => { /* Unload the feature */ },
  ['dependency1', 'dependency2'],
  'enhanced' // Tier this feature belongs to
);
```

## Security Considerations

- Each tier increases the security level but also the resource usage
- Higher tiers may impact performance on less capable devices
- When upgrading tiers, only the additional features are loaded
- When downgrading tiers, higher-tier features are unloaded to reduce attack surface
- Large dependencies like TensorFlow are only loaded when explicitly required

## Implementation Architecture

The security tier implementation follows these principles:

1. **Progressive Enhancement:** Features are loaded incrementally as needed
2. **Code Isolation:** Each security tier's code is isolated to reduce attack surface
3. **Dynamic Loading:** Features are loaded only when selected by the user
4. **Resource Efficiency:** Resources are allocated based on the selected security tier
5. **Webpack Chunking:** Large modules are split into separate chunks using webpack's code splitting

## User Experience Considerations

- Users can switch between tiers at any time
- The UI adapts to show only the features available in the current tier
- Performance metrics are monitored and displayed for each tier
- Storage requirements are clearly communicated to the user

## Performance Characteristics

| Feature | Essential | Enhanced | Maximum |
|---------|-----------|----------|---------|
| Startup Time | Fast | Moderate | Slow |
| Memory Usage | Low | Medium | High |
| CPU Usage | Low | Medium | High |
| Battery Impact | Minimal | Moderate | Significant |
| Storage | ~50MB | ~35MB | ~100MB |

## Packaging Strategy

For optimized distribution, the extension is available in three separate packages:

1. **Essential Package:** Contains only the essential features (~20MB)
2. **Enhanced Package:** Contains essential and enhanced features (~35MB)
3. **Maximum Package:** Contains all features (~100MB)

Users should download the package that matches their security needs.

## Future Improvements

- Further modularization of features within each tier
- Improved performance for Tor integration
- More granular feature selection within tiers
- Reduced TensorFlow model size through quantization and pruning 