/**
 * @fileoverview Structured Crypto Error Types
 * Provides well-defined error types for cryptographic operations
 */

/**
 * Base class for all cryptography-related errors
 */
export class CryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CryptoError';
  }
}

/**
 * Error thrown when a cryptographic operation fails due to hardware failure
 */
export class HardwareSecurityError extends CryptoError {
  constructor(message: string, public readonly originalError?: Error) {
    super(`Hardware security error: ${message}`);
    this.name = 'HardwareSecurityError';
  }
}

/**
 * Error thrown when a key derivation operation fails
 */
export class KeyDerivationError extends CryptoError {
  constructor(message: string, public readonly originalError?: Error) {
    super(`Key derivation error: ${message}`);
    this.name = 'KeyDerivationError';
  }
}

/**
 * Error thrown when encryption fails
 */
export class EncryptionError extends CryptoError {
  constructor(message: string, public readonly originalError?: Error) {
    super(`Encryption error: ${message}`);
    this.name = 'EncryptionError';
  }
}

/**
 * Error thrown when decryption fails
 */
export class DecryptionError extends CryptoError {
  constructor(message: string, public readonly originalError?: Error) {
    super(`Decryption error: ${message}`);
    this.name = 'DecryptionError';
  }
}

/**
 * Error thrown when signature or MAC verification fails
 */
export class SignatureVerificationError extends CryptoError {
  constructor(message: string, public readonly originalError?: Error) {
    super(`Signature verification error: ${message}`);
    this.name = 'SignatureVerificationError';
  }
}

/**
 * Error thrown when a key exchange operation fails
 */
export class KeyExchangeError extends CryptoError {
  constructor(message: string, public readonly originalError?: Error) {
    super(`Key exchange error: ${message}`);
    this.name = 'KeyExchangeError';
  }
}

/**
 * Error thrown when a provider is unavailable or fails to initialize
 */
export class ProviderUnavailableError extends CryptoError {
  constructor(providerName: string, message: string, public readonly originalError?: Error) {
    super(`Provider '${providerName}' unavailable: ${message}`);
    this.name = 'ProviderUnavailableError';
  }
}

/**
 * Error thrown when a session-related operation fails
 */
export class SessionError extends CryptoError {
  constructor(message: string, public readonly originalError?: Error) {
    super(`Session error: ${message}`);
    this.name = 'SessionError';
  }
}

/**
 * Error thrown when secure storage operation fails
 */
export class StorageError extends CryptoError {
  constructor(message: string, public readonly originalError?: Error) {
    super(`Storage error: ${message}`);
    this.name = 'StorageError';
  }
}

/**
 * Error thrown when a quantum-resistant operation fails
 */
export class QuantumResistanceError extends CryptoError {
  constructor(message: string, public readonly originalError?: Error) {
    super(`Quantum resistance error: ${message}`);
    this.name = 'QuantumResistanceError';
  }
}

export class UnsupportedOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedOperationError';
  }
} 