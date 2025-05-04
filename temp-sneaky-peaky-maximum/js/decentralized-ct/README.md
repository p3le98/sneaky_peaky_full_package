# Decentralized Certificate Transparency System

A complete implementation of a decentralized Certificate Transparency system using blockchain-anchored CT logs, Merkle mountain range proofs, a gossip protocol, and hardware-backed attestation.

## Features

- **Blockchain-Anchored CT Logs**: CT logs are anchored to the Celo blockchain for immutability and transparency.
- **Merkle Mountain Range Proofs**: Efficient proof generation and verification using sparse Merkle trees.
- **Gossip Protocol**: Decentralized synchronization of CT logs between nodes.
- **Hardware-Backed Attestation**: WebAuthn-based attestation for hardware-bound certificates.
- **Gas-Optimized Smart Contracts**: Efficient storage and verification of CT data on the blockchain.
- **WASM Acceleration**: Rust-based WASM implementation for high-performance Merkle tree operations.
- **TypeScript Support**: Full TypeScript support for type safety and better developer experience.

## Components

- **blockchain/celo-ct.ts**: Celo blockchain integration for CT logs.
- **merkle/sparse_merkle.rs**: Rust-based WASM implementation of sparse Merkle trees.
- **merkle/sparse_merkle.ts**: TypeScript wrapper for the WASM module.
- **gossip/gossip.ts**: Gossip protocol for CT log synchronization.
- **webauthn/attestation.ts**: WebAuthn-based attestation for hardware-bound certificates.
- **contracts/CTLog.sol**: Solidity smart contract for CT logs.
- **contracts/CTLogContract.ts**: TypeScript interface for the smart contract.

## Installation

```bash
# Install dependencies
npm install

# Build the WASM module
npm run build:wasm

# Build the TypeScript code
npm run build
```

## Usage

### Initialize the System

```typescript
import { DecentralizedCT, DecentralizedCTConfig } from './src';

const config: DecentralizedCTConfig = {
  celoCT: {
    networkUrl: 'https://alfajores.infura.io/v3/YOUR_API_KEY',
    contractAddress: '0x...',
  },
  merkleTree: {
    useSimd: true,
  },
  gossip: {
    maxPeers: 10,
    gossipInterval: 5000,
    maxEntriesPerRound: 100,
    peerTimeout: 30000,
    verifyProofs: true,
  },
  webauthn: {
    rpId: 'example.com',
    rpName: 'Example CT Log',
    userId: 'user123',
    userName: 'user@example.com',
    userDisplayName: 'User',
    challengeLength: 32,
    timeout: 60000,
    requireResidentKey: true,
    requireUserVerification: true,
  },
};

const ct = new DecentralizedCT(config);
await ct.initialize();
```

### Add Entries to the CT Log

```typescript
// Add a new entry
const data = new TextEncoder().encode('Hello, CT!');
const index = await ct.addEntry(data);

// Get a proof for the entry
const [leaf, proof] = ct.getProof(index);

// Verify the proof
const isValid = ct.verifyProof(leaf, proof, index);
```

### Manage Peers

```typescript
// Add a peer
ct.addPeer('peer1', 'https://peer1.example.com');

// Remove a peer
ct.removePeer('peer1');
```

### Clean Up Resources

```typescript
// Clean up resources when done
ct.cleanup();
```

## Security Considerations

- **Hardware-Bound Attestation**: Certificates are bound to hardware security modules using WebAuthn.
- **Merkle Proofs**: All entries in the CT log are accompanied by Merkle proofs for verification.
- **Blockchain Anchoring**: CT logs are anchored to the Celo blockchain for immutability.
- **Gossip Protocol**: The gossip protocol ensures consistency between nodes and prevents forking.

## Performance Optimizations

- **WASM Acceleration**: The sparse Merkle tree implementation is written in Rust and compiled to WASM for high performance.
- **SIMD Support**: The WASM module supports SIMD acceleration for faster hash operations.
- **Gas Optimization**: The smart contract is optimized for gas efficiency using calldata storage and sparse Merkle trees.
- **Pull-Based Gossip**: The gossip protocol uses a pull-based approach to minimize network traffic.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the MIT License - see the LICENSE file for details. 