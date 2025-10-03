"use strict";
/**
 * @fileoverview Crypto Provider Interface
 * Defines the core interfaces for cryptographic operations used by the Double Ratchet
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CryptoProviderFactory = void 0;
/**
 * Crypto provider factory to create provider instances
 */
class CryptoProviderFactory {
    /**
     * Register a crypto provider implementation
     */
    static registerProvider(name, providerClass) {
        this.providers.set(name, providerClass);
    }
    /**
     * Create a crypto provider instance by name
     */
    static createProvider(name) {
        const ProviderClass = this.providers.get(name);
        if (!ProviderClass) {
            throw new Error(`Crypto provider '${name}' not found`);
        }
        return new ProviderClass();
    }
    /**
     * Get all registered provider names
     */
    static getProviderNames() {
        return Array.from(this.providers.keys());
    }
}
exports.CryptoProviderFactory = CryptoProviderFactory;
CryptoProviderFactory.providers = new Map();
