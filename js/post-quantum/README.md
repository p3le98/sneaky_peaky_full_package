# Post-Quantum Hybrid Encryption

This module implements a hybrid encryption system that combines classical and post-quantum cryptography for enhanced security against both classical and quantum adversaries.

## Features

- **CRYSTALS-Kyber** for key encapsulation (KEM)
- **SPHINCS+** for post-quantum signatures
- **Custom hybrid packet format** for secure message exchange
- **Browser WASM acceleration** via WebAssembly SIMD
- **Zero-copy buffers** for improved performance
- **Fallback to classical encryption** if PQ is unavailable
- **Performance benchmarking** against WebCrypto

## Components

- `hybrid-encryption.ts`: Main module implementing hybrid encryption
- `pq-wasm.ts`: WebAssembly module for SIMD acceleration
- `benchmark.ts`: Performance benchmarking against WebCrypto
- `test.ts`: Test suite for correctness and security

## Installation

```bash
npm install @sneaky-peaky/post-quantum
```

## Usage

### Basic Usage

```typescript
import { PostQuantumHybridEncryption } from '@sneaky-peaky/post-quantum';

// Initialize the encryption system
const pq = new PostQuantumHybridEncryption();
await pq.initialize({
  useWasm: true,
  pqOnly: false,
  benchmark: true
});

// Generate a key pair
const keyPair = await pq.generateKeyPair();

// Encrypt a message
const message = new TextEncoder().encode('Hello, world!');
const encrypted = await pq.encrypt(message, keyPair.publicKey);

// Decrypt the message
const decrypted = await pq.decrypt(encrypted, keyPair.secretKey);
const decoded = new TextDecoder().decode(decrypted);

// Sign a message
const signature = await pq.sign(message, keyPair.secretKey);

// Verify a signature
const isValid = await pq.verify(message, signature, keyPair.publicKey);

// Clean up resources
pq.cleanup();
```

### Performance Benchmarking

```typescript
import { PostQuantumBenchmark } from '@sneaky-peaky/post-quantum';

// Initialize the benchmark
const benchmark = new PostQuantumBenchmark({
  iterations: 100,
  keySizes: [2048, 3072, 4096],
  messageSizes: [1024, 4096, 16384],
  useWasm: true,
  useSimd: true
});

// Run the benchmark
const results = await benchmark.run();

// Generate a report
const report = benchmark.generateReport(results);
console.log(report);

// Clean up resources
benchmark.cleanup();
```

### Testing

```typescript
import { PostQuantumTest } from '@sneaky-peaky/post-quantum';

// Initialize the test
const test = new PostQuantumTest({
  iterations: 100,
  keySizes: [2048, 3072, 4096],
  messageSizes: [1024, 4096, 16384],
  useWasm: true,
  useSimd: true,
  benchmark: true
});

// Run the tests
await test.run();

// Clean up resources
test.cleanup();
```

## Security Considerations

- The implementation uses a hybrid approach, combining classical and post-quantum cryptography for enhanced security.
- CRYSTALS-Kyber is used for key encapsulation, providing security against quantum computers.
- SPHINCS+ is used for post-quantum signatures, offering security against quantum attacks.
- The system includes a fallback to classical encryption if post-quantum algorithms are unavailable.
- All cryptographic operations are performed in a secure environment with proper memory management.
- The implementation includes comprehensive testing for correctness and security.

## Performance

The implementation is optimized for performance using WebAssembly SIMD acceleration. Performance benchmarks compare post-quantum operations against classical WebCrypto operations:

- Kyber vs RSA key generation
- SPHINCS+ vs ECDSA signatures
- Hybrid encryption vs AES-GCM

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the MIT License - see the LICENSE file for details. 