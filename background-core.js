/**
 * Background Core Script
 * 
 * This script handles the essential encryption functionality.
 * It loads only the minimum required components for the extension to function.
 */

// Import the OpenPGP.js library through dynamic import to speed initial load
let openpgp = null;

// Module cache for dynamically loaded modules
const moduleCache = new Map();

// Import the feature loader module
import * as FeatureLoader from './js/feature-loader.js';

// Import the self-destruct module (part of essential tier)
import { initializeSelfDestruct, handleSelfDestructMessage } from './js/self-destruct.js';

// Import the Shamir's Secret Sharing library (part of essential tier)
import * as secrets from './js/secrets.js';

// Global state
let pgpKeyPair = null;
let tempMessages = {};
let securityTier = 'essential'; // Default to essential tier

/**
 * Initialize OpenPGP library
 * This is now loaded dynamically to reduce initial load time
 */
async function initializeOpenPGP() {
  if (openpgp) return openpgp;
  try {
    // Dynamic import of OpenPGP
    const module = await import('./lib/openpgp.min.js');
    openpgp = module.default;
    console.log('OpenPGP library loaded successfully');
    return openpgp;
  } catch (error) {
    console.error('Failed to load OpenPGP library:', error);
    throw error;
  }
}

/**
 * Generic module loader with caching
 * @param {string} modulePath - Path to the module
 * @returns {Promise<any>} - The loaded module
 */
async function loadModuleOnDemand(modulePath) {
  if (!moduleCache.has(modulePath)) {
    try {
      const module = await import(modulePath);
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

// Initialize IndexedDB (minimal implementation)
const dbPromise = (() => {
  const dbName = 'cryptoOperations';
  const storeName = 'operations';
  const version = 1;

  return new Promise((resolve, reject) => {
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
})();

// Tier management
async function setSecurityTier(tier) {
  securityTier = tier;
  await chrome.storage.local.set({ securityTier: tier });
  
  // Use the feature loader to load features for the selected tier
  const result = await FeatureLoader.loadTierFeatures(tier);
  
  if (!result.success) {
    console.error('Failed to load all features for tier:', tier, result.failed);
  }
  
  return { success: result.success, tier, loadedFeatures: result.loaded, failedFeatures: result.failed };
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
    async () => {
      // Initialize OpenPGP
      await initializeOpenPGP();
      return true;
    },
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
      const { initializeMetadataProtection } = await loadModuleOnDemand('./js/metadata-protection.js');
      await initializeMetadataProtection();
      console.log('Metadata protection feature loaded');
      return true;
    },
    async () => {
      // Unload the module by removing it from the cache
      clearUnusedModules(['./js/metadata-protection.js']);
      console.log('Metadata protection feature unloaded');
      return true;
    },
    ['core-encryption'], // Depends on core encryption
    'enhanced'
  );
  
  // Register time variance feature (enhanced tier)
  FeatureLoader.registerFeature(
    'time-variance',
    async () => {
      const { initializeTimeVariance } = await loadModuleOnDemand('./js/time-variance.js');
      await initializeTimeVariance();
      console.log('Time variance feature loaded');
      return true;
    },
    async () => {
      const timeVarianceModule = moduleCache.get('./js/time-variance.js');
      if (timeVarianceModule) {
        await timeVarianceModule.shutdownTimeVariance();
      }
      clearUnusedModules(['./js/time-variance.js']);
      console.log('Time variance feature unloaded');
      return true;
    },
    [], // No dependencies
    'enhanced'
  );
  
  // Register dummy traffic feature (enhanced tier)
  FeatureLoader.registerFeature(
    'dummy-traffic',
    async () => {
      const { initializeDummyTraffic } = await loadModuleOnDemand('./js/dummy-traffic.js');
      await initializeDummyTraffic();
      console.log('Dummy traffic feature loaded');
      return true;
    },
    async () => {
      const dummyTrafficModule = moduleCache.get('./js/dummy-traffic.js');
      if (dummyTrafficModule) {
        await dummyTrafficModule.shutdownDummyTraffic();
      }
      clearUnusedModules(['./js/dummy-traffic.js']);
      console.log('Dummy traffic feature unloaded');
      return true;
    },
    [], // No dependencies
    'enhanced'
  );
  
  // Register Tor integration feature (maximum tier)
  FeatureLoader.registerFeature(
    'tor-integration',
    async () => {
      const { initializeTorService } = await loadModuleOnDemand('./js/tor-service.js');
      await initializeTorService();
      console.log('Tor integration feature loaded');
      return true;
    },
    async () => {
      const torServiceModule = moduleCache.get('./js/tor-service.js');
      if (torServiceModule) {
        await torServiceModule.shutdownTorService();
      }
      clearUnusedModules(['./js/tor-service.js']);
      console.log('Tor integration feature unloaded');
      return true;
    },
    [], // No dependencies
    'maximum'
  );
  
  // Register circuit management feature (maximum tier)
  FeatureLoader.registerFeature(
    'circuit-management',
    async () => {
      const { initializeCircuitManagement } = await loadModuleOnDemand('./js/circuit-management.js');
      await initializeCircuitManagement();
      console.log('Circuit management feature loaded');
      return true;
    },
    async () => {
      const circuitManagementModule = moduleCache.get('./js/circuit-management.js');
      if (circuitManagementModule) {
        await circuitManagementModule.shutdownCircuitManagement();
      }
      clearUnusedModules(['./js/circuit-management.js']);
      console.log('Circuit management feature unloaded');
      return true;
    },
    ['tor-integration'], // Depends on Tor integration
    'maximum'
  );

  // Register TensorFlow analysis feature (maximum tier) - Now with dynamic loading
  FeatureLoader.registerFeature(
    'tensorflow-analysis',
    async () => {
      // Load TensorFlow dynamically to prevent inclusion in initial bundle
      const { initializeTensorflow } = await import(/* webpackChunkName: "tensorflow" */ './js/tensorflow-analysis.js');
      await initializeTensorflow();
      console.log('TensorFlow analysis feature loaded');
      return true;
    },
    async () => {
      // Clear TensorFlow from memory when not needed
      const tfModule = moduleCache.get('./js/tensorflow-analysis.js');
      if (tfModule && tfModule.shutdownTensorflow) {
        await tfModule.shutdownTensorflow();
      }
      clearUnusedModules(['./js/tensorflow-analysis.js']);
      console.log('TensorFlow analysis feature unloaded');
      return true;
    },
    [], // No dependencies
    'maximum' // Only available in maximum security tier
  );

  // Register WebAuthn feature (maximum tier)
  FeatureLoader.registerFeature(
    'webauthn-integration',
    async () => {
      const { initializeWebAuthn } = await loadModuleOnDemand('./js/webauthn-manager.js');
      const result = await initializeWebAuthn();
      console.log('WebAuthn integration feature loaded:', result ? 'success' : 'failed');
      return result;
    },
    async () => {
      clearUnusedModules(['./js/webauthn-manager.js']);
      console.log('WebAuthn integration feature unloaded');
      return true;
    },
    [], // No dependencies
    'maximum'
  );
}

// Initialize the feature registry
registerFeatures();

// Core PGP functions
async function generateKeys(userEmail, recipientEmail) {
  try {
    const { privateKey, publicKey } = await openpgp.generateKey({
      type: 'rsa',
      rsaBits: 4096,
      userIDs: [{ email: userEmail }],
      format: 'armored'
    });

    pgpKeyPair = {
      privateKey,
      publicKey,
      userEmail,
      recipientEmail,
      createdAt: Date.now()
    };

    await secureKeyStorage.storeKey('pgpKeyPair', pgpKeyPair);
    
    // Generate recovery shards for the private key
    const recoveryShards = await generateKeyShards(privateKey);
    
    // If WebAuthn is available and in Maximum tier, protect the key with WebAuthn
    let webAuthnProtection = null;
    
    if (securityTier === 'maximum') {
      try {
        // Check if WebAuthn feature is available
        const webAuthnAvailable = await FeatureLoader.isFeatureLoaded('webauthn-integration');
        
        if (webAuthnAvailable) {
          const { protectKey } = await loadModuleOnDemand('./js/webauthn-manager.js');
          webAuthnProtection = await protectKey(privateKey, userEmail);
          
          if (webAuthnProtection.success) {
            console.log('Private key protected with WebAuthn');
          } else {
            console.warn('WebAuthn protection failed:', webAuthnProtection.error);
          }
        }
      } catch (e) {
        console.error('Error with WebAuthn protection:', e);
      }
    }
    
    return {
      success: true,
      publicKey,
      privateKey,
      recoveryShards,
      webAuthnProtection: webAuthnProtection?.success || false
    };
  } catch (error) {
    console.error('Error generating keys:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Generate recovery shards for a private key using Shamir's Secret Sharing
 * @param {string} privateKey - The armored PGP private key
 * @param {number} numShards - Number of shards to generate (default: 5)
 * @param {number} threshold - Number of shards required for recovery (default: 3)
 * @returns {Promise<Array<string>>} - Array of key shards
 */
async function generateKeyShards(privateKey, numShards = 5, threshold = 3) {
  try {
    // Initialize secrets.js
    secrets.init();
    
    // Convert private key to hex for secret sharing
    const privateKeyHex = stringToHex(privateKey);
    
    // Generate shares
    const shares = secrets.share(privateKeyHex, numShards, threshold);
    
    // Store recovery information
    await secureKeyStorage.storeKey('keyRecoveryInfo', {
      numShards,
      threshold,
      createdAt: Date.now()
    });
    
    // Return the shares
    return shares;
  } catch (error) {
    console.error('Error generating key shards:', error);
    throw error;
  }
}

/**
 * Recover a private key from key shards
 * @param {Array<string>} shards - Array of key shards
 * @returns {Promise<Object>} - Result object with the recovered private key
 */
async function recoverPrivateKey(shards) {
  try {
    // Initialize secrets.js
    secrets.init();
    
    // Retrieve recovery info
    const recoveryInfo = await secureKeyStorage.getKey('keyRecoveryInfo');
    
    if (!recoveryInfo) {
      return {
        success: false,
        error: 'No recovery information found'
      };
    }
    
    // Combine shares to recover the key
    const privateKeyHex = secrets.combine(shards);
    
    if (!privateKeyHex) {
      return {
        success: false,
        error: 'Failed to recover key. Insufficient or invalid shards.'
      };
    }
    
    // Convert hex back to string
    const privateKey = hexToString(privateKeyHex);
    
    // Verify the key is valid
    try {
      await openpgp.readPrivateKey({ armoredKey: privateKey });
    } catch (e) {
      return {
        success: false,
        error: 'Recovered key is invalid'
      };
    }
    
    // Store the recovered key
    const keyPair = await secureKeyStorage.getKey('pgpKeyPair');
    
    if (keyPair) {
      keyPair.privateKey = privateKey;
      await secureKeyStorage.storeKey('pgpKeyPair', keyPair);
    } else {
      // If no keypair exists yet, create a minimal one
      await secureKeyStorage.storeKey('pgpKeyPair', {
        privateKey,
        createdAt: Date.now()
      });
    }
    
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
 * Convert a string to hex format
 * @param {string} str - Input string
 * @returns {string} - Hex representation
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
 * Convert hex back to string
 * @param {string} hex - Hex representation
 * @returns {string} - Original string
 */
function hexToString(hex) {
  let str = '';
  for (let i = 0; i < hex.length; i += 4) {
    const charCode = parseInt(hex.substr(i, 4), 16);
    str += String.fromCharCode(charCode);
  }
  return str;
}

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

async function getStoredPrivateKey() {
  const keyPair = await secureKeyStorage.getKey('pgpKeyPair');
  if (!keyPair) {
    return {
      success: false,
      error: 'No keys found'
    };
  }
  
  // If in Maximum tier and WebAuthn is available, retrieve the key using WebAuthn
  if (securityTier === 'maximum') {
    try {
      // Check if WebAuthn feature is available
      const webAuthnAvailable = await FeatureLoader.isFeatureLoaded('webauthn-integration');
      
      if (webAuthnAvailable) {
        const { isWebAuthnAvailable, retrieveProtectedKey } = await loadModuleOnDemand('./js/webauthn-manager.js');
        
        const available = await isWebAuthnAvailable();
        if (available) {
          // Try to find a WebAuthn-protected key
          const data = await chrome.storage.local.get(null);
          
          // Look for protected key entries
          const protectedKeyEntries = Object.keys(data).filter(key => key.startsWith('protectedKey_'));
          
          if (protectedKeyEntries.length > 0) {
            // Extract key ID from entry name
            const keyId = protectedKeyEntries[0].replace('protectedKey_', '');
            
            // Try to retrieve the protected key
            const result = await retrieveProtectedKey(keyId);
            
            if (result.success) {
              return {
                success: true,
                data: result.privateKey
              };
            }
            
            console.warn('WebAuthn key retrieval failed, falling back to stored key');
          }
        }
      }
    } catch (e) {
      console.error('Error with WebAuthn key retrieval:', e);
    }
  }
  
  // Fall back to standard storage
  return {
    success: true,
    data: keyPair.privateKey
  };
}

async function deleteKeys() {
  pgpKeyPair = null;
  await secureKeyStorage.deleteKey('pgpKeyPair');
  return {
    success: true
  };
}

async function encryptMessage(recipientEmail, message) {
  try {
    const publicKeyData = await getStoredPublicKey();
    
    if (!publicKeyData.success) {
      return {
        success: false,
        error: 'No public key available'
      };
    }
    
    const publicKey = await openpgp.readKey({ armoredKey: publicKeyData.data });
    
    const encrypted = await openpgp.encrypt({
      message: await openpgp.createMessage({ text: message }),
      encryptionKeys: publicKey,
      format: 'armored'
    });
    
    return {
      success: true,
      data: encrypted
    };
  } catch (error) {
    console.error('Error encrypting message:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

async function decryptMessage(encryptedMessage) {
  try {
    const privateKeyData = await getStoredPrivateKey();
    
    if (!privateKeyData.success) {
      return {
        success: false,
        error: 'No private key available'
      };
    }
    
    const privateKey = await openpgp.readPrivateKey({ armoredKey: privateKeyData.data });
    
    const message = await openpgp.readMessage({ armoredMessage: encryptedMessage });
    
    const { data: decrypted } = await openpgp.decrypt({
      message,
      decryptionKeys: privateKey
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

// Additional handler for feature-related messages
async function handleFeatureMessage(request, sender) {
  switch (request.action) {
    case 'loadFeature':
      return {
        success: await FeatureLoader.loadFeature(request.featureId)
      };
      
    case 'unloadFeature':
      return {
        success: await FeatureLoader.unloadFeature(request.featureId)
      };
      
    case 'getLoadedFeatures':
      return {
        success: true,
        features: FeatureLoader.getLoadedFeatures()
      };
      
    case 'getAvailableFeaturesForTier':
      return {
        success: true,
        features: FeatureLoader.getAvailableFeaturesForTier(request.tier)
      };
      
    default:
      return null; // Not a feature-related message
  }
}

// Message handling
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  handleMessage(request, sender)
    .then(sendResponse)
    .catch(error => {
      console.error('Error handling message:', error);
      sendResponse({ success: false, error: error.message });
    });
  
  return true; // Indicate async response
});

async function handleMessage(request, sender) {
  // First, check for feature-related messages
  const featureResponse = await handleFeatureMessage(request, sender);
  if (featureResponse) {
    return featureResponse;
  }

  // Then check for self-destruct messages
  const selfDestructResponse = await handleSelfDestructMessage(request, sender);
  if (selfDestructResponse) {
    return selfDestructResponse;
  }
  
  // Handle key recovery messages
  if (request.action === 'generateKeyShards') {
    const privateKeyData = await getStoredPrivateKey();
    if (!privateKeyData.success) {
      return {
        success: false,
        error: 'No private key available'
      };
    }
    
    try {
      const shards = await generateKeyShards(
        privateKeyData.data,
        request.numShards || 5,
        request.threshold || 3
      );
      
      return {
        success: true,
        shards
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  } else if (request.action === 'recoverPrivateKey') {
    return await recoverPrivateKey(request.shards);
  }

  // Handle WebAuthn messages
  if (request.action === 'checkWebAuthnAvailability') {
    // Check if WebAuthn is available in this browser and security tier
    try {
      if (securityTier !== 'maximum') {
        return {
          success: true,
          available: false,
          reason: 'Only available in Maximum security tier'
        };
      }
      
      const webAuthnAvailable = await FeatureLoader.isFeatureLoaded('webauthn-integration');
      
      if (!webAuthnAvailable) {
        return {
          success: true,
          available: false,
          reason: 'WebAuthn feature not loaded'
        };
      }
      
      const { isWebAuthnAvailable } = await loadModuleOnDemand('./js/webauthn-manager.js');
      const available = await isWebAuthnAvailable();
      
      return {
        success: true,
        available,
        reason: available ? null : 'No WebAuthn authenticators available'
      };
    } catch (error) {
      console.error('Error checking WebAuthn availability:', error);
      return {
        success: false,
        error: error.message
      };
    }
  } else if (request.action === 'protectKeyWithWebAuthn') {
    try {
      if (securityTier !== 'maximum') {
        return {
          success: false,
          error: 'Only available in Maximum security tier'
        };
      }
      
      const webAuthnAvailable = await FeatureLoader.isFeatureLoaded('webauthn-integration');
      
      if (!webAuthnAvailable) {
        return {
          success: false,
          error: 'WebAuthn feature not loaded'
        };
      }
      
      const { protectKey } = await loadModuleOnDemand('./js/webauthn-manager.js');
      
      // Get the private key
      const privateKeyData = await getStoredPrivateKey();
      
      if (!privateKeyData.success) {
        return {
          success: false,
          error: 'No private key available'
        };
      }
      
      // Protect the key with WebAuthn
      const result = await protectKey(privateKeyData.data, request.userId);
      
      return result;
    } catch (error) {
      console.error('Error protecting key with WebAuthn:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Handle other messages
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

    case 'setSecurityTier':
      return await setSecurityTier(request.tier);
      
    case 'getSecurityTier':
      const tier = await getSecurityTier();
      return { success: true, tier };

    default:
      // Try to route the message to the appropriate feature module
      try {
        // Get loaded features
        const loadedFeatures = FeatureLoader.getLoadedFeatures();
        
        // For enhanced tier features
        if (loadedFeatures.includes('metadata-protection')) {
          const { handleMetadataProtectionMessage } = await import('./js/metadata-protection.js');
          const result = await handleMetadataProtectionMessage(request, sender);
          if (result !== null) {
            return result;
          }
        }
        
        if (loadedFeatures.includes('time-variance')) {
          const { handleTimeVarianceMessage } = await import('./js/time-variance.js');
          const result = await handleTimeVarianceMessage(request, sender);
          if (result !== null) {
            return result;
          }
        }
        
        if (loadedFeatures.includes('dummy-traffic')) {
          const { handleDummyTrafficMessage } = await import('./js/dummy-traffic.js');
          const result = await handleDummyTrafficMessage(request, sender);
          if (result !== null) {
            return result;
          }
        }
        
        // For maximum tier features
        if (loadedFeatures.includes('tor-integration')) {
          const { handleTorMessage } = await import('./js/tor-service.js');
          const result = await handleTorMessage(request, sender);
          if (result !== null) {
            return result;
          }
        }
        
        if (loadedFeatures.includes('circuit-management')) {
          const { handleCircuitMessage } = await import('./js/circuit-management.js');
          const result = await handleCircuitMessage(request, sender);
          if (result !== null) {
            return result;
          }
        }
        
        // For TensorFlow analysis feature
        if (loadedFeatures.includes('tensorflow-analysis')) {
          const { handleTensorflowMessage } = await import('./js/tensorflow-analysis.js');
          const result = await handleTensorflowMessage(request, sender);
          if (result !== null) {
            return result;
          }
        }
        
      } catch (error) {
        console.error('Failed to route message to feature module:', error);
      }
      
      return {
        success: false,
        error: `Unknown action: ${request.action}`
      };
  }
}

// Initialize modules
(async function() {
  // Initialize the feature loader
  await FeatureLoader.initialize();
  
  // Register features
  await registerFeatures();
  
  // Load essential features by default
  await FeatureLoader.loadTierFeatures('essential');
  
  // Initialize security tier from storage and load appropriate features
  const tier = await getSecurityTier();
  await setSecurityTier(tier);
  
  console.log('Background core initialized with security tier:', tier);
})();

// Export modified functions
export {
  setSecurityTier,
  getSecurityTier,
  loadModuleOnDemand,
  initializeOpenPGP
}; 