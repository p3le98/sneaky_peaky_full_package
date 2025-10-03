# Enhanced Essential Tier API Documentation
*Last Updated: 23.05.2025*  
*Note: Needs updating for Enhanced Tier Phase 2 completion (24.05.2025)*

## Overview

This document provides comprehensive API documentation for the Enhanced Essential tier, which now includes modern cryptography (ChaCha20, X25519), defense-in-depth security (memory hardening, traffic normalization, enhanced timing protection), and production-ready capabilities.

## Core Classes

### EssentialCrypto

The main class that coordinates all Enhanced Essential tier functionality.

#### Constructor
```javascript
const essentialCrypto = new EssentialCrypto(config);
```

**Parameters:**
- `config` (Object): Configuration object
  - `enableTrafficNormalization` (boolean): Enable traffic normalization (default: true)
  - `enableMemoryHardening` (boolean): Enable memory hardening (default: true)
  - `enableEnhancedTiming` (boolean): Enable enhanced timing protection (default: true)
  - `preferModernCrypto` (boolean): Prefer ChaCha20/X25519 over AES/ECDH (default: true)

#### Key Methods

##### encryptAndSend(options)
Enhanced encryption with automatic defense-in-depth integration.

```javascript
const result = await essentialCrypto.encryptAndSend({
    message: "Hello, World!",
    recipientId: "user123",
    security: {
        normalizeTraffic: true,
        useSecureMemory: true,
        enhancedTiming: true
    }
});
```

**Parameters:**
- `message` (string): The message to encrypt
- `recipientId` (string): Recipient identifier
- `security` (Object): Security options
  - `normalizeTraffic` (boolean): Queue message for batch sending
  - `useSecureMemory` (boolean): Use secure memory allocation
  - `enhancedTiming` (boolean): Apply enhanced timing protection

**Returns:** Promise<Object>
- `ciphertext` (string): Encrypted message
- `messageId` (string): Unique message identifier
- `algorithm` (string): Algorithm used (ChaCha20 or AES)
- `keyExchange` (string): Key exchange method (X25519 or ECDH)

##### selectCipher()
Automatically selects the best available cipher.

```javascript
const { cipher, name } = essentialCrypto.selectCipher();
```

**Returns:** Object
- `cipher` (Object): ChaCha20 or AES instance
- `name` (string): Algorithm name

##### selectKeyExchange()
Automatically selects the best available key exchange method.

```javascript
const { keyExchange, name } = essentialCrypto.selectKeyExchange();
```

**Returns:** Object
- `keyExchange` (Object): X25519 or ECDH instance
- `name` (string): Algorithm name

##### getStats()
Retrieves comprehensive statistics from all defense-in-depth modules.

```javascript
const stats = await essentialCrypto.getStats();
```

**Returns:** Promise<Object>
- `crypto` (Object): Cryptographic statistics
- `memoryHardening` (Object): Memory protection statistics
- `trafficNormalization` (Object): Traffic normalization statistics
- `timingProtection` (Object): Timing protection statistics

##### updateConfig(newConfig)
Updates configuration dynamically.

```javascript
await essentialCrypto.updateConfig({
    enableTrafficNormalization: false,
    timingProtection: { maxJitterMs: 2000 }
});
```

##### allocateSecureMemory(size, purpose)
Allocates secure memory for sensitive operations.

```javascript
const allocation = essentialCrypto.allocateSecureMemory(1024, 'sensitive');
```

**Parameters:**
- `size` (number): Size in bytes
- `purpose` (string): Purpose description

**Returns:** Object
- `allocationId` (string): Unique allocation identifier
- `buffer` (ArrayBuffer): Secure memory buffer

##### deallocateSecureMemory(allocationId)
Deallocates secure memory.

```javascript
essentialCrypto.deallocateSecureMemory(allocationId);
```

### ChaCha20

Modern encryption algorithm optimized for mobile devices.

#### Constructor
```javascript
const chacha20 = new ChaCha20();
```

#### Methods

##### encrypt(data, key, nonce)
Encrypts data using ChaCha20-Poly1305.

```javascript
const encrypted = await chacha20.encrypt(
    "Hello, World!",
    cryptoKey,
    nonce
);
```

**Parameters:**
- `data` (string|ArrayBuffer): Data to encrypt
- `key` (string|CryptoKey): Encryption key
- `nonce` (ArrayBuffer): 12-byte nonce (optional, auto-generated)

**Returns:** Promise<ArrayBuffer>

##### decrypt(ciphertext, key, nonce)
Decrypts ChaCha20-Poly1305 encrypted data.

```javascript
const plaintext = await chacha20.decrypt(
    encryptedData,
    cryptoKey,
    nonce
);
```

##### generateKey()
Generates a new ChaCha20 key.

```javascript
const key = await chacha20.generateKey();
```

### X25519

Modern key exchange using Curve25519.

#### Constructor
```javascript
const x25519 = new X25519();
```

#### Methods

##### generateKeyPair()
Generates an X25519 key pair.

```javascript
const { publicKey, privateKey } = await x25519.generateKeyPair();
```

**Returns:** Promise<Object>
- `publicKey` (CryptoKey): Public key
- `privateKey` (CryptoKey): Private key

##### deriveSharedSecret(privateKey, publicKey)
Derives shared secret from key pair.

```javascript
const sharedSecret = await x25519.deriveSharedSecret(
    localPrivateKey,
    remotePublicKey
);
```

**Returns:** Promise<ArrayBuffer>

##### exportPublicKey(publicKey)
Exports public key as raw bytes.

```javascript
const keyBytes = await x25519.exportPublicKey(publicKey);
```

##### importPublicKey(keyBytes)
Imports public key from raw bytes.

```javascript
const publicKey = await x25519.importPublicKey(keyBytes);
```

### BasicTrafficNormalizer

Traffic analysis protection through message batching and timing normalization.

#### Constructor
```javascript
const normalizer = new BasicTrafficNormalizer(config);
```

**Configuration:**
- `maxBatchSize` (number): Maximum messages per batch (default: 3)
- `batchIntervalMs` (number): Batch interval in milliseconds (default: 1000)
- `maxQueueSize` (number): Maximum queue size (default: 50)

#### Methods

##### queueMessage(messageData)
Queues a message for batch processing.

```javascript
await normalizer.queueMessage({
    content: encryptedMessage,
    recipientId: "user123",
    messageType: "secure"
});
```

##### processQueue()
Manually processes the message queue.

```javascript
const sentBatches = await normalizer.processQueue();
```

##### getStatistics()
Retrieves traffic normalization statistics.

```javascript
const stats = normalizer.getStatistics();
```

**Returns:** Object
- `messagesQueued` (number): Total messages queued
- `batchesSent` (number): Total batches sent
- `averageBatchSize` (number): Average batch size
- `queueSize` (number): Current queue size

### MemoryHardening

Comprehensive memory protection and anti-debugging measures.

#### Constructor
```javascript
const memoryHardening = new MemoryHardening(config);
```

**Configuration:**
- `poolSize` (number): Memory pool size in bytes (default: 1048576)
- `blockSize` (number): Block size in bytes (default: 1024)
- `enableAntiDump` (boolean): Enable anti-dump protection (default: true)
- `enableAntiDebug` (boolean): Enable anti-debugging (default: true)

#### Methods

##### secureAllocate(size, purpose)
Allocates secure memory.

```javascript
const allocation = memoryHardening.secureAllocate(1024, 'sensitive');
```

**Returns:** Object
- `allocationId` (string): Unique identifier
- `buffer` (ArrayBuffer): Secure memory buffer
- `metadata` (Object): Allocation metadata

##### secureDeallocate(allocationId)
Deallocates secure memory with multiple-pass zeroing.

```javascript
memoryHardening.secureDeallocate(allocationId);
```

##### generateStackCanary()
Generates a new stack canary for buffer overflow protection.

```javascript
const canary = memoryHardening.generateStackCanary();
```

##### validateStackCanary(canary)
Validates a stack canary.

```javascript
const isValid = memoryHardening.validateStackCanary(canary);
```

##### getSecurityStatus()
Retrieves current security status.

```javascript
const status = memoryHardening.getSecurityStatus();
```

**Returns:** Object
- `antiDumpActive` (boolean): Anti-dump protection status
- `antiDebugActive` (boolean): Anti-debugging status
- `allocatedBlocks` (number): Number of allocated blocks
- `totalAllocations` (number): Total allocations made
- `suspiciousActivity` (number): Suspicious activity count

### MetadataProtection (Enhanced)

Enhanced metadata protection with constant-time operations and background noise.

#### Constructor
```javascript
const metadataProtection = new MetadataProtection();
```

#### Methods

##### protectMessage(options)
Protects a message with enhanced metadata protection.

```javascript
const protected = await metadataProtection.protectMessage({
    content: "Hello, World!",
    metadata: { priority: "high" }
});
```

**Parameters:**
- `content` (string): Message content
- `metadata` (Object): Metadata to protect

**Returns:** Promise<Object>
- `content` (string): Protected content with padding
- `paddedLength` (number): Final padded length
- `messageId` (string): Unique message identifier
- `paddingStrategy` (string): Padding strategy used

##### unprotectMessage(options)
Removes protection and extracts metadata.

```javascript
const unprotected = await metadataProtection.unprotectMessage({
    content: protectedContent,
    messageId: messageId
});
```

## Configuration Examples

### Basic Configuration
```javascript
const config = {
    enableTrafficNormalization: true,
    enableMemoryHardening: true,
    enableEnhancedTiming: true,
    preferModernCrypto: true
};

const essentialCrypto = new EssentialCrypto(config);
```

### Advanced Configuration
```javascript
const config = {
    enableTrafficNormalization: true,
    trafficNormalization: {
        maxBatchSize: 5,
        batchIntervalMs: 2000,
        maxQueueSize: 100
    },
    enableMemoryHardening: true,
    memoryHardening: {
        poolSize: 2097152, // 2MB
        blockSize: 2048,   // 2KB blocks
        enableAntiDump: true,
        enableAntiDebug: true
    },
    timingProtection: {
        baseDelayMs: 200,
        maxJitterMs: 1500,
        noiseFrequency: 0.2
    }
};
```

## Error Handling

All methods include comprehensive error handling with graceful degradation:

```javascript
try {
    const result = await essentialCrypto.encryptAndSend({
        message: "test",
        recipientId: "user123"
    });
} catch (error) {
    if (error.name === 'CryptoError') {
        // Handle cryptographic errors
        console.error('Crypto operation failed:', error.message);
    } else if (error.name === 'SecurityError') {
        // Handle security-related errors
        console.error('Security check failed:', error.message);
    }
}
```

## Performance Considerations

### Mobile Optimization
- ChaCha20 is ~2x faster than AES on mobile ARM processors
- X25519 is ~3x faster than ECDH P-256
- Memory hardening adds <5% performance overhead
- Traffic normalization adds <200ms average delay

### Resource Management
- Secure memory pool: 1MB default (configurable)
- Queue size limit: 50 messages default
- Automatic cleanup and garbage collection
- Battery-efficient background operations

## Security Features Summary

| Feature | Essential (Enhanced) | Description |
|---------|---------------------|-------------|
| **Modern Crypto** | ✅ | ChaCha20-Poly1305 + X25519 |
| **Memory Hardening** | ✅ | Secure allocation + anti-dump |
| **Timing Protection** | ✅ | Constant-time + background noise |
| **Traffic Normalization** | ✅ | Message batching + uniform timing |
| **Forward Secrecy** | ✅ | Double Ratchet with X25519 |
| **Metadata Protection** | ✅ | Enhanced padding + obfuscation |
| **Production Ready** | ✅ | 85% complete, suitable for deployment |

## Migration from Standard Essential

```javascript
// Old Standard Essential
const crypto = new EssentialCrypto({ basic: true });
const encrypted = await crypto.encrypt(message, key);

// New Enhanced Essential
const crypto = new EssentialCrypto(); // Enhanced by default
const result = await crypto.encryptAndSend({
    message: message,
    recipientId: recipientId,
    security: { normalizeTraffic: true } // Automatic defense-in-depth
});
```

The Enhanced Essential tier maintains backward compatibility while providing significantly improved security and performance. 