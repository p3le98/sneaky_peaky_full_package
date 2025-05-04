# Crypto No-Deps Module

A dependency-free cryptography module using only native Web Crypto API.

## Overview

The `crypto-no-deps.js` module provides core cryptographic operations without relying on external libraries, using only the Web Crypto API built into modern browsers. This approach offers several advantages over the existing `crypto-slim.js` and `crypto-light.js` implementations:

1. **Zero external dependencies**: Unlike CryptoJS-based modules, uses only native browser APIs
2. **Smaller bundle size**: No external dependencies means less code to download
3. **Better security**: Uses browser's vetted cryptographic implementations
4. **Simplicity**: Straightforward API for common cryptographic operations
5. **Modern cryptography**: Uses AES-GCM (instead of AES-CBC) with proper key derivation

## Module Comparison

| Feature | crypto-no-deps.js | crypto-slim.js | crypto-light.js |
|---------|------------------|----------------|-----------------|
| Dependencies | None (Web Crypto API) | crypto-js | crypto-js |
| Encryption | AES-GCM | AES-CBC | AES (mode unspecified) |
| PBKDF2 iterations | 100,000 | 1,000 | 10,000 |
| API style | Promise-based | Synchronous | Synchronous |
| Key derivation | Web Crypto PBKDF2 | CryptoJS PBKDF2 | CryptoJS PBKDF2 |

## Features

- AES-GCM encryption/decryption with PBKDF2 key derivation
- SHA-256 hashing
- HMAC-SHA256 message authentication
- Secure random data generation
- Base64 encoding/decoding utilities

## Integration with Feature Loader

This module can be integrated with the application's feature loader system:

```javascript
// In feature registration
registerFeature(
  'crypto-no-deps',
  async () => {
    try {
      const module = await import(/* webpackChunkName: "crypto-no-deps" */ './utils/crypto-no-deps.js');
      window.cryptoNoDeps = module.default;
      return true;
    } catch (error) {
      console.error('Failed to load crypto-no-deps feature:', error);
      return false;
    }
  },
  async () => {
    try {
      delete window.cryptoNoDeps;
      return true;
    } catch (error) {
      console.error('Failed to unload crypto-no-deps feature:', error);
      return false;
    }
  },
  [],
  'essential'
);
```

## API Reference

### Encryption / Decryption

#### `encrypt(message, password)`

Encrypts a string message using AES-GCM with a password.

```javascript
const encrypted = await cryptoNoDeps.encrypt("Secret message", "password123");
```

**Parameters:**
- `message` (string): The plaintext message to encrypt
- `password` (string): Password used for encryption

**Returns:**
- Promise resolving to a Base64-encoded string containing salt, IV, and ciphertext

#### `decrypt(encryptedMessage, password)`

Decrypts a message previously encrypted with `encrypt()`.

```javascript
const decrypted = await cryptoNoDeps.decrypt(encrypted, "password123");
```

**Parameters:**
- `encryptedMessage` (string): Base64-encoded encrypted message from `encrypt()`
- `password` (string): The same password used for encryption

**Returns:**
- Promise resolving to the original plaintext string

### Cryptographic Functions

#### `hash(message)`

Computes the SHA-256 hash of a message.

```javascript
const hashValue = await cryptoNoDeps.hash("Message to hash");
```

**Parameters:**
- `message` (string): The message to hash

**Returns:**
- Promise resolving to a hex string of the hash value

#### `hmac(message, key)`

Generates an HMAC-SHA256 for a message.

```javascript
const hmacSignature = await cryptoNoDeps.hmac("Message to authenticate", "secret-key");
```

**Parameters:**
- `message` (string): The message to authenticate
- `key` (string): Secret key for HMAC generation

**Returns:**
- Promise resolving to a hex string of the HMAC value

### Utility Functions

#### `randomString(length)`

Generates a cryptographically secure random string.

```javascript
const randomId = cryptoNoDeps.randomString(16); // 16 characters
```

**Parameters:**
- `length` (number): Length of the random string (default: 16)

**Returns:**
- Random string of specified length

#### `getRandomBytes(length)`

Generates cryptographically secure random bytes.

```javascript
const randomBytes = cryptoNoDeps.getRandomBytes(32); // 32 bytes
```

**Parameters:**
- `length` (number): Number of random bytes to generate

**Returns:**
- Uint8Array of random bytes

#### `arrayBufferToBase64(buffer)` and `base64ToArrayBuffer(base64)`

Utility functions to convert between ArrayBuffer and Base64 string formats.

```javascript
const base64 = cryptoNoDeps.arrayBufferToBase64(someArrayBuffer);
const buffer = cryptoNoDeps.base64ToArrayBuffer(base64String);
```

## Security Considerations

1. **Key Derivation**: Uses PBKDF2 with 100,000 iterations to derive keys from passwords (100× more than crypto-slim.js)
2. **Modern Algorithms**: Uses AES-GCM which provides both confidentiality and authenticity (more secure than AES-CBC)
3. **Secure Random Data**: Uses the browser's cryptographically secure random number generator
4. **Default Parameters**: Conservative defaults for salt, IV size, and iteration count
5. **Attack Surface**: Reduced attack surface by eliminating external dependencies

## Usage Examples

### Basic Encryption/Decryption

```javascript
import cryptoNoDeps from './utils/crypto-no-deps';

async function main() {
  const message = "This is a secret message";
  const password = "secure-password";
  
  try {
    // Encrypt
    const encrypted = await cryptoNoDeps.encrypt(message, password);
    console.log("Encrypted:", encrypted);
    
    // Decrypt
    const decrypted = await cryptoNoDeps.decrypt(encrypted, password);
    console.log("Decrypted:", decrypted);
  } catch (error) {
    console.error("Error:", error);
  }
}
```

### Secure Data Storage with Integrity Checking

```javascript
import cryptoNoDeps from './utils/crypto-no-deps';

async function storeSecurely(data, key) {
  // Create HMAC for data integrity
  const hmac = await cryptoNoDeps.hmac(data, key);
  
  // Store both data and HMAC
  localStorage.setItem('secureData', data);
  localStorage.setItem('secureData_hmac', hmac);
}

async function retrieveSecurely(key) {
  const data = localStorage.getItem('secureData');
  const storedHmac = localStorage.getItem('secureData_hmac');
  
  if (!data || !storedHmac) return null;
  
  // Verify data integrity
  const calculatedHmac = await cryptoNoDeps.hmac(data, key);
  if (calculatedHmac !== storedHmac) {
    throw new Error('Data integrity check failed');
  }
  
  return data;
}
```

## Integration with Self-Destruct Messages

The `crypto-no-deps.js` module can be used as a drop-in replacement for the current crypto implementation in the self-destruct messages feature:

```javascript
import cryptoNoDeps from './utils/crypto-no-deps';

// Update the encryption function in self-destruct.js
async function encryptSelfDestructMessage(message, password) {
  return cryptoNoDeps.encrypt(message, password);
}

// Update the decryption function in self-destruct.js
async function decryptSelfDestructMessage(encryptedMessage, password) {
  return cryptoNoDeps.decrypt(encryptedMessage, password);
}
```

## Browser Compatibility

The module requires modern browser features:
- Web Crypto API (window.crypto.subtle)
- TextEncoder/TextDecoder
- Promises

These features are available in:
- Chrome 49+
- Firefox 57+
- Safari 11+
- Edge 79+

## Limitations

1. This module is designed for browser environments and requires polyfills for Node.js
2. Web Crypto API may have limited availability in insecure contexts (non-HTTPS)
3. No backward compatibility with older browsers that lack Web Crypto support
4. Promise-based API differs from the synchronous API of CryptoJS-based modules
5. Encrypted data is not compatible with the previous crypto implementations 