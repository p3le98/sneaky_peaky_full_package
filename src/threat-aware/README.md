# Threat-Aware Help System

A comprehensive security assistance system that provides ML-based threat detection, context-sensitive security guidance, and automated GPG key management.

## Features

### 1. ML-Based Attack Pattern Detection
- Uses ONNX runtime for local ML inference
- Detects common attack patterns in real-time
- Provides confidence scores and detailed threat descriptions
- Supports custom model integration

### 2. Context-Sensitive Security Guidance
- Generates tailored security recommendations based on context
- Maps detected threats to CVE IDs
- Provides detailed remediation steps
- Includes incident response playbooks

### 3. GPG Key Management
- Automated GPG revocation certificate generation
- Key compromise handling
- Revocation status tracking
- Secure key management workflows

## Components

### AttackPatternDetector
- Handles ML model loading and inference
- Processes input data and detects threat patterns
- Returns detailed threat information with confidence scores

### CVERemediationMapper
- Maps detected threats to CVE IDs
- Provides detailed remediation steps
- Generates incident response playbooks
- Caches CVE information for performance

### GPGRevocationGenerator
- Generates GPG revocation certificates
- Handles key revocation process
- Tracks revoked keys
- Supports multiple revocation reasons

### ThreatAwareHelpSystem
- Main integration point for all components
- Provides high-level threat analysis
- Generates context-sensitive security guidance
- Handles key compromise scenarios

## Usage

```typescript
// Initialize the system
const helpSystem = new ThreatAwareHelpSystem(
    'path/to/model.onnx',
    'gpg' // optional GPG path
);

// Analyze threats
const { patterns, remediations } = await helpSystem.analyzeThreats(inputData);

// Generate security guidance
const guidance = await helpSystem.generateSecurityGuidance(
    { isWebApplication: true, hasSensitiveData: true },
    'HIGH'
);

// Handle key compromise
await helpSystem.handleKeyCompromise(
    'keyId',
    'key-compromised'
);
```

## Requirements

- Node.js 16+
- ONNX Runtime
- GPG installed and configured
- Access to NVD API for CVE information

## Installation

1. Install dependencies:
```bash
npm install onnxruntime-node node-gpg axios natural jsonwebtoken crypto-js winston
```

2. Configure GPG:
```bash
gpg --gen-key
```

3. Set up environment variables:
```bash
export NVD_API_KEY=your_api_key
```

## Security Considerations

- Keep ML models up to date
- Regularly update CVE database
- Secure GPG key storage
- Implement proper access controls
- Monitor system logs for suspicious activity

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

MIT License - See LICENSE file for details 