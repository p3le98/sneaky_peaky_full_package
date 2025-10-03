/**
 * Crypto No-Deps Feature
 * 
 * This module registers the dependency-free crypto module with the feature loader system.
 */

import { registerFeature } from '../feature-loader';

/**
 * Register the crypto-no-deps feature with the feature loader
 */
export function registerCryptoNoDepFeature() {
  registerFeature(
    'crypto-no-deps',
    async () => {
      try {
        // Dynamic import with explicit chunk name for webpack
        const module = await import(/* webpackChunkName: "crypto-no-deps" */ '../utils/crypto-no-deps');
        
        // Make available globally for easy access in console during development
        if (process.env.NODE_ENV !== 'production') {
          window.cryptoNoDeps = module.default;
        }
        
        console.log('Loaded crypto-no-deps module successfully');
        return true;
      } catch (error) {
        console.error('Failed to load crypto-no-deps module:', error);
        return false;
      }
    },
    async () => {
      try {
        // Clean up global reference if we created one
        if (process.env.NODE_ENV !== 'production') {
          delete window.cryptoNoDeps;
        }
        
        console.log('Unloaded crypto-no-deps module');
        return true;
      } catch (error) {
        console.error('Failed to unload crypto-no-deps module:', error);
        return false;
      }
    },
    [], // No dependencies
    'essential' // Available in all security levels
  );
}

/**
 * Initialize and expose the module for direct usage
 * Developers can either:
 * 1. Use feature loader: await loadFeature('crypto-no-deps')
 * 2. Or import directly: import cryptoNoDeps from './utils/crypto-no-deps'
 */
export async function initCryptoNoDeps() {
  const cryptoNoDeps = (await import('../utils/crypto-no-deps')).default;
  return cryptoNoDeps;
}

// Auto-register when this module is imported
registerCryptoNoDepFeature(); 