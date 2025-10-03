"use strict";
/**
 * @fileoverview Structured Crypto Error Types
 * Provides well-defined error types for cryptographic operations
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnsupportedOperationError = exports.QuantumResistanceError = exports.StorageError = exports.SessionError = exports.ProviderUnavailableError = exports.KeyExchangeError = exports.SignatureVerificationError = exports.DecryptionError = exports.EncryptionError = exports.KeyDerivationError = exports.HardwareSecurityError = exports.CryptoError = void 0;
/**
 * Base class for all cryptography-related errors
 */
class CryptoError extends Error {
    constructor(message) {
        super(message);
        this.name = 'CryptoError';
    }
}
exports.CryptoError = CryptoError;
/**
 * Error thrown when a cryptographic operation fails due to hardware failure
 */
class HardwareSecurityError extends CryptoError {
    constructor(message, originalError) {
        super(`Hardware security error: ${message}`);
        this.originalError = originalError;
        this.name = 'HardwareSecurityError';
    }
}
exports.HardwareSecurityError = HardwareSecurityError;
/**
 * Error thrown when a key derivation operation fails
 */
class KeyDerivationError extends CryptoError {
    constructor(message, originalError) {
        super(`Key derivation error: ${message}`);
        this.originalError = originalError;
        this.name = 'KeyDerivationError';
    }
}
exports.KeyDerivationError = KeyDerivationError;
/**
 * Error thrown when encryption fails
 */
class EncryptionError extends CryptoError {
    constructor(message, originalError) {
        super(`Encryption error: ${message}`);
        this.originalError = originalError;
        this.name = 'EncryptionError';
    }
}
exports.EncryptionError = EncryptionError;
/**
 * Error thrown when decryption fails
 */
class DecryptionError extends CryptoError {
    constructor(message, originalError) {
        super(`Decryption error: ${message}`);
        this.originalError = originalError;
        this.name = 'DecryptionError';
    }
}
exports.DecryptionError = DecryptionError;
/**
 * Error thrown when signature or MAC verification fails
 */
class SignatureVerificationError extends CryptoError {
    constructor(message, originalError) {
        super(`Signature verification error: ${message}`);
        this.originalError = originalError;
        this.name = 'SignatureVerificationError';
    }
}
exports.SignatureVerificationError = SignatureVerificationError;
/**
 * Error thrown when a key exchange operation fails
 */
class KeyExchangeError extends CryptoError {
    constructor(message, originalError) {
        super(`Key exchange error: ${message}`);
        this.originalError = originalError;
        this.name = 'KeyExchangeError';
    }
}
exports.KeyExchangeError = KeyExchangeError;
/**
 * Error thrown when a provider is unavailable or fails to initialize
 */
class ProviderUnavailableError extends CryptoError {
    constructor(providerName, message, originalError) {
        super(`Provider '${providerName}' unavailable: ${message}`);
        this.originalError = originalError;
        this.name = 'ProviderUnavailableError';
    }
}
exports.ProviderUnavailableError = ProviderUnavailableError;
/**
 * Error thrown when a session-related operation fails
 */
class SessionError extends CryptoError {
    constructor(message, originalError) {
        super(`Session error: ${message}`);
        this.originalError = originalError;
        this.name = 'SessionError';
    }
}
exports.SessionError = SessionError;
/**
 * Error thrown when secure storage operation fails
 */
class StorageError extends CryptoError {
    constructor(message, originalError) {
        super(`Storage error: ${message}`);
        this.originalError = originalError;
        this.name = 'StorageError';
    }
}
exports.StorageError = StorageError;
/**
 * Error thrown when a quantum-resistant operation fails
 */
class QuantumResistanceError extends CryptoError {
    constructor(message, originalError) {
        super(`Quantum resistance error: ${message}`);
        this.originalError = originalError;
        this.name = 'QuantumResistanceError';
    }
}
exports.QuantumResistanceError = QuantumResistanceError;
class UnsupportedOperationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'UnsupportedOperationError';
    }
}
exports.UnsupportedOperationError = UnsupportedOperationError;
