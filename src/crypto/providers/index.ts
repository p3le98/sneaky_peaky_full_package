/**
 * @fileoverview Crypto Provider Registration
 * Registers all crypto providers with the factory
 */

import { CryptoProviderFactory, CryptoProvider } from './crypto-provider';
import { StandardCryptoProvider } from './standard-crypto-provider';
import { QuantumResistantProvider } from './quantum-resistant-provider';
import { HardwareSecuredProvider } from './hardware-secured-provider';
import { SecureStorage } from '../secure-storage';

// Register all providers
export function registerCryptoProviders(storage: SecureStorage): void {
  // Register the standard provider
  CryptoProviderFactory.registerProvider('standard', StandardCryptoProvider);
  
  // Register the quantum-resistant provider
  CryptoProviderFactory.registerProvider('quantum-resistant', QuantumResistantProvider);
  
  // Register the hardware-secured provider with a factory function
  CryptoProviderFactory.registerProvider(
    'hardware-secured',
    (() => {
      return new HardwareSecuredProvider(storage);
    }) as any
  );
}

// Export all providers
export { CryptoProviderFactory } from './crypto-provider';
export { StandardCryptoProvider } from './standard-crypto-provider';
export { QuantumResistantProvider } from './quantum-resistant-provider';
export { HardwareSecuredProvider } from './hardware-secured-provider';

// Export provider interfaces and types
export { 
  CryptoProvider, 
  DiffieHellmanKeyPair, 
  ProtocolVersion 
} from './crypto-provider';

/**
 * Create a crypto provider based on available hardware and security requirements
 * @deprecated Use createOptimalProviderAsync instead
 */
export function createOptimalProvider(
  storage: SecureStorage,
  requireQuantumResistance: boolean = false
): CryptoProvider {
  // First try hardware-secured if available
  try {
    const provider = CryptoProviderFactory.createProvider('hardware-secured') as HardwareSecuredProvider;
    if (provider instanceof HardwareSecuredProvider) {
      return provider;
    }
  } catch (error) {
    console.warn('Failed to create hardware-secured provider:', error);
  }
  
  // If quantum resistance is required, use quantum-resistant provider
  if (requireQuantumResistance) {
    try {
      return CryptoProviderFactory.createProvider('quantum-resistant');
    } catch (error) {
      console.warn('Failed to create quantum-resistant provider:', error);
    }
  }
  
  // Fall back to standard provider
  return CryptoProviderFactory.createProvider('standard');
}

/**
 * Create a crypto provider based on available hardware and security requirements with async initialization
 */
export async function createOptimalProviderAsync(
  storage: SecureStorage,
  requireQuantumResistance: boolean = false
): Promise<CryptoProvider> {
  try {
    // Try hardware-secured if available
    const provider = new HardwareSecuredProvider(storage);
    await provider.initialize();
    if (await provider.isHardwareSecurityAvailable()) {
      return provider;
    }
  } catch (error) {
    console.warn('Hardware security unavailable:', error);
  }
  
  // If quantum resistance is required, use quantum-resistant provider
  if (requireQuantumResistance) {
    return new QuantumResistantProvider();
  }
  
  // Fall back to standard provider
  return new StandardCryptoProvider();
} 