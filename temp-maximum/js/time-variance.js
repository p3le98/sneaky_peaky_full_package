/**
 * Time Variance Module
 * 
 * This module implements timing protection to prevent timing analysis attacks.
 * It introduces controlled variance in time-sensitive operations to obscure actual execution times.
 * The module is loaded as part of the enhanced security tier.
 */

let isInitialized = false;
let config = {
  enabled: false,
  minDelay: 10,
  maxDelay: 100,
  varianceDistribution: 'gaussian', // 'uniform', 'gaussian', 'exponential'
  operationCategories: {
    network: true,
    cryptographic: true,
    storage: true
  }
};

// Store intervals for cleanup
const intervals = [];

/**
 * Initialize the time variance system
 */
export async function initializeTimeVariance() {
  if (isInitialized) return true;
  
  console.log('Initializing time variance protection...');
  
  try {
    // Load configuration if it exists
    const storedConfig = await loadConfiguration();
    if (storedConfig) {
      config = { ...config, ...storedConfig };
    }
    
    // Initialize timers for randomizing operations
    startRandomizationTimers();
    
    isInitialized = true;
    config.enabled = true;
    
    console.log('Time variance protection initialized successfully');
    return true;
  } catch (error) {
    console.error('Failed to initialize time variance protection:', error);
    return false;
  }
}

/**
 * Shut down the time variance system
 */
export async function shutdownTimeVariance() {
  if (!isInitialized) return true;
  
  console.log('Shutting down time variance protection...');
  
  try {
    // Stop all timers
    intervals.forEach(interval => clearInterval(interval));
    intervals.length = 0;
    
    isInitialized = false;
    config.enabled = false;
    
    console.log('Time variance protection shut down successfully');
    return true;
  } catch (error) {
    console.error('Failed to shut down time variance protection:', error);
    return false;
  }
}

/**
 * Load configuration from storage
 */
async function loadConfiguration() {
  try {
    const data = await chrome.storage.local.get('timeVarianceConfig');
    return data.timeVarianceConfig || null;
  } catch (error) {
    console.error('Error loading time variance configuration:', error);
    return null;
  }
}

/**
 * Save configuration to storage
 */
async function saveConfiguration() {
  try {
    await chrome.storage.local.set({ timeVarianceConfig: config });
    return true;
  } catch (error) {
    console.error('Error saving time variance configuration:', error);
    return false;
  }
}

/**
 * Start timers for randomizing operation timing
 */
function startRandomizationTimers() {
  // Create a timer for periodic randomness seeding
  const seedInterval = setInterval(() => {
    // Introduce entropy to the random number generator
    const timestamp = Date.now();
    const entropy = new Uint8Array(8);
    for (let i = 0; i < 8; i++) {
      entropy[i] = (timestamp >> (i * 8)) & 0xFF;
    }
    crypto.getRandomValues(entropy);
  }, 30000);
  
  intervals.push(seedInterval);
}

/**
 * Introduce a variable delay to an operation
 * 
 * @param {string} category - Operation category (network, cryptographic, storage)
 * @returns {Promise<void>} - Promise that resolves after the delay
 */
export async function addTimeVariance(category = 'cryptographic') {
  if (!isInitialized || !config.enabled || !config.operationCategories[category]) {
    return;
  }
  
  // Calculate delay based on configured distribution
  let delay = 0;
  
  switch (config.varianceDistribution) {
    case 'uniform':
      delay = Math.random() * (config.maxDelay - config.minDelay) + config.minDelay;
      break;
      
    case 'gaussian':
      // Simple approximation of a Gaussian distribution
      const u1 = Math.random();
      const u2 = Math.random();
      const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
      // Scale to our desired range
      const range = config.maxDelay - config.minDelay;
      const mean = config.minDelay + range / 2;
      const stdDev = range / 6; // 99.7% of values within range
      delay = Math.max(config.minDelay, Math.min(config.maxDelay, mean + z0 * stdDev));
      break;
      
    case 'exponential':
      // Exponential distribution
      const lambda = 1 / ((config.maxDelay - config.minDelay) / 3);
      delay = config.minDelay - Math.log(1 - Math.random()) / lambda;
      delay = Math.min(delay, config.maxDelay);
      break;
  }
  
  // Apply the delay
  return new Promise(resolve => setTimeout(resolve, delay));
}

/**
 * Update configuration
 * 
 * @param {Object} newConfig - New configuration parameters
 * @returns {Promise<boolean>} - Whether the update was successful
 */
export async function updateConfiguration(newConfig) {
  if (!isInitialized) return false;
  
  // Update config with new values
  config = { ...config, ...newConfig };
  
  // Save to storage
  return await saveConfiguration();
}

/**
 * Get current configuration
 * 
 * @returns {Object} - Current configuration
 */
export function getConfiguration() {
  return { ...config };
}

/**
 * Handle messages related to time variance
 * 
 * @param {Object} request - The message request
 * @param {Object} sender - The message sender
 * @returns {Promise<Object|null>} - The response or null if not handled
 */
export async function handleTimeVarianceMessage(request, sender) {
  if (!request || !request.action) {
    return null;
  }
  
  switch (request.action) {
    case 'timeVariance.getConfig':
      return {
        success: true,
        config: getConfiguration()
      };
      
    case 'timeVariance.updateConfig':
      if (request.config) {
        const success = await updateConfiguration(request.config);
        return { success };
      }
      return { success: false, error: 'No configuration provided' };
      
    case 'timeVariance.addVariance':
      await addTimeVariance(request.category || 'cryptographic');
      return { success: true };
      
    default:
      return null; // Not a time variance message
  }
} 