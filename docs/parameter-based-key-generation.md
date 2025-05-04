# Parameter-Based Key Generation System

## Overview

The Parameter-Based Key Generation System is a privacy-enhancing feature that allows users to generate and exchange PGP keys without using their real email addresses as identifiers. Instead, cryptographically secure random parameters are used to generate synthetic email addresses that are compatible with OpenPGP standards.

This document describes the implementation of the system, including the core components, testing, and usage.

## Motivation

Traditional PGP key generation and exchange relies on email addresses as primary identifiers. This presents privacy concerns for users who wish to communicate anonymously, as their email addresses could potentially link them to their real identities.

By replacing email addresses with random parameters:
- Users can generate keys without exposing their real email addresses
- The system maintains compatibility with PGP standards by using synthetic email addresses
- Users can exchange public keys using QR codes or other methods without revealing identifiable information

## System Components

The system consists of three core components:

1. **Parameter Generator**: Generates cryptographically secure random parameters
2. **Parameter Mapping**: Maps parameters to synthetic email addresses
3. **Parameter Storage**: Securely stores parameters and key mappings

### 1. Parameter Generator

**File**: `js/crypto/parameter-generator.ts`

The Parameter Generator creates cryptographically secure random parameters for key generation and exchange. Each parameter contains:

- A unique identifier derived from random bytes
- A version number for future compatibility
- A timestamp for when it was created
- An optional expiration date
- A parameter type (KEY_EXCHANGE, TEMPORARY_SHARE, or GROUP_ACCESS)
- Optional metadata

**Key Functions**:
- `generateParameter()`: Creates a new random parameter
- `validateParameter()`: Validates a parameter object
- `isParameterExpired()`: Checks if a parameter has expired
- `base64URLToArrayBuffer()`: Converts a Base64URL string to an array buffer

**Usage Example**:
```typescript
import { generateParameter, ParameterType } from './crypto/parameter-generator';

// Generate a parameter with default options (KEY_EXCHANGE type, no expiration)
const parameter = generateParameter();

// Generate a parameter with custom options
const customParameter = generateParameter({
  type: ParameterType.TEMPORARY_SHARE,
  expirationDays: 30,
  metadata: { purpose: 'secure-chat' }
});
```

### 2. Parameter Mapping

**File**: `js/crypto/parameter-mapping.ts`

The Parameter Mapping module converts random parameters to synthetic email addresses for OpenPGP compatibility. These synthetic emails follow the format `<parameter-id>@secure.yourapp.com`.

**Key Functions**:
- `parameterToEmail()`: Converts a parameter to a synthetic email
- `extractParameterIdFromEmail()`: Extracts a parameter ID from a synthetic email
- `isSyntheticEmail()`: Checks if an email is synthetic
- `generateDisplayName()`: Generates a user-friendly display name
- `createFriendlyIdentifier()`: Creates a human-readable identifier from a parameter

**Usage Example**:
```typescript
import { parameterToEmail, extractParameterIdFromEmail } from './crypto/parameter-mapping';
import { generateParameter } from './crypto/parameter-generator';

// Generate a parameter
const parameter = generateParameter();

// Convert to synthetic email
const email = parameterToEmail(parameter);
// Example: 'abc123def456ghi789@secure.yourapp.com'

// Extract parameter ID from email
const parameterId = extractParameterIdFromEmail(email);
// parameterId === parameter.id
```

### 3. Parameter Storage

**File**: `js/storage/parameter-storage.ts`

The Parameter Storage module securely stores parameters and key mappings in IndexedDB. It includes functionality to:

- Initialize the storage system
- Store and retrieve parameters
- Associate parameters with PGP keys
- Handle parameter expiration
- Manage security tiers and metadata encryption

**Key Functions**:
- `initParameterStorage()`: Initializes the storage system and creates necessary object stores
- `storeParameter()`: Stores a parameter with security tier validation and metadata encryption
- `getParameterById()`: Retrieves a parameter by ID
- `getAllParameters()`: Retrieves all non-expired parameters
- `deleteParameter()`: Deletes a parameter and its associated data
- `storeParameterKeyMapping()`: Associates a parameter with PGP keys
- `getParameterKeyMapping()`: Retrieves keys associated with a parameter
- `getParameterMetadata()`: Retrieves and decrypts parameter metadata
- `updateParameterMetadata()`: Updates and encrypts parameter metadata
- `cleanupExpiredParameters()`: Removes expired parameters and their mappings

**Security Features**:
- Security tier validation for all parameters
- Encrypted metadata storage
- Secure key mappings with last-used timestamps
- Automatic cleanup of expired parameters
- Transaction-based operations for data consistency

**Database Structure**:
- `parameters` store: Stores parameter data with indexes for creation date, expiration, and security tier
- `key-mappings` store: Stores PGP key mappings with indexes for creation date, last used, and security tier
- `security` store: Stores security-related data for enhanced protection

**Usage Example**:
```typescript
import { initParameterStorage, storeParameter, getParameterById } from './storage/parameter-storage';
import { generateParameter } from './crypto/parameter-generator';
import { SecurityTier } from './crypto/parameter-security';

// Initialize storage
await initParameterStorage();

// Generate and store a parameter with security tier
const parameter = generateParameter({
  tier: SecurityTier.HIGH,
  metadata: { purpose: 'secure-chat' }
});
await storeParameter(parameter);

// Retrieve and decrypt metadata
const metadata = await getParameterMetadata(parameter.id);

// Update metadata
await updateParameterMetadata(parameter.id, {
  ...metadata,
  lastAccessed: Date.now()
});
```

## Integration with PGP

The Parameter-Based Key Generation System integrates with OpenPGP.js to generate keys using synthetic email addresses. Here's how it works:

1. A random parameter is generated using the Parameter Generator
2. The parameter is converted to a synthetic email address
3. OpenPGP.js is used to generate a key pair with the synthetic email as the user ID
4. The parameter is associated with the generated keys in storage

This approach ensures compatibility with existing PGP tools and standards while enhancing privacy.

## Testing

Each component of the system has comprehensive tests to ensure functionality and reliability.

### Parameter Generator Tests

**File**: `js/tests/parameter-generator.test.ts`

Tests the parameter generation, validation, and utility functions. Includes tests for:

- Generating parameters with default options
- Generating parameters with custom options
- Validating parameters with various edge cases
- Checking expiration
- Converting between Base64URL and array buffers

### Parameter Mapping Tests

**File**: `js/tests/parameter-mapping.test.ts`

Tests the conversion between parameters and synthetic emails. Includes tests for:

- Converting parameters to synthetic emails
- Extracting parameter IDs from emails
- Identifying synthetic emails
- Generating display names
- Creating friendly identifiers

### Parameter Storage Tests

**File**: `js/tests/parameter-storage.test.ts`

Tests the storage and retrieval of parameters and key mappings. Includes tests for:

- Initializing storage
- Storing and retrieving parameters
- Retrieving all parameters
- Deleting parameters
- Storing and retrieving key mappings
- Updating parameter metadata

## Security Considerations

The Parameter-Based Key Generation System enhances privacy through several key security features:

1. **Client-Side Generation**: Parameters are generated entirely on the client side, with no server involvement
2. **Cryptographic Randomness**: Uses Web Crypto API for secure random number generation
3. **No Personal Identifiers**: Avoids using email addresses or other personal information
4. **Encryption**: Parameters and key mappings are stored in encrypted storage
5. **Expiration**: Supports parameter expiration for temporary sharing
6. **Security Tiers**: Implements tiered security levels for different use cases
7. **Metadata Encryption**: All metadata is encrypted using the parameter's security tier
8. **Secure Storage**: Uses IndexedDB with proper transaction handling and error management
9. **Automatic Cleanup**: Expired parameters are automatically removed from storage

## Using the Parameter System

### Generating a Key with a Random Parameter

```typescript
import { generateParameter } from './crypto/parameter-generator';
import { parameterToEmail } from './crypto/parameter-mapping';
import { storeParameter, storeParameterKeyMapping } from './storage/parameter-storage';
import * as openpgp from 'openpgp';
import { SecurityTier } from './crypto/parameter-security';

async function generateParameterBasedKey() {
  // Generate a random parameter with security tier
  const parameter = generateParameter({
    tier: SecurityTier.HIGH,
    metadata: { purpose: 'secure-chat' }
  });
  
  // Store the parameter (metadata will be encrypted)
  await storeParameter(parameter);
  
  // Convert to synthetic email
  const syntheticEmail = parameterToEmail(parameter);
  
  // Generate OpenPGP key with synthetic email
  const { privateKey, publicKey } = await openpgp.generateKey({
    type: 'ecc',
    curve: 'curve25519',
    userIDs: [{ email: syntheticEmail }],
    format: 'armored'
  });
  
  // Store mapping between parameter and keys
  await storeParameterKeyMapping({
    parameterId: parameter.id,
    publicKey,
    privateKey,
    createdAt: Date.now(),
    tier: parameter.tier
  });
  
  return { parameter, publicKey, privateKey };
}
```

### Sharing a Parameter via QR Code

```typescript
import { generateParameter } from './crypto/parameter-generator';
import { QRCodeGenerator } from './key-exchange/qr-code-generator';

async function shareParameterViaQRCode() {
  // Generate a parameter
  const parameter = generateParameter();
  
  // Convert to JSON for sharing
  const parameterJson = JSON.stringify(parameter);
  
  // Generate QR code
  const qrGenerator = new QRCodeGenerator();
  await qrGenerator.initialize();
  const qrCodeDataUrl = await qrGenerator.generateQRCode(parameterJson);
  
  return { parameter, qrCodeDataUrl };
}
```

### Importing a Parameter from QR Code

```typescript
import { validateParameter } from './crypto/parameter-generator';
import { storeParameter } from './storage/parameter-storage';

async function importParameterFromQRCode(qrCodeData: string) {
  try {
    // Parse parameter from QR code data
    const parameter = JSON.parse(qrCodeData);
    
    // Validate the parameter
    if (!validateParameter(parameter)) {
      throw new Error('Invalid parameter format');
    }
    
    // Store the parameter
    await storeParameter(parameter);
    
    return { success: true, parameter };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
```

## Performance Considerations

The Parameter-Based Key Generation System is designed to be lightweight and efficient:

- Parameters are small (typically under 100 bytes)
- Base64URL encoding is used for compact representation
- IndexedDB operations are batched where possible
- Expired parameters are automatically cleaned up

## Roadmap

Future enhancements to the Parameter-Based Key Generation System include:

1. **Multi-device Synchronization**: Securely synchronize parameters across user devices
2. **Parameter Revocation**: Allow users to revoke parameters that have been compromised
3. **Enhanced QR Code Exchange**: Implement animated QR codes for larger parameter payloads
4. **Peer Discovery**: Implement secure parameter discovery mechanisms
5. **Group Parameters**: Support for group chat and file sharing with combined parameters

## Conclusion

The Parameter-Based Key Generation System enhances privacy in PGP key exchange by replacing email addresses with random parameters. This client-side approach maintains compatibility with PGP standards while providing users with greater anonymity and control over their identifiable information. 