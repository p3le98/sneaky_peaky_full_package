/**
 * Feature Loader Module
 * 
 * This module manages granular feature loading for different security tiers,
 * allowing individual features to be loaded on-demand rather than loading
 * entire tiers at once.
 */

// Feature registry - maps feature IDs to their loading functions and dependencies
const featureRegistry = new Map();

// Feature status tracking - which features are currently loaded
const loadedFeatures = new Set();

// Security tier feature mapping - which features belong to which tiers
const tierFeatureMap = {
  essential: [
    'core-encryption',
    'key-management',
    'self-destruct'
  ],
  enhanced: [
    'metadata-protection',
    'time-variance',
    'dummy-traffic',
    'subresource-integrity',
    'secure-storage'
  ],
  maximum: [
    'tor-integration',
    'circuit-management',
    'tensorflow-analysis'
  ]
};

// Module cache for optimizing dynamic imports
const moduleCache = new Map();

/**
 * Register a feature with the loader
 * 
 * @param {string} featureId - Unique identifier for the feature
 * @param {Function} loadFunction - Function to load the feature
 * @param {Function} unloadFunction - Function to unload the feature
 * @param {Array<string>} dependencies - Feature IDs this feature depends on
 * @param {string} tier - Security tier this feature belongs to
 */
export function registerFeature(featureId, loadFunction, unloadFunction, dependencies = [], tier = 'essential') {
  featureRegistry.set(featureId, {
    id: featureId,
    load: loadFunction,
    unload: unloadFunction,
    dependencies,
    tier
  });
}

/**
 * Initialize the feature loader
 * 
 * @returns {Promise<boolean>} - True if initialization was successful
 */
export async function initialize() {
  // Clear any loaded features
  loadedFeatures.clear();
  
  return true;
}

/**
 * Load a specific feature by ID
 * 
 * @param {string} featureId - ID of the feature to load
 * @returns {Promise<boolean>} - True if the feature was loaded successfully
 */
export async function loadFeature(featureId) {
  // Check if the feature is already loaded
  if (loadedFeatures.has(featureId)) {
    console.log(`Feature ${featureId} is already loaded`);
    return true;
  }
  
  // Check if the feature exists in the registry
  const feature = featureRegistry.get(featureId);
  if (!feature) {
    console.error(`Feature ${featureId} is not registered`);
    return false;
  }
  
  // Load dependencies first
  for (const dependencyId of feature.dependencies) {
    const dependencyLoaded = await loadFeature(dependencyId);
    if (!dependencyLoaded) {
      console.error(`Failed to load dependency ${dependencyId} for feature ${featureId}`);
      return false;
    }
  }
  
  // Load the feature
  try {
    console.log(`Loading feature: ${featureId}`);
    const result = await feature.load();
    
    if (result) {
      loadedFeatures.add(featureId);
      console.log(`Feature ${featureId} loaded successfully`);
      return true;
    } else {
      console.error(`Feature ${featureId} failed to load`);
      return false;
    }
  } catch (error) {
    console.error(`Error loading feature ${featureId}:`, error);
    return false;
  }
}

/**
 * Unload a specific feature by ID
 * 
 * @param {string} featureId - ID of the feature to unload
 * @returns {Promise<boolean>} - True if the feature was unloaded successfully
 */
export async function unloadFeature(featureId) {
  // Check if the feature is loaded
  if (!loadedFeatures.has(featureId)) {
    console.log(`Feature ${featureId} is not loaded`);
    return true;
  }
  
  // Check if the feature exists in the registry
  const feature = featureRegistry.get(featureId);
  if (!feature) {
    console.error(`Feature ${featureId} is not registered`);
    return false;
  }
  
  // Check if any loaded features depend on this one
  for (const [id, registeredFeature] of featureRegistry.entries()) {
    if (loadedFeatures.has(id) && registeredFeature.dependencies.includes(featureId)) {
      console.error(`Cannot unload feature ${featureId} because feature ${id} depends on it`);
      return false;
    }
  }
  
  // Unload the feature
  try {
    console.log(`Unloading feature: ${featureId}`);
    const result = await feature.unload();
    
    if (result) {
      loadedFeatures.delete(featureId);
      console.log(`Feature ${featureId} unloaded successfully`);
      return true;
    } else {
      console.error(`Feature ${featureId} failed to unload`);
      return false;
    }
  } catch (error) {
    console.error(`Error unloading feature ${featureId}:`, error);
    return false;
  }
}

/**
 * Load all features for a specific security tier
 * 
 * @param {string} tier - Security tier to load features for
 * @returns {Promise<{success: boolean, loaded: Array<string>, failed: Array<string>}>} - Result of loading features
 */
export async function loadTierFeatures(tier) {
  console.log(`Loading features for tier: ${tier}`);
  
  // Get all features for this tier and lower tiers
  const features = getAvailableFeaturesForTier(tier);
  
  // Track which features were loaded and which failed
  const loaded = [];
  const failed = [];
  
  // Unload any features that are not in this tier or lower
  await unloadHigherTierFeatures(tier);
  
  // Load each feature
  for (const featureId of features) {
    const success = await loadFeature(featureId);
    
    if (success) {
      loaded.push(featureId);
    } else {
      failed.push(featureId);
    }
  }
  
  return {
    success: failed.length === 0,
    loaded,
    failed
  };
}

/**
 * Unload features from higher tiers than the specified tier
 * 
 * @param {string} tier - Security tier to keep features for
 * @returns {Promise<void>}
 */
async function unloadHigherTierFeatures(tier) {
  const tierKeys = Object.keys(tierFeatureMap);
  const tierIndex = tierKeys.indexOf(tier);
  
  if (tierIndex === -1) {
    return;
  }
  
  // Get features from higher tiers
  const higherTierFeatures = [];
  for (let i = tierIndex + 1; i < tierKeys.length; i++) {
    higherTierFeatures.push(...tierFeatureMap[tierKeys[i]]);
  }
  
  // Unload higher tier features that are currently loaded
  for (const featureId of higherTierFeatures) {
    if (loadedFeatures.has(featureId)) {
      await unloadFeature(featureId);
    }
  }
}

/**
 * Check if a feature is loaded
 * 
 * @param {string} featureId - Feature ID to check
 * @returns {boolean} - True if the feature is loaded
 */
export function isFeatureLoaded(featureId) {
  return loadedFeatures.has(featureId);
}

/**
 * Get the tier for a specific feature
 * 
 * @param {string} featureId - Feature ID to check
 * @returns {string|null} - Tier name or null if feature not found
 */
export function getFeatureTier(featureId) {
  const feature = featureRegistry.get(featureId);
  return feature ? feature.tier : null;
}

/**
 * Get all available features
 * 
 * @returns {Array<string>} - List of all registered feature IDs
 */
export function getAllFeatures() {
  return Array.from(featureRegistry.keys());
}

/**
 * Get active features for current configuration
 * 
 * @returns {Array<string>} - List of currently loaded feature IDs
 */
export function getLoadedFeatures() {
  return Array.from(loadedFeatures);
}

/**
 * Get available features by tier
 * 
 * @param {string} tier - Security tier to check
 * @returns {Array<string>} - List of available feature IDs for that tier
 */
export function getAvailableFeaturesForTier(tier) {
  const tierKeys = Object.keys(tierFeatureMap);
  const tierIndex = tierKeys.indexOf(tier);
  
  if (tierIndex === -1) {
    return [];
  }
  
  // Include all features from this tier and lower tiers
  const features = [];
  for (let i = 0; i <= tierIndex; i++) {
    features.push(...tierFeatureMap[tierKeys[i]]);
  }
  
  return features;
}

/**
 * Register security features
 */
export async function registerSecurityFeatures() {
  // Register Subresource Integrity (SRI) feature
  registerFeature(
    'subresource-integrity',
    async () => {
      // Dynamic import SRI validator (moved from src to js directory)
      const { SRIValidator } = await import('./security/sri-validator.js');
      const sriValidator = new SRIValidator('enhanced');
      
      // Expose SRI validator globally for use in other features
      window.sriValidator = sriValidator;
      
      console.log('Subresource Integrity (SRI) feature loaded');
      return true;
    },
    async () => {
      delete window.sriValidator;
      console.log('Subresource Integrity (SRI) feature unloaded');
      return true;
    },
    [],
    'enhanced'
  );
  
  // Register Secure Storage feature
  registerFeature(
    'secure-storage',
    async () => {
      // Dynamic import from js directory, not src
      const { SecureStorage } = await import('./security/secure-storage.js');
      const secureStorage = new SecureStorage('enhanced');
      await secureStorage.initialize();
      
      // Expose secure storage globally for use in other features
      window.secureStorage = secureStorage;
      
      console.log('Secure Storage feature loaded');
      return true;
    },
    async () => {
      if (window.secureStorage) {
        await window.secureStorage.clear();
        delete window.secureStorage;
      }
      console.log('Secure Storage feature unloaded');
      return true;
    },
    ['core-encryption'],
    'enhanced'
  );
  
  // Register CSP Reporting feature
  registerFeature(
    'csp-reporting',
    async () => {
      // Dynamic import from js directory, not src
      const { CSPReporter } = await import('./security/csp-reporter.js');
      const { CSPManager } = await import('./security/csp-manager.js');
      
      // Create or get CSP Manager
      const cspManager = window.cspManager || new CSPManager();
      const cspReporter = new CSPReporter('maximum', cspManager);
      
      // Expose CSP reporter globally for use in other features
      window.cspManager = cspManager;
      window.cspReporter = cspReporter;
      
      console.log('CSP Reporting feature loaded');
      return true;
    },
    async () => {
      delete window.cspReporter;
      console.log('CSP Reporting feature unloaded');
      return true;
    },
    [],
    'maximum'
  );
  
  // Register TensorFlow Analysis feature
  registerFeature(
    'tensorflow-analysis',
    async () => {
      try {
        // Use webpack chunk name to ensure it's separated from the main bundle
        const { initializeTensorflowAnalysis } = await import(/* webpackChunkName: "tensorflow" */ './tensorflow-analysis.js');
        await initializeTensorflowAnalysis();
        
        console.log('TensorFlow Analysis feature loaded');
        return true;
      } catch (error) {
        console.error('Failed to load TensorFlow Analysis:', error);
        return false;
      }
    },
    async () => {
      // Cleanup any TensorFlow resources
      if (window.tensorflowAnalysis) {
        await window.tensorflowAnalysis.dispose();
        delete window.tensorflowAnalysis;
      }
      
      console.log('TensorFlow Analysis feature unloaded');
      return true;
    },
    [],
    'maximum'
  );
  
  // Register Tor Integration feature
  registerFeature(
    'tor-integration',
    async () => {
      try {
        // Use webpack chunk name to ensure it's separated from the main bundle
        const { initializeTorService } = await import(/* webpackChunkName: "tor" */ './tor-service.js');
        await initializeTorService();
        
        console.log('Tor Integration feature loaded');
        return true;
      } catch (error) {
        console.error('Failed to load Tor Integration:', error);
        return false;
      }
    },
    async () => {
      if (window.torService) {
        await window.torService.shutdown();
        delete window.torService;
      }
      
      console.log('Tor Integration feature unloaded');
      return true;
    },
    [],
    'maximum'
  );
  
  // Register Permission Hardening feature
  registerFeature(
    'permission-hardening',
    async () => {
      const { PermissionHardening } = await import('./security/permission-hardening.js');
      const permissionHardening = new PermissionHardening('maximum');
      
      // Expose permission hardening globally for use in other features
      window.permissionHardening = permissionHardening;
      
      // Enable core features based on tier
      await permissionHardening.enableFeature('ENCRYPTION');
      
      if (window.securityTier === 'enhanced' || window.securityTier === 'maximum') {
        await permissionHardening.enableFeature('EMAIL_INTEGRATION');
        await permissionHardening.enableFeature('METADATA_PROTECTION');
      }
      
      if (window.securityTier === 'maximum') {
        await permissionHardening.enableFeature('TOR_ROUTING');
      }
      
      console.log('Permission Hardening feature loaded');
      return true;
    },
    async () => {
      if (window.permissionHardening) {
        // Disable non-essential features when unloaded
        await window.permissionHardening.disableFeature('TOR_ROUTING');
        await window.permissionHardening.disableFeature('METADATA_PROTECTION');
        delete window.permissionHardening;
      }
      console.log('Permission Hardening feature unloaded');
      return true;
    },
    [],
    'maximum'
  );
}

/**
 * Update security components for the current tier
 * @param {string} tier - Security tier
 */
async function updateSecurityComponentsForTier(tier) {
  // Update SRI Validator tier if it exists
  if (window.sriValidator) {
    window.sriValidator.setTier(tier);
  }
  
  // Update Secure Storage tier if it exists
  if (window.secureStorage) {
    window.secureStorage.setTier(tier);
  }
  
  // Update CSP Reporter tier if it exists
  if (window.cspReporter) {
    window.cspReporter.setTier(tier);
  }
  
  // Update Permission Hardening tier if it exists
  if (window.permissionHardening) {
    await window.permissionHardening.setTier(tier);
  }
} 