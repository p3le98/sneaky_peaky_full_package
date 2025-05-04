/**
 * Crypto Configuration Module
 * 
 * This module provides a configuration interface for selectively importing only 
 * the necessary cryptographic algorithms based on security tier requirements.
 * 
 * Each security tier progressively adds more cryptographic capabilities:
 * - Essential: Basic encryption capabilities for standard message protection
 * - Enhanced: Adds additional layers of metadata protection and timing obfuscation
 * - Maximum: Includes advanced cryptographic protocols and post-quantum algorithms
 */

// Tracking which crypto modules have been loaded
const loadedCryptoModules = new Set();

// Available crypto modules by security tier
const CRYPTO_MODULES = {
  essential: [
    'aes',
    'sha256',
    'pbkdf2'
  ],
  enhanced: [
    'chacha20',
    'x25519',
    'hmac-drbg'
  ],
  maximum: [
    'kyber',
    'dilithium',
    'sha3'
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
    // Essential tier modules
    case 'aes':
      module = await import(/* webpackChunkName: "crypto-aes" */ './algorithms/aes.js');
      break;
    case 'sha256':
      module = await import(/* webpackChunkName: "crypto-sha256" */ './algorithms/sha256.js');
      break;
    case 'pbkdf2':
      module = await import(/* webpackChunkName: "crypto-pbkdf2" */ './algorithms/pbkdf2.js');
      break;
      
    // Enhanced tier modules  
    case 'chacha20':
      module = await import(/* webpackChunkName: "crypto-chacha20" */ './algorithms/chacha20.js');
      break;
    case 'x25519':
      module = await import(/* webpackChunkName: "crypto-x25519" */ './algorithms/x25519.js');
      break;
    case 'hmac-drbg':
      module = await import(/* webpackChunkName: "crypto-hmac-drbg" */ './algorithms/hmac-drbg.js');
      break;
      
    // Maximum tier modules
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
  // For now, this is a placeholder as loadCryptoModule handles the actual loading
  return require(`./algorithms/${moduleName === 'kyber' || moduleName === 'dilithium' ? 'post-quantum/' : ''}${moduleName}.js`);
}

/**
 * Preloads all crypto modules for a specific security tier
 * 
 * @param {string} tier - The security tier ('essential', 'enhanced', or 'maximum')
 * @returns {Promise<void>} - Promise that resolves when all modules are loaded
 */
export async function loadTierCryptoModules(tier) {
  const tiers = ['essential'];
  
  if (tier === 'enhanced' || tier === 'maximum') {
    tiers.push('enhanced');
  }
  
  if (tier === 'maximum') {
    tiers.push('maximum');
  }
  
  const modulePromises = [];
  
  for (const currentTier of tiers) {
    const modules = CRYPTO_MODULES[currentTier] || [];
    for (const moduleName of modules) {
      modulePromises.push(loadCryptoModule(moduleName));
    }
  }
  
  await Promise.all(modulePromises);
}

/**
 * Gets the list of available crypto modules for a specific security tier
 * 
 * @param {string} tier - The security tier ('essential', 'enhanced', or 'maximum')
 * @returns {string[]} - Array of module names available for the tier
 */
export function getAvailableCryptoModules(tier) {
  const modules = [...CRYPTO_MODULES.essential];
  
  if (tier === 'enhanced' || tier === 'maximum') {
    modules.push(...CRYPTO_MODULES.enhanced);
  }
  
  if (tier === 'maximum') {
    modules.push(...CRYPTO_MODULES.maximum);
  }
  
  return modules;
}

/**
 * Checks if a specific crypto module is available for a security tier
 * 
 * @param {string} moduleName - The name of the module to check
 * @param {string} tier - The security tier ('essential', 'enhanced', or 'maximum')
 * @returns {boolean} - True if the module is available for the tier
 */
export function isCryptoModuleAvailable(moduleName, tier) {
  return getAvailableCryptoModules(tier).includes(moduleName);
}

export default {
  loadCryptoModule,
  getCryptoModule,
  loadTierCryptoModules,
  getAvailableCryptoModules,
  isCryptoModuleAvailable
}; 