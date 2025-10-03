/**
 * Crypto Configuration
 * 
 * This module dynamically loads and configures
 * the necessary cryptographic algorithms based on security level requirements.
 * 
 * Each security level progressively adds more cryptographic capabilities:
 * - ESSENTIAL: Modern encryption and key management (AES, ChaCha20, X25519)
 * - ENHANCED: Additional security features and algorithms
 * - MAXIMUM: Full cryptographic suite with advanced features
 */

import { SecurityLevel } from '../../src/core/security-levels';

// Tracking which crypto modules have been loaded
const loadedCryptoModules = new Set();

// Available crypto modules by security level
const cryptoModules = {
  [SecurityLevel.MAXIMUM]: [
    'post-quantum',
    'perfect-forward-secrecy',
    'metadata-protection',
    'anonymous-routing',
    'traffic-normalization',
    'timing-protection',
    'pattern-protection',
    'synthetic-traffic'
  ],
  [SecurityLevel.ENHANCED]: [
    'perfect-forward-secrecy',
    'metadata-protection',
    'anonymous-routing',
    'traffic-normalization',
    'timing-protection',
    'hmac-drbg'
  ],
  [SecurityLevel.ESSENTIAL]: [
    'basic-encryption',
    'basic-authentication',
    'chacha20',
    'x25519'
  ]
};

/**
 * Asynchronously loads a specific crypto module on demand
 * 
 * @param {string} moduleName - The name of the module to load
 * @returns {Promise<Object>} - Promise resolving to the loaded module
 */
export async function loadCryptoModule(moduleName) {
  if (loadedCryptoModules.has(moduleName)) {
    return getCryptoModule(moduleName);
  }
  
  let module;
  
  // Use dynamic imports for each module to enable tree-shaking and code-splitting
  switch(moduleName) {
    // Essential level modules
    case 'aes':
      module = await import(/* webpackChunkName: "crypto-aes" */ './algorithms/aes.js');
      break;
    case 'sha256':
      module = await import(/* webpackChunkName: "crypto-sha256" */ './algorithms/sha256.js');
      break;
    case 'pbkdf2':
      module = await import(/* webpackChunkName: "crypto-pbkdf2" */ './algorithms/pbkdf2.js');
      break;
    case 'chacha20':
      module = await import(/* webpackChunkName: "crypto-chacha20" */ './algorithms/chacha20.js');
      break;
    case 'x25519':
      module = await import(/* webpackChunkName: "crypto-x25519" */ './algorithms/x25519.js');
      break;
    case 'metadata-protection':
      module = await import(/* webpackChunkName: "crypto-metadata-protection" */ './levels/essential/metadata-protection.ts');
      break;
    case 'key-ratcheting':
      module = await import(/* webpackChunkName: "crypto-key-ratcheting" */ './levels/essential/key-ratcheting.ts');
      break;
    case 'secure-storage':
      module = await import(/* webpackChunkName: "crypto-secure-storage" */ './levels/essential/secure-storage.ts');
      break;
      
    // Enhanced level modules  
    case 'hmac-drbg':
      module = await import(/* webpackChunkName: "crypto-hmac-drbg" */ './algorithms/hmac-drbg.js');
      break;
      
    // Maximum level modules
    case 'kyber':
      module = await import(/* webpackChunkName: "crypto-kyber" */ './algorithms/post-quantum/kyber.js');
      break;
    case 'dilithium':
      module = await import(/* webpackChunkName: "crypto-dilithium" */ './algorithms/post-quantum/dilithium.js');
      break;
    case 'sha3':
      module = await import(/* webpackChunkName: "crypto-sha3" */ './algorithms/sha3.js');
      break;
      
    default:
      throw new Error(`Unknown crypto module: ${moduleName}`);
  }
  
  loadedCryptoModules.add(moduleName);
  return module;
}

/**
 * Returns a previously loaded crypto module
 * 
 * @param {string} moduleName - The name of the module to get
 * @returns {Object} - The loaded crypto module
 */
export function getCryptoModule(moduleName) {
  if (!loadedCryptoModules.has(moduleName)) {
    throw new Error(`Crypto module not loaded: ${moduleName}. Call loadCryptoModule first.`);
  }
  
  // This would be implemented to retrieve from an internal cache
  // Determine the path based on the module name
  let path;
  if (moduleName === 'kyber' || moduleName === 'dilithium') {
    path = `./algorithms/post-quantum/${moduleName}.js`;
  } else if (moduleName === 'metadata-protection' || moduleName === 'key-ratcheting' || moduleName === 'secure-storage') {
    path = `./levels/essential/${moduleName}.ts`;
  } else {
    path = `./algorithms/${moduleName}.js`;
  }
  
  return require(path);
}

/**
 * Preloads all crypto modules for a specific security level
 * @param {SecurityLevel} level - The security level
 */
async function preloadCryptoModules(level) {
  if (!Object.values(SecurityLevel).includes(level)) {
    throw new Error(`Invalid security level: ${level}`);
  }

  const modules = cryptoModules[level];
  for (const module of modules) {
    await import(`./${module}.js`);
  }
}

/**
 * Gets the list of available crypto modules for a specific security level
 * @param {SecurityLevel} level - The security level
 * @returns {string[]} Array of module names
 */
function getAvailableModules(level) {
  if (!Object.values(SecurityLevel).includes(level)) {
    throw new Error(`Invalid security level: ${level}`);
  }

  return cryptoModules[level];
}

/**
 * Checks if a specific crypto module is available for a security level
 * @param {string} moduleName - Name of the crypto module
 * @param {SecurityLevel} level - The security level
 * @returns {boolean} Whether the module is available
 */
function isModuleAvailable(moduleName, level) {
  if (!Object.values(SecurityLevel).includes(level)) {
    throw new Error(`Invalid security level: ${level}`);
  }

  return cryptoModules[level].includes(moduleName);
}

export default {
  loadCryptoModule,
  getCryptoModule,
  preloadCryptoModules,
  getAvailableModules,
  isModuleAvailable
}; 