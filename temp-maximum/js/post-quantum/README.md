# Post-Quantum Hybrid Encryption

This module implements a hybrid encryption system that combines classical and post-quantum cryptography for enhanced security against both classical and quantum adversaries.

## Features

- **CRYSTALS-Kyber** for key encapsulation (KEM)
- **SPHINCS+** for post-quantum signatures
- **ChaCha20-Poly1305** for symmetric encryption
- Browser WASM acceleration via WebAssembly SIMD

## Security Considerations

- The system uses a hybrid approach combining post-quantum and classical algorithms
- All cryptographic operations are performed in isolated contexts
- Keys are protected using hardware-backed security when available
- The implementation follows NIST PQC standards and recommendations

## Performance

The module includes performance metrics for all cryptographic operations:
- Kyber key generation, encapsulation, and decapsulation
- SPHINCS+ key generation, signing, and verification
- ChaCha20-Poly1305 encryption and decryption

## Usage

```typescript
import { PostQuantumHybridEncryption } from './hybrid-encryption';

// Initialize the encryption system
const pq = new PostQuantumHybridEncryption();
await pq.initialize();

// Generate a key pair
const keyPair = await pq.generateKeyPair();

// Encrypt data
const encrypted = await pq.encrypt(data, recipientPublicKey);

// Decrypt data
const decrypted = await pq.decrypt(encrypted, privateKey);

// Sign data
const signature = await pq.sign(data, privateKey);

// Verify signature
const isValid = await pq.verify(data, signature, publicKey);
```

## Dependencies

- liboqs.js for post-quantum primitives
- WebAssembly for performance optimization
- WebCrypto API for classical cryptography

## Notes

- The system is designed to be future-proof against quantum computing threats
- All cryptographic operations are performed in isolated contexts to prevent side-channel attacks
- The implementation includes fallback mechanisms for compatibility with older systems 