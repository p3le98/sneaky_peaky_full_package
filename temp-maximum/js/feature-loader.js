/**
 * Feature Loader
 * 
 * This module handles granular feature loading for different security tiers.
 * Features can be loaded/unloaded on demand based on the security tier.
 */

// Feature registry
const featureRegistry = new Map();
const loadedFeatures = new Set();
const featureTiers = {
  essential: [],
  enhanced: [],
  maximum: []
};

// Constants for security tiers
const SECURITY_TIERS = ['essential', 'enhanced', 'maximum'];

// Initialization state
let initialized = false;

/**
 * Register a feature in the feature registry
 * 
 * @param {string} featureId - Unique identifier for the feature
 * @param {Function} loadFn - Async function to load the feature
 * @param {Function} unloadFn - Async function to unload the feature
 * @param {Array<string>} dependencies - Array of feature dependencies
 * @param {string} tier - The security tier ('essential', 'enhanced', 'maximum')
 * @returns {boolean} - Success status
 */
export function registerFeature(featureId, loadFn, unloadFn, dependencies, tier) {
  if (featureRegistry.has(featureId)) {
    console.warn(`Feature '${featureId}' is already registered`);
    return false;
  }
  
  // Validate tier
  if (!SECURITY_TIERS.includes(tier)) {
    console.error(`Invalid security tier: ${tier}`);
    return false;
  }
  
  // Register the feature
  featureRegistry.set(featureId, {
    id: featureId,
    loadFn,
    unloadFn,
    dependencies,
    tier
  });
  
  // Add to tier list
  featureTiers[tier].push(featureId);
  
  console.log(`Feature registered: ${featureId} (tier: ${tier})`);
  return true;
}

/**
 * Initialize the feature loader
 * @returns {Promise<boolean>} - Success status
 */
export async function initialize() {
  if (initialized) {
    return true;
  }
  
  try {
    // Get the current security tier from storage
    const { securityTier } = await chrome.storage.local.get('securityTier');
    
    if (securityTier) {
      // If a security tier is set, load all features for that tier
      await loadTierFeatures(securityTier);
    } else {
      // Default to essential tier
      await chrome.storage.local.set({ securityTier: 'essential' });
      await loadTierFeatures('essential');
    }
    
    // Set up event listener for changes to security tier
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes.securityTier) {
        loadTierFeatures(changes.securityTier.newValue);
      }
    });
    
    initialized = true;
    return true;
  } catch (error) {
    console.error('Failed to initialize feature loader:', error);
    return false;
  }
}

/**
 * Check if the feature loader is initialized
 * @returns {boolean} - Initialization status
 */
export function isInitialized() {
  return initialized;
}

/**
 * Load a feature and its dependencies
 * @param {string} featureId - Feature ID to load
 * @returns {Promise<boolean>} - Success status
 */
export async function loadFeature(featureId) {
  if (!initialized) {
    console.error('Feature loader is not initialized');
    return false;
  }
  
  const feature = featureRegistry.get(featureId);
  
  if (!feature) {
    console.error(`Feature '${featureId}' is not registered`);
    return false;
  }
  
  if (loadedFeatures.has(featureId)) {
    console.log(`Feature '${featureId}' is already loaded`);
    return true;
  }
  
  try {
    // First, load all dependencies
    for (const depId of feature.dependencies) {
      if (!loadedFeatures.has(depId)) {
        const success = await loadFeature(depId);
        if (!success) {
          console.error(`Failed to load dependency '${depId}' for feature '${featureId}'`);
          return false;
        }
      }
    }
    
    // Then load the feature itself
    const success = await feature.loadFn();
    
    if (success) {
      loadedFeatures.add(featureId);
      console.log(`Feature loaded: ${featureId}`);
      return true;
    } else {
      console.error(`Failed to load feature: ${featureId}`);
      return false;
    }
  } catch (error) {
    console.error(`Error loading feature '${featureId}':`, error);
    return false;
  }
}

/**
 * Unload a feature if no other loaded features depend on it
 * @param {string} featureId - Feature ID to unload
 * @returns {Promise<boolean>} - Success status
 */
export async function unloadFeature(featureId) {
  if (!initialized) {
    console.error('Feature loader is not initialized');
    return false;
  }
  
  if (!loadedFeatures.has(featureId)) {
    console.log(`Feature '${featureId}' is not loaded`);
    return true;
  }
  
  // Check if any loaded features depend on this one
  let dependentFeatures = [];
  
  loadedFeatures.forEach(loadedFeatureId => {
    if (loadedFeatureId === featureId) return;
    
    const loadedFeature = featureRegistry.get(loadedFeatureId);
    if (loadedFeature && loadedFeature.dependencies.includes(featureId)) {
      dependentFeatures.push(loadedFeatureId);
    }
  });
  
  if (dependentFeatures.length > 0) {
    console.warn(`Cannot unload feature '${featureId}' because other features depend on it:`, dependentFeatures);
    return false;
  }
  
  try {
    // Unload the feature
    const feature = featureRegistry.get(featureId);
    const success = await feature.unloadFn();
    
    if (success) {
      loadedFeatures.delete(featureId);
      console.log(`Feature unloaded: ${featureId}`);
      return true;
    } else {
      console.error(`Failed to unload feature: ${featureId}`);
      return false;
    }
  } catch (error) {
    console.error(`Error unloading feature '${featureId}':`, error);
    return false;
  }
}

/**
 * Load all features for a specific security tier
 * @param {string} tier - Security tier ('essential', 'enhanced', 'maximum')
 * @returns {Promise<Object>} - Result object with loaded and failed features
 */
export async function loadTierFeatures(tier) {
  if (!initialized) {
    await initialize();
  }
  
  if (!SECURITY_TIERS.includes(tier)) {
    console.error(`Invalid security tier: ${tier}`);
    return { success: false, loaded: [], failed: ['invalid-tier'] };
  }
  
  // First, get all features for this tier and lower tiers
  const featuresToLoad = new Set();
  
  // Determine which tiers to include based on the selected tier
  const tiersToInclude = SECURITY_TIERS.slice(0, SECURITY_TIERS.indexOf(tier) + 1);
  
  // Collect all features from included tiers
  tiersToInclude.forEach(includedTier => {
    featureTiers[includedTier].forEach(featureId => {
      featuresToLoad.add(featureId);
    });
  });
  
  // Unload features that aren't in the current tier or lower
  const featuresToUnload = [...loadedFeatures].filter(
    featureId => !featuresToLoad.has(featureId)
  );
  
  // Result tracking
  const result = {
    loaded: [],
    failed: [],
    unloaded: []
  };
  
  // Unload features from higher tiers
  for (const featureId of featuresToUnload) {
    const success = await unloadFeature(featureId);
    if (success) {
      result.unloaded.push(featureId);
    } else {
      console.error(`Failed to unload feature: ${featureId}`);
    }
  }
  
  // Load features for the selected tier and lower
  for (const featureId of featuresToLoad) {
    // Skip already loaded features
    if (loadedFeatures.has(featureId)) {
      result.loaded.push(featureId);
      continue;
    }
    
    const success = await loadFeature(featureId);
    if (success) {
      result.loaded.push(featureId);
    } else {
      result.failed.push(featureId);
    }
  }
  
  return {
    success: result.failed.length === 0,
    loaded: result.loaded,
    unloaded: result.unloaded,
    failed: result.failed
  };
}

/**
 * Check if a feature is loaded
 * @param {string} featureId - Feature ID to check
 * @returns {boolean} - Whether the feature is loaded
 */
export function isFeatureLoaded(featureId) {
  return loadedFeatures.has(featureId);
}

/**
 * Get a list of all loaded features
 * @returns {Array<string>} - Array of loaded feature IDs
 */
export function getLoadedFeatures() {
  return [...loadedFeatures];
}

/**
 * Get a list of available features for a specific tier
 * @param {string} tier - Security tier ('essential', 'enhanced', 'maximum')
 * @returns {Array<string>} - Array of feature IDs available for the tier
 */
export function getAvailableFeaturesForTier(tier) {
  if (!SECURITY_TIERS.includes(tier)) {
    console.error(`Invalid security tier: ${tier}`);
    return [];
  }
  
  // Get features for this tier and lower tiers
  const features = [];
  const tierIndex = SECURITY_TIERS.indexOf(tier);
  
  for (let i = 0; i <= tierIndex; i++) {
    features.push(...featureTiers[SECURITY_TIERS[i]]);
  }
  
  return features;
}

/**
 * Register security features for enhanced and maximum tiers.
 * These are loaded dynamically to minimize bundle size.
 */
export async function registerSecurityFeatures() {
  // Only register enhanced and maximum tier features on demand
  // This helps minimize the essential tier bundle size
  
  // Enhanced tier features
  
  // Time variance feature (enhanced tier)
  registerFeature(
    'time-variance',
    async () => {
      try {
        const module = await import(/* webpackChunkName: "time-variance" */ './js/time-variance.js');
        await module.initializeTimeVariance();
        return true;
      } catch (error) {
        console.error('Failed to load time variance feature:', error);
        return false;
      }
    },
    async () => {
      // No need to import again since the module should be in the cache
      try {
        // Try to get the module from the window object
        const module = window.timeVarianceModule;
        if (module && module.shutdownTimeVariance) {
          await module.shutdownTimeVariance();
        }
        return true;
      } catch (error) {
        console.error('Failed to unload time variance feature:', error);
        return false;
      }
    },
    [],
    'enhanced'
  );
  
  // Dummy traffic feature (enhanced tier)
  registerFeature(
    'dummy-traffic',
    async () => {
      try {
        const module = await import(/* webpackChunkName: "dummy-traffic" */ './js/dummy-traffic.js');
        await module.initializeDummyTraffic();
        return true;
      } catch (error) {
        console.error('Failed to load dummy traffic feature:', error);
        return false;
      }
    },
    async () => {
      try {
        // Try to get the module from the window object
        const module = window.dummyTrafficModule;
        if (module && module.shutdownDummyTraffic) {
          await module.shutdownDummyTraffic();
        }
        return true;
      } catch (error) {
        console.error('Failed to unload dummy traffic feature:', error);
        return false;
      }
    },
    [],
    'enhanced'
  );
  
  // Maximum tier features
  
  // TensorFlow analysis feature (maximum tier) - Dynamically loaded
  registerFeature(
    'tensorflow-analysis',
    async () => {
      try {
        // Load TensorFlow dynamically to prevent inclusion in initial bundle
        const module = await import(/* webpackChunkName: "tensorflow" */ './js/tensorflow-analysis.js');
        await module.initializeTensorflow();
        return true;
      } catch (error) {
        console.error('Failed to load TensorFlow analysis feature:', error);
        return false;
      }
    },
    async () => {
      try {
        // Try to get the module from the window object
        const module = window.tensorflowModule;
        if (module && module.shutdownTensorflow) {
          await module.shutdownTensorflow();
        }
        return true;
      } catch (error) {
        console.error('Failed to unload TensorFlow analysis feature:', error);
        return false;
      }
    },
    [],
    'maximum'
  );
  
  // Tor integration feature (maximum tier)
  registerFeature(
    'tor-integration',
    async () => {
      try {
        const module = await import(/* webpackChunkName: "tor-service" */ './js/tor-service.js');
        await module.initializeTorService();
        return true;
      } catch (error) {
        console.error('Failed to load Tor integration feature:', error);
        return false;
      }
    },
    async () => {
      try {
        // Try to get the module from the window object
        const module = window.torServiceModule;
        if (module && module.shutdownTorService) {
          await module.shutdownTorService();
        }
        return true;
      } catch (error) {
        console.error('Failed to unload Tor integration feature:', error);
        return false;
      }
    },
    [],
    'maximum'
  );
  
  // Circuit management feature (maximum tier)
  registerFeature(
    'circuit-management',
    async () => {
      try {
        const module = await import(/* webpackChunkName: "circuit-management" */ './js/circuit-management.js');
        await module.initializeCircuitManagement();
        return true;
      } catch (error) {
        console.error('Failed to load circuit management feature:', error);
        return false;
      }
    },
    async () => {
      try {
        // Try to get the module from the window object
        const module = window.circuitManagementModule;
        if (module && module.shutdownCircuitManagement) {
          await module.shutdownCircuitManagement();
        }
        return true;
      } catch (error) {
        console.error('Failed to unload circuit management feature:', error);
        return false;
      }
    },
    ['tor-integration'],
    'maximum'
  );
} 