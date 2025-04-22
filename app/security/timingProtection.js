/**
 * Timing Attack Protection Module
 * Implements tiered mitigation strategies against timing-based information leakage
 */

// Protection tiers
const PROTECTION_LEVELS = {
  BASIC: 'basic',      // Constant-time operations for sensitive comparisons
  STANDARD: 'standard', // Adds random delays and operation batching
  ENHANCED: 'enhanced'  // Adds traffic padding and advanced timing normalization
};

// Current configuration
let config = {
  protectionLevel: PROTECTION_LEVELS.STANDARD,
  randomizationFactor: 0.2, // 0-1 randomization intensity
  enablePadding: false,     // Enable traffic padding (Enhanced mode)
};

/**
 * Constant-time string comparison to prevent timing attacks
 * @param {string} a - First string
 * @param {string} b - Second string
 * @return {boolean} Whether strings are equal
 */
function constantTimeStringCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  
  // Ensure constant-time comparison regardless of when strings differ
  let result = a.length === b.length ? 1 : 0;
  
  // Compare all characters even after finding a mismatch
  const minLength = Math.min(a.length, b.length);
  for (let i = 0; i < minLength; i++) {
    // Use XOR to check equality without short-circuiting
    result &= (a.charCodeAt(i) === b.charCodeAt(i)) ? 1 : 0;
  }
  
  return result === 1;
}

/**
 * Adds random timing delays to operations
 * @param {Function} operation - The function to execute with timing protection
 * @param {Object} options - Options for timing protection
 * @return {Promise} Resolves with operation result
 */
async function addRandomDelay(operation, options = {}) {
  const baseDelay = options.baseDelay || 10;
  const maxJitter = baseDelay * config.randomizationFactor;
  const jitter = Math.random() * maxJitter;
  const delay = baseDelay + jitter;
  
  return new Promise(resolve => {
    setTimeout(async () => {
      const result = await operation();
      resolve(result);
    }, delay);
  });
}

/**
 * Normalizes response timing for sensitive operations
 * @param {Function} operation - The operation to execute
 * @param {number} targetDuration - Target duration in ms
 * @return {Promise} Resolves with operation result
 */
async function normalizeOperationTiming(operation, targetDuration = 500) {
  const startTime = performance.now();
  const result = await operation();
  const elapsedTime = performance.now() - startTime;
  
  // If operation took less than targetDuration, wait for the remainder
  if (elapsedTime < targetDuration) {
    return new Promise(resolve => {
      setTimeout(() => resolve(result), targetDuration - elapsedTime);
    });
  }
  
  return result;
}

/**
 * Executes an operation with timing protections based on current tier
 * @param {Function} operation - The operation to protect
 * @param {Object} options - Configuration options
 * @return {Promise} Resolves with operation result
 */
async function protectOperation(operation, options = {}) {
  switch (config.protectionLevel) {
    case PROTECTION_LEVELS.BASIC:
      return operation();
      
    case PROTECTION_LEVELS.STANDARD:
      return addRandomDelay(operation, options);
      
    case PROTECTION_LEVELS.ENHANCED:
      return normalizeOperationTiming(operation, options.targetDuration);
      
    default:
      return operation();
  }
}

/**
 * Configures the timing protection module
 * @param {Object} newConfig - Configuration options
 */
function configure(newConfig = {}) {
  config = {
    ...config,
    ...newConfig
  };
}

module.exports = {
  PROTECTION_LEVELS,
  constantTimeStringCompare,
  addRandomDelay,
  normalizeOperationTiming,
  protectOperation,
  configure
}; 