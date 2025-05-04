/**
 * Background Core Script
 * 
 * This script handles the essential encryption functionality.
 * It loads only the minimum required components for the extension to function,
 * with optimized loading of tier-specific features.
 */

// Import the feature loader module
import * as FeatureLoader from './js/feature-loader.js';

// Import the self-destruct module (part of essential tier)
import { initializeSelfDestruct, handleSelfDestructMessage } from './js/self-destruct.js';

// Import the Shamir's Secret Sharing library (part of essential tier)
import * as secrets from './js/secrets.js';

// Global state
let tempMessages = {};
let securityTier = 'essential'; // Default to essential tier

// Module cache for dynamically loaded modules
const moduleCache = new Map();

/**
 * Generic module loader with caching for on-demand loading
 * @param {string} modulePath - Path to the module
 * @returns {Promise<any>} - The loaded module
 */
async function loadModuleOnDemand(modulePath) {
  if (!moduleCache.has(modulePath)) {
    try {
      // Add webpack chunk name for better code splitting
      const module = await import(/* webpackChunkName: "[request]" */ modulePath);
      moduleCache.set(modulePath, module);
      console.log(`Module loaded: ${modulePath}`);
      return module;
    } catch (error) {
      console.error(`Failed to load module: ${modulePath}`, error);
      throw error;
    }
  }
  return moduleCache.get(modulePath);
}

/**
 * Clear module cache for modules that are no longer needed
 * @param {Array<string>} keepModules - Array of module paths to keep
 */
function clearUnusedModules(keepModules = []) {
  const modulesToRemove = [];
  moduleCache.forEach((value, key) => {
    if (!keepModules.includes(key)) {
      modulesToRemove.push(key);
    }
  });
  
  modulesToRemove.forEach(modulePath => {
    moduleCache.delete(modulePath);
    console.log(`Module unloaded: ${modulePath}`);
  });
}

// Initialize secure key storage (minimal implementation)
class SecureKeyStorage {
  constructor() {
    this.keys = {};
  }

  async storeKey(id, key) {
    this.keys[id] = key;
    return true;
  }

  async getKey(id) {
    return this.keys[id] || null;
  }

  async deleteKey(id) {
    if (this.keys[id]) {
      delete this.keys[id];
      return true;
    }
    return false;
  }
}

const secureKeyStorage = new SecureKeyStorage();

// Initialize IndexedDB lazily
let dbPromise = null;

/**
 * Get the IndexedDB instance, creating it if needed
 * @returns {Promise<IDBDatabase>} - The IndexedDB database
 */
function getDatabase() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const dbName = 'cryptoOperations';
      const storeName = 'operations';
      const version = 1;
      
      const request = indexedDB.open(dbName, version);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'id' });
        }
      };
    });
  }
  
  return dbPromise;
}

// Tier management
async function setSecurityTier(tier) {
  securityTier = tier;
  await chrome.storage.local.set({ securityTier: tier });
  
  // Use the feature loader to load features for the selected tier
  const result = await FeatureLoader.loadTierFeatures(tier);
  
  // Clear unused modules to free memory
  if (tier !== 'maximum') {
    clearUnusedModules([
      './js/feature-loader.js',
      './js/self-destruct.js',
      './js/secrets.js'
    ]);
    
    // If we're no longer in the enhanced tier, unload OpenPGP
    if (tier === 'essential' && result.success) {
      // unloadOpenPGP();
    }
  }
  
  if (!result.success) {
    console.error('Failed to load all features for tier:', tier, result.failed);
  }
  
  return { 
    success: result.success, 
    tier, 
    loadedFeatures: result.loaded, 
    failedFeatures: result.failed 
  };
}

async function getSecurityTier() {
  const data = await chrome.storage.local.get('securityTier');
  return data.securityTier || 'essential';
}

// Register feature loading functions
async function registerFeatures() {
  // Register self-destruct feature (essential tier)
  FeatureLoader.registerFeature(
    'self-destruct',
    async () => {
      await initializeSelfDestruct();
      return true;
    },
    async () => true, // No-op for unload since it's essential
    [], // No dependencies
    'essential'
  );
  
  // Register core encryption feature (essential tier)
  FeatureLoader.registerFeature(
    'core-encryption',
    async () => true, // Already loaded via lightweight-pgp
    async () => true, // No-op for unload since it's essential
    [], // No dependencies
    'essential'
  );
  
  // Register key management feature (essential tier)
  FeatureLoader.registerFeature(
    'key-management',
    async () => true, // Already loaded as part of this script
    async () => true, // No-op for unload since it's essential
    ['core-encryption'], // Depends on core encryption
    'essential'
  );
  
  // Register key recovery feature (essential tier)
  FeatureLoader.registerFeature(
    'key-recovery',
    async () => {
      console.log('Key recovery feature loaded');
      return true;
    },
    async () => true, // No-op for unload since it's essential
    ['core-encryption', 'key-management'], // Dependencies
    'essential'
  );
  
  // Register metadata protection feature (enhanced tier)
  FeatureLoader.registerFeature(
    'metadata-protection',
    async () => {
      try {
        const { initializeMetadataProtection } = await loadModuleOnDemand('./js/metadata-protection.js');
        await initializeMetadataProtection();
        console.log('Metadata protection initialized');
        return true;
      } catch (error) {
        console.error('Failed to initialize metadata protection:', error);
        return false;
      }
    },
    async () => {
      moduleCache.delete('./js/metadata-protection.js');
      return true;
    },
    ['core-encryption'], // Dependencies
    'enhanced'
  );
  
  // Register enhanced features
  await FeatureLoader.registerSecurityFeatures();
}

/**
 * Generate keys with appropriate algorithm based on security tier
 */
async function generateKeys(userEmail, recipientEmail) {
  try {
    // ... existing code ...
  } catch (error) {
    console.error('Error generating keys:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Generate key shards using Shamir's Secret Sharing
 */
async function generateKeyShards(privateKey, numShards = 5, threshold = 3) {
  try {
    // Convert private key to hex string
    const privateKeyHex = stringToHex(privateKey);
    
    // Generate shares using Shamir's Secret Sharing
    const shares = secrets.share(privateKeyHex, numShards, threshold);
    
    return {
      success: true,
      shares,
      threshold
    };
  } catch (error) {
    console.error('Error generating key shards:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Recover private key from shards
 */
async function recoverPrivateKey(shards) {
  try {
    // Combine shares to recover the private key hex
    const privateKeyHex = secrets.combine(shards);
    
    // Convert hex back to string
    const privateKey = hexToString(privateKeyHex);
    
    return {
      success: true,
      privateKey
    };
  } catch (error) {
    console.error('Error recovering private key:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Helper function to convert string to hex
 */
function stringToHex(str) {
  let hex = '';
  for (let i = 0; i < str.length; i++) {
    const charCode = str.charCodeAt(i);
    hex += charCode.toString(16).padStart(4, '0');
  }
  return hex;
}

/**
 * Helper function to convert hex to string
 */
function hexToString(hex) {
  let str = '';
  for (let i = 0; i < hex.length; i += 4) {
    const charCode = parseInt(hex.substr(i, 4), 16);
    str += String.fromCharCode(charCode);
  }
  return str;
}

/**
 * Get the stored public key
 */
async function getStoredPublicKey() {
  const keyPair = await secureKeyStorage.getKey('pgpKeyPair');
  if (keyPair) {
    return {
      success: true,
      data: keyPair.publicKey
    };
  } else {
    return {
      success: false,
      error: 'No keys found'
    };
  }
}

/**
 * Get the stored private key
 */
async function getStoredPrivateKey() {
  const keyPair = await secureKeyStorage.getKey('pgpKeyPair');
  if (keyPair) {
    return {
      success: true,
      data: keyPair.privateKey
    };
  } else {
    return {
      success: false,
      error: 'No keys found'
    };
  }
}

/**
 * Delete keys
 */
async function deleteKeys() {
  // ... existing code ...
}

/**
 * Encrypt message
 */
async function encryptMessage(recipientEmail, message) {
  try {
    // ... existing code ...
  } catch (error) {
    console.error('Error encrypting message:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Decrypt message
 */
async function decryptMessage(encryptedMessage) {
  try {
    const privateKeyData = await getStoredPrivateKey();
    
    if (!privateKeyData.success) {
      return {
        success: false,
        error: 'No private key available'
      };
    }
    
    const decrypted = await decryptMessage({
      encryptedMessage,
      privateKeyArmored: privateKeyData.data
    });
    
    return {
      success: true,
      data: decrypted
    };
  } catch (error) {
    console.error('Error decrypting message:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Handle feature-related messages
 */
async function handleFeatureMessage(request, sender) {
  if (request.action === 'getSecurityTier') {
    return { success: true, tier: await getSecurityTier() };
  }
  
  if (request.action === 'setSecurityTier') {
    return await setSecurityTier(request.tier);
  }
  
  if (request.action === 'getLoadedFeatures') {
    return { 
      success: true, 
      features: FeatureLoader.getLoadedFeatures(),
      tier: await getSecurityTier()
    };
  }
  
  return null;
}

/**
 * Handle message
 */
async function handleMessage(request, sender) {
  // Handle feature-related messages
  const featureResponse = await handleFeatureMessage(request, sender);
  if (featureResponse) {
    return featureResponse;
  }
  
  // Handle self-destruct messages
  const selfDestructResponse = await handleSelfDestructMessage(request, sender);
  if (selfDestructResponse) {
    return selfDestructResponse;
  }
  
  // Handle standard PGP operations
  switch (request.action) {
    case 'generateKeys':
      return await generateKeys(request.email, request.recipientEmail);
    
    case 'getPublicKey':
      return await getStoredPublicKey();
    
    case 'getPrivateKey':
      return await getStoredPrivateKey();
    
    case 'deleteKeys':
      return await deleteKeys();
    
    case 'encryptMessage':
      return await encryptMessage(request.recipientEmail, request.message);
    
    case 'decryptMessage':
      return await decryptMessage(request.encryptedMessage);
    
    case 'generateKeyShards':
      return await generateKeyShards(
        request.privateKey, 
        request.numShards || 5, 
        request.threshold || 3
      );
    
    case 'recoverPrivateKey':
      return await recoverPrivateKey(request.shards);
    
    default:
      return null;
  }
}

// Set up message handling
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  handleMessage(request, sender)
    .then(response => {
      if (response) {
        sendResponse(response);
      }
    })
    .catch(error => {
      console.error('Error handling message:', error);
      sendResponse({
        success: false,
        error: error.message
      });
    });
  
  // Return true to indicate that the response will be sent asynchronously
  return true;
});

// Initialize features
(async () => {
  try {
    // Initialize feature loader
    await FeatureLoader.initialize();
    
    // Register features
    await registerFeatures();
    
    // Get the current security tier
    const tier = await getSecurityTier();
    
    // Load features for the current tier
    await setSecurityTier(tier);
    
    console.log('Background core initialized successfully');
  } catch (error) {
    console.error('Failed to initialize background core:', error);
  }
})(); 