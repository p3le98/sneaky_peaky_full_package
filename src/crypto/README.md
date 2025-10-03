# Post-Quantum Hybrid Cryptography Implementation

This directory contains the cryptographic implementation for the secure messaging system, featuring post-quantum resistance through a hybrid approach.

## Overview

The messaging system implements a hybrid cryptographic approach combining traditional elliptic curve cryptography (X25519) with post-quantum cryptography (CRYSTALS-Kyber) to provide security against both classical and quantum computer attacks.

### Key Features

- **Hybrid Quantum-Resistant Double Ratchet**: Combines traditional Double Ratchet protocol with post-quantum Kyber for quantum resistance
- **Perfect Forward Secrecy**: Messages remain secure even if the long-term keys are compromised
- **Post-Quantum Security**: Resistant to attacks from quantum computers
- **Metadata Protection**: Message metadata is protected through encryption and obfuscation
- **Multiple Security Levels**: Configurable security levels for different use cases

## Security Design

The security architecture is based on the following components:

### HybridQuantumRatchet

Implements a quantum-resistant version of the Double Ratchet protocol by:
- Maintaining both classical (X25519) and post-quantum (Kyber) key pairs
- Combining the shared secrets from both approaches
- Using domain separation for key diversification
- Implementing constant-time operations to prevent timing attacks

### HybridQuantumSessionManager

Manages secure sessions between participants with:
- Key generation for both classical and post-quantum cryptography
- Session initialization, persistence, and recovery
- Message encryption and decryption
- State management

### EncryptionService

Provides a high-level API for messaging with:
- Chat initialization with appropriate security levels
- Message encryption with metadata protection
- Message decryption with metadata unprotection
- Security level enforcement and verification

## Implementation Details

### Classical Cryptography

- **X25519**: Used for traditional elliptic curve Diffie-Hellman key exchange
- **AES-256-GCM**: For authenticated encryption
- **HKDF**: For key derivation
- **HMAC**: For message authentication

### Post-Quantum Cryptography

- **CRYSTALS-Kyber**: NIST Round 3 finalist for post-quantum key encapsulation
- **Hybrid Mode**: Implementation follows BSI TR-02102-1 §6.2 requirements for combining classical with post-quantum
- **Kyber-1024**: Provides 256-bit post-quantum security level

### Security Standards Compliance

- BSI TR-02102-1 §3.6.1, §6.2 (Post-Quantum Requirements)
- NIST SP 800-56C Rev. 2 (Key Derivation)
- NIST SP 800-208 (Draft) Section 4.2 (Hybrid Post-Quantum Cryptography)

## Usage Example

```typescript
// Initialize encryption service
const encryptionService = new EncryptionService();

// Initialize a chat with maximum security
await encryptionService.initializeChat(
  "chat123",
  ["user456"],
  { securityLevel: SecurityLevel.MAXIMUM, postQuantum: true }
);

// Encrypt a message with post-quantum security
const encryptedMessage = await encryptionService.encryptMessage(
  "chat123",
  "user456",
  messageData,
  { securityLevel: SecurityLevel.MAXIMUM, postQuantum: true }
);

// Decrypt a message
const decryptedMessage = await encryptionService.decryptMessage(
  "chat123",
  "sender789",
  encryptedMessage
);
```

## Security Considerations

- The hybrid approach ensures security even if one of the cryptographic primitives is broken
- The implementation follows the "hybrid mode" recommendation of the BSI for the transition period
- Forward secrecy is maintained through key rotation after each message
- Metadata protection adds an additional layer of privacy for message contents

## Future Enhancements

- Integration with additional post-quantum algorithms as NIST standardization progresses
- Performance optimizations for mobile devices
- Enhanced traffic analysis resistance 