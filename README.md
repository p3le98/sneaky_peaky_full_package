# Sneaky Peaky - Secure P2P Key Exchange

A secure peer-to-peer key exchange system with zero-knowledge proofs and QR code verification. Built with TypeScript and libp2p.

## Features

- 🔐 Secure key exchange using libp2p with Noise Protocol
- 🎯 Zero-knowledge proofs for key ownership verification
- 📱 QR code-based offline verification
- 🌐 Trustless key discovery via DHT sharding
- 💾 Secure key storage with IndexedDB and WebLocks
- 🎨 Animated QR codes via WebAssembly
- 🔄 Automatic key rotation and expiration
- 🛡️ Memory-hardened key storage

## Installation

```bash
npm install sneaky-peaky
```

## Usage

### Basic Key Exchange

```typescript
import { P2PKeyExchange } from 'sneaky-peaky';

// Initialize the key exchange system
const keyExchange = new P2PKeyExchange({
  bootstrapNodes: [
    '/dns4/bootstrap-1.example.com/tcp/443/wss/p2p/QmBootstrap1',
    '/dns4/bootstrap-2.example.com/tcp/443/wss/p2p/QmBootstrap2'
  ]
});

// Start the key exchange system
await keyExchange.start();

// Initiate a key exchange with a peer
const peerId = 'QmPeer...';
const { publicKey, proof } = await keyExchange.initiateKeyExchange(peerId);

// Verify the key exchange using QR code
const qrCode = await keyExchange.verifyKeyExchange(peerId, publicKey, proof);
```

### QR Code Verification

```typescript
import { QRCodeGenerator } from 'sneaky-peaky';

// Initialize the QR code generator
const qrGenerator = new QRCodeGenerator();

// Generate a static QR code
const staticQR = await qrGenerator.generateQRCode(data, {
  size: 256,
  margin: 4,
  errorCorrectionLevel: 'H',
  color: '#000000',
  background: '#ffffff'
});

// Generate an animated QR code
const animatedQR = await qrGenerator.generateAnimatedQRCode(data, {
  size: 256,
  margin: 4,
  frameCount: 10,
  frameDelay: 100,
  loop: true
});
```

### DHT Key Discovery

```typescript
import { DHTSharding } from 'sneaky-peaky';

// Initialize the DHT sharding system
const dht = new DHTSharding({
  bootstrapNodes: [
    '/dns4/bootstrap-1.example.com/tcp/443/wss/p2p/QmBootstrap1',
    '/dns4/bootstrap-2.example.com/tcp/443/wss/p2p/QmBootstrap2'
  ]
});

// Store a key in the DHT
await dht.storeKey(peerId, publicKey, metadata);

// Retrieve a key from the DHT
const key = await dht.retrieveKey(peerId);
```

## Architecture

The system consists of several key components:

1. **P2P Key Exchange**: Manages the key exchange process using libp2p with the Noise Protocol
2. **Zero-Knowledge Proof**: Provides proof of key ownership without revealing the actual keys
3. **QR Code Generator**: Generates static and animated QR codes for offline verification
4. **DHT Sharding**: Implements trustless key discovery using a sharded DHT
5. **Key Store**: Manages secure key storage with IndexedDB and WebLocks

## Security Features

- End-to-end encryption using the Noise Protocol
- Zero-knowledge proofs for key ownership verification
- Memory-hardened key storage
- Automatic key rotation and expiration
- Trustless key discovery via DHT sharding
- QR code-based offline verification

## Development

### Prerequisites

- Node.js >= 16.0.0
- npm >= 7.0.0

### Setup

```bash
# Clone the repository
git clone https://github.com/yourusername/sneaky-peaky.git
cd sneaky-peaky

# Install dependencies
npm install

# Build the project
npm run build

# Run tests
npm test

# Run linter
npm run lint
```

### Project Structure

```
sneaky-peaky/
├── js/
│   ├── key-exchange/
│   │   ├── p2p-key-exchange.ts
│   │   ├── key-store.ts
│   │   ├── zero-knowledge-proof.ts
│   │   ├── qr-code-generator.ts
│   │   ├── dht-sharding.ts
│   │   └── types.ts
│   └── index.ts
├── dist/
├── tests/
├── package.json
├── tsconfig.json
└── README.md
```

## License

MIT

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request 

# Security Linting System

This repository contains a comprehensive security linting system that integrates multiple tools and practices to ensure code security and best practices.

## Components

### 1. Semgrep with Custom Rules
- Custom PGP/anon ruleset for cryptographic operations
- TypeScript-specific security rules
- SARIF report generation for GitHub integration

### 2. WebAssembly Memory Safety
- Memory bounds checking
- Null pointer detection
- Use-after-free detection
- Buffer overflow prevention
- Stack overflow protection
- Memory leak detection

### 3. Tor Best Practices
- Circuit validation
- Exit node verification
- Entry node security
- DNS leak prevention
- WebRTC leak detection
- TLS fingerprinting checks
- Tor browser fingerprinting protection

### 4. Auto-fixing Vulnerabilities
- Cryptographic operation hardening
- Secure storage wrappers
- Safe DOM manipulation
- Secure worker implementation
- Encrypted IndexedDB usage
- Memory-safe WebAssembly loading
- Hardened Tor connections
- Encrypted GunDB implementation

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure GitHub Actions:
- The workflow is automatically configured in `.github/workflows/security-lint.yml`
- Runs on push to main and pull requests
- Daily scheduled runs at midnight

3. Configure linting tools:
- Semgrep: `.semgrep.yml`
- WebAssembly: `.wasm-lint.yml`
- Tor: `.onionlinter.yml`
- Auto-fix: `.sparse.yml`

## Usage

### Manual Run
```bash
# Run all security checks
npm run security-check

# Run specific checks
npm run semgrep
npm run wasm-lint
npm run onionlinter
npm run sparse-check
```

### GitHub Integration
- Security reports are automatically generated
- SARIF results are uploaded to GitHub
- Vulnerabilities are tracked in the security tab

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

MIT License - see LICENSE file for details 