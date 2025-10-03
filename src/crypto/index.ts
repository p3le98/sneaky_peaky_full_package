/**
 * @fileoverview Main Crypto Architecture Export
 * Exports all crypto components with a consistent interface
 */

// Import types and classes needed for the functions below
import { CryptoContext } from './init';
import { CryptoLogger, LogLevel } from './logging';
import { CryptoPerformance } from './performance';
import { KeyRotationManager } from './key-rotation';
import { CryptoMigration } from './migration';
import { SecureStorage } from './secure-storage';

// Core components
export { CryptoCore } from './crypto-core';
export { CryptoError } from './errors';
export { CryptoLogger, LogLevel } from './logging';
export { CryptoPerformance } from './performance';

// Initialization and context
export { 
  initCryptoAsync, 
  CryptoContext,
  isHardwareSecurityAvailable,
  isQuantumResistanceAvailable,
  createSecureSession,
  encryptMessage,
  decryptMessage,
  listSecureSessions,
  deleteSecureSession,
  upgradeSessionToQuantumResistant
} from './init';

// Providers
export {
  CryptoProvider,
  DiffieHellmanKeyPair,
  createOptimalProviderAsync,
  StandardCryptoProvider,
  QuantumResistantProvider,
  HardwareSecuredProvider
} from './providers';

// Key management
export {
  KeyRotationManager,
  KeyMetadata,
  RotationPolicy,
  DEFAULT_ROTATION_POLICY
} from './key-rotation';

// Session management
export {
  RatchetSessionManager
} from './ratchet-session-manager';

// Error types
export {
  HardwareSecurityError,
  KeyDerivationError,
  EncryptionError,
  DecryptionError,
  SignatureVerificationError,
  KeyExchangeError,
  ProviderUnavailableError,
  SessionError,
  StorageError,
  QuantumResistanceError
} from './errors';

// Migration utilities
export {
  CryptoMigration,
  MigrationStatus,
  MigrationOptions
} from './migration';

/**
 * Initialize the crypto subsystem with async support and optimal defaults
 * 
 * @param options Configuration options
 * @returns Initialized crypto context
 */
export async function initCrypto(options?: {
  requireQuantumResistance?: boolean;
  useHardwareSecurity?: boolean;
  enablePerformanceMonitoring?: boolean;
  enableDetailedLogging?: boolean;
}): Promise<CryptoContext> {
  // Configure logging based on options
  if (options?.enableDetailedLogging) {
    const logger = CryptoLogger.getInstance();
    CryptoLogger.configure({
      minLevel: LogLevel.DEBUG,
      enableStackTraces: true,
      includeTimestamps: true,
      redactSensitiveData: true,
      logToConsole: true
    });
  }

  // Import from the init module to get the actual implementation
  const { initCryptoAsync } = await import('./init');
  
  // Initialize the crypto system
  const context = await initCryptoAsync({
    requireQuantumResistance: options?.requireQuantumResistance,
    useHardwareSecurity: options?.useHardwareSecurity
  });

  // Configure performance monitoring if requested
  if (options?.enablePerformanceMonitoring) {
    const performance = CryptoPerformance.getInstance();
    // Default thresholds are already set
  }

  return context;
}

/**
 * Create a migration utility to move from legacy to async API
 * 
 * @param context Existing crypto context (optional)
 * @returns Migration utility
 */
export async function createMigrationUtility(context?: CryptoContext): Promise<CryptoMigration> {
  // If context is provided, use its storage, otherwise create new storage
  const storage = context?.storage || new SecureStorage();
  
  // Create and initialize migration utility
  const migration = new CryptoMigration(storage);
  await migration.initialize();
  
  return migration;
}

/**
 * Create a key rotation manager
 * 
 * @param context Crypto context
 * @returns Key rotation manager
 */
export async function createKeyRotationManager(context: CryptoContext): Promise<KeyRotationManager> {
  const rotationManager = new KeyRotationManager(context.storage, context.provider);
  await rotationManager.initialize();
  
  return rotationManager;
}

/**
 * Library version information
 */
export const VERSION = {
  major: 1,
  minor: 0,
  patch: 0,
  buildDate: new Date().toISOString(),
  features: [
    'async-initialization',
    'hardware-security',
    'quantum-resistance',
    'key-rotation',
    'performance-monitoring'
  ]
}; 