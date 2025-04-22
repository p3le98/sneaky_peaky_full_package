/**
 * Metadata Protection Integration Module
 * Combines all metadata protection mechanisms into a unified system
 */

const timingProtection = require('./timingProtection');
const fingerprintProtection = require('./fingerprintProtection');

// Protection tiers
const PROTECTION_LEVELS = {
  BASIC: 'basic',       // Basic protection for non-sensitive operations
  STANDARD: 'standard', // Balanced protection for most operations
  ENHANCED: 'enhanced'  // Maximum protection for highly sensitive operations
};

// Current configuration
let config = {
  protectionLevel: PROTECTION_LEVELS.STANDARD,
  modules: {
    timing: true,
    fingerprinting: true,
    headers: true
  }
};

/**
 * Initializes the metadata protection system
 * @param {Object} options - Configuration options
 */
function initialize(options = {}) {
  config = {
    ...config,
    ...options
  };
  
  // Configure individual modules
  if (config.modules.timing) {
    timingProtection.configure({
      protectionLevel: config.protectionLevel
    });
  }
  
  if (config.modules.fingerprinting) {
    fingerprintProtection.configure({
      protectionLevel: config.protectionLevel
    });
    
    // Apply browser fingerprint protections immediately if in browser context
    if (typeof window !== 'undefined') {
      fingerprintProtection.applyProtections();
    }
  }
  
  console.log(`Metadata protection initialized with ${config.protectionLevel} protection level`);
}

/**
 * Applies timing protection to a sensitive operation
 * @param {Function} operation - The operation to protect
 * @param {Object} options - Options for timing protection
 * @return {Promise} Promise resolving with operation result
 */
async function protectTiming(operation, options = {}) {
  if (!config.modules.timing) {
    return operation();
  }
  
  return timingProtection.protectOperation(operation, options);
}

/**
 * Modifies headers to prevent fingerprinting
 * @param {Object} headers - Original headers
 * @return {Object} Modified headers
 */
function protectHeaders(headers = {}) {
  if (!config.modules.headers || !config.modules.fingerprinting) {
    return headers;
  }
  
  return fingerprintProtection.modifyHeaders(headers);
}

/**
 * Performs string comparison with timing attack protection
 * @param {string} a - First string
 * @param {string} b - Second string
 * @return {boolean} Whether strings match
 */
function secureCompare(a, b) {
  return timingProtection.constantTimeStringCompare(a, b);
}

/**
 * Changes the protection level for all modules
 * @param {string} level - Protection level
 */
function setProtectionLevel(level) {
  if (!Object.values(PROTECTION_LEVELS).includes(level)) {
    throw new Error(`Invalid protection level: ${level}`);
  }
  
  config.protectionLevel = level;
  
  // Update all modules
  if (config.modules.timing) {
    timingProtection.configure({ protectionLevel: level });
  }
  
  if (config.modules.fingerprinting) {
    fingerprintProtection.configure({ protectionLevel: level });
    
    // Reapply protections with new level if in browser
    if (typeof window !== 'undefined') {
      fingerprintProtection.applyProtections();
    }
  }
  
  console.log(`Protection level changed to ${level}`);
}

/**
 * Gets current protection configuration
 * @return {Object} Current configuration
 */
function getConfiguration() {
  return { ...config };
}

module.exports = {
  PROTECTION_LEVELS,
  initialize,
  protectTiming,
  protectHeaders,
  secureCompare,
  setProtectionLevel,
  getConfiguration
}; 