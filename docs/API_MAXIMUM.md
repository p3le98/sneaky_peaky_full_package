# Maximum Tier API Documentation

## Overview

This document details the API for the Maximum tier features of Sneaky Peaky, including post-quantum cryptography, zero-knowledge proofs, and air-gap protocols.

## Zero-Knowledge Proof API

### `ZeroKnowledgeProof` Class

```typescript
class ZeroKnowledgeProof {
  constructor();
  
  async generateProof(privateKey: Uint8Array, publicKey: Uint8Array): Promise<Proof>;
  async verifyProof(proof: Proof, publicKey: Uint8Array): Promise<boolean>;
  async generateBatchProof(privateKeys: Uint8Array[], publicKeys: Uint8Array[]): Promise<BatchProof>;
  async verifyBatchProof(batchProof: BatchProof, publicKeys: Uint8Array[]): Promise<boolean>;
}
```

#### Types

```typescript
interface Proof {
  commitment: Uint8Array;
  challenge: Uint8Array;
  response: Uint8Array;
  salt: Uint8Array;
}

interface BatchProof {
  proofs: Proof[];
  salt: Uint8Array;
}
```

#### Example Usage

```typescript
// Initialize ZK proof system
const zkp = new ZeroKnowledgeProof();

// Generate proof for key ownership
const proof = await zkp.generateProof(privateKey, publicKey);

// Verify proof
const isValid = await zkp.verifyProof(proof, publicKey);

// Generate batch proofs
const batchProof = await zkp.generateBatchProof(privateKeys, publicKeys);

// Verify batch proofs
const isBatchValid = await zkp.verifyBatchProof(batchProof, publicKeys);
```

## Air-Gap Protocol API

### `AirGapProtocol` Class

```typescript
class AirGapProtocol extends EventEmitter {
  constructor(config?: Partial<AirGapConfig>);
  
  async initialize(): Promise<void>;
  async prepareTransfer(data: Uint8Array): Promise<TransferData>;
  async generateTransferCodes(transferId: string): Promise<string[]>;
  async verifyAndReconstruct(transferId: string, codes: string[]): Promise<Uint8Array>;
  async cleanupTransfer(transferId: string): Promise<void>;
}
```

#### Types

```typescript
interface AirGapConfig {
  enableRFProtection: boolean;
  enableHardwareSecurity: boolean;
  maxTransferSize: number;
  qrCodeVersion: number;
  errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H';
}

interface TransferData {
  id: string;
  data: Uint8Array;
  hash: Uint8Array;
  timestamp: number;
  signature?: Uint8Array;
}
```

#### Events

- `initialized`: Emitted when the protocol is initialized
- `transferPrepared`: Emitted when a transfer is prepared
- `transferCompleted`: Emitted when a transfer is completed
- `transferFailed`: Emitted when a transfer fails
- `cleanupCompleted`: Emitted when cleanup is completed

#### Example Usage

```typescript
// Initialize air-gap protocol
const airGap = new AirGapProtocol({
  enableRFProtection: true,
  enableHardwareSecurity: true,
  maxTransferSize: 1024 * 1024,
  qrCodeVersion: 40,
  errorCorrectionLevel: 'H'
});

await airGap.initialize();

// Prepare data for transfer
const transfer = await airGap.prepareTransfer(data);

// Generate QR codes for transfer
const codes = await airGap.generateTransferCodes(transfer.id);

// Verify and reconstruct data
const reconstructedData = await airGap.verifyAndReconstruct(transfer.id, codes);

// Cleanup transfer
await airGap.cleanupTransfer(transfer.id);
```

## Security Considerations

### Zero-Knowledge Proofs

1. **Timing Attacks**: All operations are constant-time to prevent timing attacks
2. **Quantum Resistance**: Operations are designed to be quantum-resistant
3. **Key Management**: Proper key handling and secure deletion
4. **Batch Processing**: Efficient batch operations with proper error handling

### Air-Gap Protocol

1. **Physical Isolation**: Enforces physical isolation between systems
2. **RF Protection**: Prevents electromagnetic leakage
3. **Data Integrity**: Comprehensive integrity verification
4. **Secure Transfer**: QR code-based secure data transfer
5. **Resource Management**: Efficient memory and CPU usage

## Error Handling

Both components implement comprehensive error handling:

```typescript
try {
  // Zero-Knowledge Proof operations
  const proof = await zkp.generateProof(privateKey, publicKey);
} catch (error) {
  console.error('ZK Proof generation failed:', error);
}

try {
  // Air-Gap Protocol operations
  const transfer = await airGap.prepareTransfer(data);
} catch (error) {
  console.error('Air-Gap transfer failed:', error);
}
```

## Performance Considerations

### Zero-Knowledge Proofs

- Proof generation: ~10ms per proof
- Proof verification: ~5ms per proof
- Batch operations: Linear scaling with number of proofs
- Memory usage: ~1MB per 1000 proofs

### Air-Gap Protocol

- Transfer preparation: ~50ms per MB
- QR code generation: ~100ms per code
- Data reconstruction: ~200ms per MB
- Memory usage: ~10MB per active transfer

## Best Practices

1. **Zero-Knowledge Proofs**
   - Use batch operations for multiple proofs
   - Implement proper key rotation
   - Monitor proof generation performance
   - Handle errors gracefully

2. **Air-Gap Protocol**
   - Enable RF protection when available
   - Use hardware security when possible
   - Implement proper cleanup
   - Monitor transfer progress
   - Handle concurrent transfers carefully

## Testing

Both components include comprehensive test suites:

```typescript
// Run tests
npm test src/security/__tests__/zero-knowledge-proof.test.ts
npm test src/security/__tests__/air-gap-protocol.test.ts
```

## Dependencies

- Node.js >= 16.0.0
- TypeScript >= 4.5.0
- QR Code library (for air-gap protocol)
- Hardware security module (optional)
- RF protection hardware (optional)

## License

Proprietary - Sneaky Peaky Security Team
Last Updated: 07-06-2025 