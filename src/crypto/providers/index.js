"use strict";
/**
 * @fileoverview Crypto Provider Registration
 * Registers all crypto providers with the factory
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.createOptimalProviderAsync = exports.createOptimalProvider = exports.HardwareSecuredProvider = exports.QuantumResistantProvider = exports.StandardCryptoProvider = exports.CryptoProviderFactory = exports.registerCryptoProviders = void 0;
const crypto_provider_1 = require("./crypto-provider");
const standard_crypto_provider_1 = require("./standard-crypto-provider");
const quantum_resistant_provider_1 = require("./quantum-resistant-provider");
const hardware_secured_provider_1 = require("./hardware-secured-provider");
// Register all providers
function registerCryptoProviders(storage) {
    // Register the standard provider
    crypto_provider_1.CryptoProviderFactory.registerProvider('standard', standard_crypto_provider_1.StandardCryptoProvider);
    // Register the quantum-resistant provider
    crypto_provider_1.CryptoProviderFactory.registerProvider('quantum-resistant', quantum_resistant_provider_1.QuantumResistantProvider);
    // Register the hardware-secured provider with a factory function
    crypto_provider_1.CryptoProviderFactory.registerProvider('hardware-secured', (() => {
        return new hardware_secured_provider_1.HardwareSecuredProvider(storage);
    }));
}
exports.registerCryptoProviders = registerCryptoProviders;
// Export all providers
var crypto_provider_2 = require("./crypto-provider");
Object.defineProperty(exports, "CryptoProviderFactory", { enumerable: true, get: function () { return crypto_provider_2.CryptoProviderFactory; } });
var standard_crypto_provider_2 = require("./standard-crypto-provider");
Object.defineProperty(exports, "StandardCryptoProvider", { enumerable: true, get: function () { return standard_crypto_provider_2.StandardCryptoProvider; } });
var quantum_resistant_provider_2 = require("./quantum-resistant-provider");
Object.defineProperty(exports, "QuantumResistantProvider", { enumerable: true, get: function () { return quantum_resistant_provider_2.QuantumResistantProvider; } });
var hardware_secured_provider_2 = require("./hardware-secured-provider");
Object.defineProperty(exports, "HardwareSecuredProvider", { enumerable: true, get: function () { return hardware_secured_provider_2.HardwareSecuredProvider; } });
/**
 * Create a crypto provider based on available hardware and security requirements
 * @deprecated Use createOptimalProviderAsync instead
 */
function createOptimalProvider(storage, requireQuantumResistance = false) {
    // First try hardware-secured if available
    try {
        const provider = crypto_provider_1.CryptoProviderFactory.createProvider('hardware-secured');
        if (provider instanceof hardware_secured_provider_1.HardwareSecuredProvider) {
            return provider;
        }
    }
    catch (error) {
        console.warn('Failed to create hardware-secured provider:', error);
    }
    // If quantum resistance is required, use quantum-resistant provider
    if (requireQuantumResistance) {
        try {
            return crypto_provider_1.CryptoProviderFactory.createProvider('quantum-resistant');
        }
        catch (error) {
            console.warn('Failed to create quantum-resistant provider:', error);
        }
    }
    // Fall back to standard provider
    return crypto_provider_1.CryptoProviderFactory.createProvider('standard');
}
exports.createOptimalProvider = createOptimalProvider;
/**
 * Create a crypto provider based on available hardware and security requirements with async initialization
 */
async function createOptimalProviderAsync(storage, requireQuantumResistance = false) {
    try {
        // Try hardware-secured if available
        const provider = new hardware_secured_provider_1.HardwareSecuredProvider(storage);
        await provider.initialize();
        if (await provider.isHardwareSecurityAvailable()) {
            return provider;
        }
    }
    catch (error) {
        console.warn('Hardware security unavailable:', error);
    }
    // If quantum resistance is required, use quantum-resistant provider
    if (requireQuantumResistance) {
        return new quantum_resistant_provider_1.QuantumResistantProvider();
    }
    // Fall back to standard provider
    return new standard_crypto_provider_1.StandardCryptoProvider();
}
exports.createOptimalProviderAsync = createOptimalProviderAsync;
