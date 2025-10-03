/**
 * Feature Loader
 * 
 * This module handles granular feature loading for different security tiers.
 * Features can be loaded/unloaded on demand based on the security tier.
 */

import { secureKeyStorage } from './storage/secure-storage.js';
import { deviceManager } from './device-manager.js';
import { auditLogger } from './audit-logger.js';

// Feature registry and state
const featureRegistry = new Map();
const loadedFeatures = new Set();
const featureTiers = {
  essential: [],
  enhanced: [],
  maximum: []
};

// Health monitoring
const healthMetrics = new Map();
const HEALTH_CHECK_INTERVAL = 60000; // 1 minute

// Constants for security tiers
const SECURITY_TIERS = ['essential', 'enhanced', 'maximum'];

// Initialization state
let initialized = false;

/**
 * Register a feature in the feature registry
 * @param {string} featureId - Unique identifier for the feature
 * @param {Function} loadFn - Async function to load the feature
 * @param {Function} unloadFn - Async function to unload the feature
 * @param {Array<string>} dependencies - Array of feature dependencies
 * @param {string} tier - The security tier ('essential', 'enhanced', 'maximum')
 * @param {Object} compatibility - Compatibility requirements
 * @returns {boolean} - Success status
 */
export function registerFeature(featureId, loadFn, unloadFn, dependencies = [], tier = 'essential', compatibility = {}) {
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
    tier,
    compatibility,
    state: {
      lastLoaded: null,
      lastUnloaded: null,
      loadCount: 0,
      unloadCount: 0,
      errorCount: 0,
      lastError: null
    }
  });
  
  // Add to tier list
  featureTiers[tier].push(featureId);
  
  // Initialize health metrics
  healthMetrics.set(featureId, {
    loadTime: [],
    unloadTime: [],
    errorCount: 0,
    lastError: null,
    resourceUsage: {
      memory: [],
      cpu: []
    }
  });
  
  console.log(`Feature registered: ${featureId} (tier: ${tier})`);
  return true;
}

/**
 * Initialize the feature loader
 * @returns {Promise<boolean>} - Success status
 */
export async function initialize() {
  if (initialized) return true;
  
  try {
    // Load saved state
    const savedState = await secureKeyStorage.getKey('featureLoaderState');
    if (savedState) {
      // Restore loaded features
      for (const featureId of savedState.loadedFeatures) {
        if (featureRegistry.has(featureId)) {
          loadedFeatures.add(featureId);
        }
      }
      
      // Restore feature states
      for (const [featureId, state] of Object.entries(savedState.featureStates)) {
        if (featureRegistry.has(featureId)) {
          featureRegistry.get(featureId).state = state;
        }
      }
    }
    
    // Get the current security tier
    const { securityTier } = await chrome.storage.local.get('securityTier');
    
    if (securityTier) {
      await loadTierFeatures(securityTier);
    } else {
      await chrome.storage.local.set({ securityTier: 'essential' });
      await loadTierFeatures('essential');
    }
    
    // Set up event listener for changes to security tier
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes.securityTier) {
        loadTierFeatures(changes.securityTier.newValue);
      }
    });
    
    // Start health monitoring
    startHealthMonitoring();
    
    initialized = true;
    return true;
  } catch (error) {
    console.error('Failed to initialize feature loader:', error);
    return false;
  }
}

/**
 * Check feature compatibility
 * @param {string} featureId - Feature ID to check
 * @returns {Promise<boolean>} - Compatibility status
 */
async function checkFeatureCompatibility(featureId) {
  const feature = featureRegistry.get(featureId);
  if (!feature) return false;
  
  const { compatibility } = feature;
  
  // Check version compatibility
  if (compatibility.minVersion) {
    const currentVersion = await getCurrentVersion();
    if (currentVersion < compatibility.minVersion) {
      console.error(`Feature '${featureId}' requires version ${compatibility.minVersion} or higher`);
      return false;
    }
  }
  
  // Check environment compatibility
  if (compatibility.environment) {
    const environment = await getEnvironmentInfo();
    for (const [key, value] of Object.entries(compatibility.environment)) {
      if (environment[key] !== value) {
        console.error(`Feature '${featureId}' is not compatible with current environment`);
        return false;
      }
    }
  }
  
  // Check cross-feature compatibility
  if (compatibility.features) {
    for (const [depId, version] of Object.entries(compatibility.features)) {
      if (!loadedFeatures.has(depId)) {
        console.error(`Feature '${featureId}' requires feature '${depId}' to be loaded`);
        return false;
      }
      const depFeature = featureRegistry.get(depId);
      if (depFeature.compatibility.version < version) {
        console.error(`Feature '${featureId}' requires feature '${depId}' version ${version} or higher`);
        return false;
      }
    }
  }
  
  return true;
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
    // Check compatibility
    const isCompatible = await checkFeatureCompatibility(featureId);
    if (!isCompatible) {
      feature.state.errorCount++;
      feature.state.lastError = 'Compatibility check failed';
      return false;
    }
    
    // Load dependencies first
    for (const depId of feature.dependencies) {
      if (!loadedFeatures.has(depId)) {
        const success = await loadFeature(depId);
        if (!success) {
          console.error(`Failed to load dependency '${depId}' for feature '${featureId}'`);
          feature.state.errorCount++;
          feature.state.lastError = `Dependency '${depId}' failed to load`;
          return false;
        }
      }
    }
    
    // Measure load time
    const startTime = performance.now();
    
    // Load the feature
    const success = await feature.loadFn();
    
    const loadTime = performance.now() - startTime;
    healthMetrics.get(featureId).loadTime.push(loadTime);
    
    if (success) {
      loadedFeatures.add(featureId);
      feature.state.lastLoaded = Date.now();
      feature.state.loadCount++;
      
      // Save state
      await saveFeatureState();
      
      console.log(`Feature loaded: ${featureId} (${loadTime.toFixed(2)}ms)`);
      return true;
    } else {
      feature.state.errorCount++;
      feature.state.lastError = 'Load function returned false';
      return false;
    }
  } catch (error) {
    console.error(`Error loading feature '${featureId}':`, error);
    feature.state.errorCount++;
    feature.state.lastError = error.message;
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
    const feature = featureRegistry.get(featureId);
    
    // Measure unload time
    const startTime = performance.now();
    
    const success = await feature.unloadFn();
    
    const unloadTime = performance.now() - startTime;
    healthMetrics.get(featureId).unloadTime.push(unloadTime);
    
    if (success) {
      loadedFeatures.delete(featureId);
      feature.state.lastUnloaded = Date.now();
      feature.state.unloadCount++;
      
      // Save state
      await saveFeatureState();
      
      console.log(`Feature unloaded: ${featureId} (${unloadTime.toFixed(2)}ms)`);
      return true;
    } else {
      feature.state.errorCount++;
      feature.state.lastError = 'Unload function returned false';
      return false;
    }
  } catch (error) {
    console.error(`Error unloading feature '${featureId}':`, error);
    feature.state.errorCount++;
    feature.state.lastError = error.message;
    return false;
  }
}

/**
 * Save feature state
 */
async function saveFeatureState() {
  try {
    const state = {
      loadedFeatures: Array.from(loadedFeatures),
      featureStates: {}
    };
    
    for (const [featureId, feature] of featureRegistry.entries()) {
      state.featureStates[featureId] = feature.state;
    }
    
    await secureKeyStorage.setKey('featureLoaderState', state);
  } catch (error) {
    console.error('Failed to save feature state:', error);
  }
}

/**
 * Start health monitoring
 */
function startHealthMonitoring() {
  setInterval(async () => {
    for (const [featureId, metrics] of healthMetrics.entries()) {
      try {
        // Get resource usage
        const usage = await getResourceUsage(featureId);
        metrics.resourceUsage.memory.push(usage.memory);
        metrics.resourceUsage.cpu.push(usage.cpu);
        
        // Keep only last 10 measurements
        if (metrics.resourceUsage.memory.length > 10) {
          metrics.resourceUsage.memory.shift();
          metrics.resourceUsage.cpu.shift();
        }
        
        // Log health metrics
        if (config.auditLogging) {
          await auditLogger.log('feature_health', {
            featureId,
            metrics: {
              avgLoadTime: average(metrics.loadTime),
              avgUnloadTime: average(metrics.unloadTime),
              errorCount: metrics.errorCount,
              lastError: metrics.lastError,
              avgMemory: average(metrics.resourceUsage.memory),
              avgCpu: average(metrics.resourceUsage.cpu)
            }
          });
        }
      } catch (error) {
        console.error(`Failed to monitor health for feature '${featureId}':`, error);
      }
    }
  }, HEALTH_CHECK_INTERVAL);
}

/**
 * Get resource usage for a feature
 */
async function getResourceUsage(featureId) {
  // This is a placeholder - implement actual resource monitoring
  return {
    memory: Math.random() * 100,
    cpu: Math.random() * 10
  };
}

/**
 * Calculate average of an array
 */
function average(array) {
  if (array.length === 0) return 0;
  return array.reduce((a, b) => a + b, 0) / array.length;
}

/**
 * Get current version
 */
async function getCurrentVersion() {
  const manifest = chrome.runtime.getManifest();
  return manifest.version;
}

/**
 * Get environment information
 */
async function getEnvironmentInfo() {
  return {
    browser: navigator.userAgent,
    platform: navigator.platform,
    language: navigator.language
  };
}

// Export additional functions
export {
  checkFeatureCompatibility,
  getFeatureHealth,
  getFeatureState
};
