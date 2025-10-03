/**
 * Background Core Script
 * 
 * This script handles the essential chat functionality.
 * It loads only the minimum required components for the extension to function,
 * with optimized loading of tier-specific features.
 */

// Import the chat encryption module
import { 
  generateKeyPair, 
  encryptMessage, 
  decryptMessage, 
  hashMessage,
  generateRandomId,
  deriveKey
} from './js/crypto/chat-crypto.js';

// Import the Double Ratchet implementation
import { RatchetSessionManager } from './js/crypto/ratchet-session-manager.js';
import { SecureStorage } from './js/crypto/secure-storage.js';

// Import the EssentialCrypto class and its components
import { EssentialCrypto, MetadataProtection, KeyRatcheting, SecureStorage as EssentialSecureStorage } from './js/crypto/tiers/essential/index';

// Import the feature loader module
import * as FeatureLoader from './js/feature-loader.js';

// Import the self-destruct module (part of essential tier)
import { initializeSelfDestruct, handleSelfDestructMessage } from './js/self-destruct.js';

// Import the Shamir's Secret Sharing library (part of essential tier)
import * as secrets from './js/secrets.js';

// Import the device manager
import { deviceManager } from './js/device-manager.js';

// Import the chat manager and P2P transport
import { ChatManager } from './js/chat-manager.js';
import { P2PTransport } from './js/transport/p2p-transport.js';

// Global state
let currentSecurityTier = 'essential'; // Single source of truth for security tier
let keyPair = null;
let secureStorage = null;
let ratchetManager = null;
let chatManager = null;
let p2pTransport = null;
let activeChats = new Map();
let messageQueue = new Map();
let essentialCrypto = null; // Add EssentialCrypto instance

// Module cache for dynamically loaded modules
const moduleCache = new Map();

// Security Tier Definitions
const SECURITY_TIERS = {
  essential: {
    name: 'Essential',
    description: 'Basic encryption with self-destructing messages',
    features: ['core-encryption', 'key-management', 'self-destruct', 'p2p-basic'],
    keySize: 2048,
    keyRotationInterval: 30 * 24 * 60 * 60 * 1000, // 30 days
    storageSize: '~50MB'
  },
  enhanced: {
    name: 'Enhanced',
    description: 'Perfect forward secrecy and enhanced security',
    features: ['core-encryption', 'key-management', 'self-destruct', 'perfect-forward-secrecy', 'p2p-enhanced'],
    keySize: 3072,
    keyRotationInterval: 15 * 24 * 60 * 60 * 1000, // 15 days
    storageSize: '~200MB'
  },
  maximum: {
    name: 'Maximum',
    description: 'Tor integration and advanced protections',
    features: ['core-encryption', 'key-management', 'self-destruct', 'perfect-forward-secrecy', 'tor-integration', 'circuit-management', 'p2p-maximum'],
    keySize: 4096,
    keyRotationInterval: 7 * 24 * 60 * 60 * 1000, // 7 days
    storageSize: '~500MB'
  }
};

// Error handling constants
const ERROR_CODES = {
  INVALID_PARAMETER: 'INVALID_PARAMETER',
  KEY_GENERATION_FAILED: 'KEY_GENERATION_FAILED',
  KEY_VERIFICATION_FAILED: 'KEY_VERIFICATION_FAILED',
  KEY_RECOVERY_FAILED: 'KEY_RECOVERY_FAILED',
  TIER_SWITCH_FAILED: 'TIER_SWITCH_FAILED',
  STORAGE_ERROR: 'STORAGE_ERROR',
  DEVICE_BINDING_ERROR: 'DEVICE_BINDING_ERROR',
  ONBOARDING_ERROR: 'ONBOARDING_ERROR',
  CHAT_ERROR: 'CHAT_ERROR',
  P2P_INITIALIZATION_ERROR: 'P2P_INITIALIZATION_ERROR',
  P2P_CONNECTION_ERROR: 'P2P_CONNECTION_ERROR',
  P2P_MESSAGE_ERROR: 'P2P_MESSAGE_ERROR',
  P2P_PEER_DISCOVERY_ERROR: 'P2P_PEER_DISCOVERY_ERROR'
};

const ERROR_MESSAGES = {
  [ERROR_CODES.INVALID_PARAMETER]: 'Invalid parameter format. Must be 8-32 characters, letters, numbers, underscores, or hyphens.',
  [ERROR_CODES.KEY_GENERATION_FAILED]: 'Failed to generate keys. Please try again.',
  [ERROR_CODES.KEY_VERIFICATION_FAILED]: 'Failed to verify keys. Please check your parameter.',
  [ERROR_CODES.KEY_RECOVERY_FAILED]: 'Failed to recover keys. Invalid recovery token.',
  [ERROR_CODES.TIER_SWITCH_FAILED]: 'Failed to switch security tier. Please try again.',
  [ERROR_CODES.STORAGE_ERROR]: 'Storage operation failed. Please try again.',
  [ERROR_CODES.DEVICE_BINDING_ERROR]: 'Device binding failed. Please try again.',
  [ERROR_CODES.ONBOARDING_ERROR]: 'Onboarding process failed. Please try again.',
  [ERROR_CODES.CHAT_ERROR]: 'Chat operation failed. Please try again.',
  [ERROR_CODES.P2P_INITIALIZATION_ERROR]: 'Failed to initialize P2P transport. Please check your network connection.',
  [ERROR_CODES.P2P_CONNECTION_ERROR]: 'Failed to establish P2P connection. Please try again.',
  [ERROR_CODES.P2P_MESSAGE_ERROR]: 'Failed to send/receive P2P message. Please check your connection.',
  [ERROR_CODES.P2P_PEER_DISCOVERY_ERROR]: 'Failed to discover peers. Please check your network connection.'
};

// Enhanced error handling function
function handleError(error, code) {
  console.error(`Error [${code}]:`, error);
  return {
    success: false,
    error: {
      code,
      message: ERROR_MESSAGES[code] || 'An unexpected error occurred.',
      details: error.message || 'No additional details available.'
    }
  };
}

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

// Initialize secure key storage with enhanced security
class SecureKeyStorage {
  constructor() {
    this.keys = new Map();
    this.keyMetadata = new Map();
    this.recoveryTokens = new Map();
  }

  async storeKey(id, key, options = {}) {
    try {
      // Validate key format
      if (!key || typeof key !== 'object') {
        throw new Error('Invalid key format');
      }

      // Generate recovery token if requested
      let recoveryToken = null;
      if (options.generateRecoveryToken) {
        recoveryToken = await this.generateRecoveryToken(id);
      }

      // Store key with metadata
      this.keys.set(id, key);
      this.keyMetadata.set(id, {
        createdAt: Date.now(),
        lastAccessed: Date.now(),
        recoveryToken,
        ...options
      });

      // Set up key rotation if requested
      if (options.rotationInterval) {
        this.scheduleKeyRotation(id, options.rotationInterval);
      }

      return { success: true, recoveryToken };
    } catch (error) {
      return handleError(error, ERROR_CODES.STORAGE_ERROR);
    }
  }

  async getKey(id) {
    try {
      const key = this.keys.get(id);
      if (!key) {
        return null;
      }

      // Update last accessed time
      const metadata = this.keyMetadata.get(id);
      if (metadata) {
        metadata.lastAccessed = Date.now();
        this.keyMetadata.set(id, metadata);
      }

      return key;
    } catch (error) {
      return handleError(error, ERROR_CODES.STORAGE_ERROR);
    }
  }

  async deleteKey(id) {
    try {
      // Zeroize key material
      const key = this.keys.get(id);
      if (key) {
        if (key.privateKey) {
          key.privateKey.fill(0);
        }
        if (key.publicKey) {
          key.publicKey.fill(0);
        }
      }

      // Remove from storage
      this.keys.delete(id);
      this.keyMetadata.delete(id);
      this.recoveryTokens.delete(id);

      return { success: true };
    } catch (error) {
      return handleError(error, ERROR_CODES.STORAGE_ERROR);
    }
  }

  async recoverKey(recoveryToken) {
    try {
      const keyId = this.recoveryTokens.get(recoveryToken);
      if (!keyId) {
        throw new Error('Invalid recovery token');
      }

      const key = this.keys.get(keyId);
      if (!key) {
        throw new Error('Key not found');
      }

      return { success: true, key };
    } catch (error) {
      return handleError(error, ERROR_CODES.KEY_RECOVERY_FAILED);
    }
  }

  async generateRecoveryToken(keyId) {
    const token = crypto.randomUUID();
    this.recoveryTokens.set(token, keyId);
    return token;
  }

  async scheduleKeyRotation(keyId, interval) {
    setTimeout(async () => {
      const key = this.keys.get(keyId);
      if (key) {
        // Generate new key pair
        const newKey = await generateKeyPair();
        
        // Store new key
        await this.storeKey(keyId, newKey, {
          rotationInterval: interval
        });

        // Delete old key
        await this.deleteKey(keyId);
      }
    }, interval);
  }

  getKeyMetadata(keyId) {
    return this.keyMetadata.get(keyId) || null;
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
    async () => true, // Already loaded as part of this script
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

  // Register P2P features
  FeatureLoader.registerFeature(
    'p2p-basic',
    async () => {
      await initializeP2PTransport();
      return true;
    },
    async () => {
      if (p2pTransport) {
        await p2pTransport.shutdown();
      }
      return true;
    },
    ['core-encryption'], // Depends on core encryption
    'essential'
  );

  FeatureLoader.registerFeature(
    'p2p-enhanced',
    async () => {
      // Enhanced P2P features like DHT and pubsub
      return true;
    },
    async () => true,
    ['p2p-basic'], // Depends on basic P2P
    'enhanced'
  );

  FeatureLoader.registerFeature(
    'p2p-maximum',
    async () => {
      // Maximum P2P features like Tor integration
      return true;
    },
    async () => true,
    ['p2p-enhanced', 'tor-integration'], // Depends on enhanced P2P and Tor
    'maximum'
  );
  
  // Register enhanced features
  await FeatureLoader.registerSecurityFeatures();
}

// Add this debug helper
function debugLog(message, data = null) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${message}`, data || '');
}

/**
 * Generates keys using a user parameter
 * @param {string} userParameter - The user's parameter
 * @returns {Promise<Object>} The generated keys
 */
async function generateKeysWithParameter(userParameter) {
  try {
    // Initialize device manager if not already done
    if (!deviceManager.deviceSecret) {
      await deviceManager.initialize();
    }

    // Create device binding
    const bindingHash = await deviceManager.createBinding(userParameter);

    // Generate keys using the binding hash as part of the key derivation
    const keys = await generateKeyPair(bindingHash);

    // Store the keys with the device ID and recovery options
    const deviceId = deviceManager.getDeviceId();
    const result = await secureKeyStorage.storeKey(deviceId, keys, {
      generateRecoveryToken: true,
      rotationInterval: 30 * 24 * 60 * 60 * 1000, // 30 days
      securityTier: currentSecurityTier
    });

    if (!result.success) {
      throw new Error('Failed to store keys');
    }

    return {
      success: true,
      publicKey: keys.publicKey,
      privateKey: keys.privateKey,
      deviceId: deviceId,
      recoveryToken: result.recoveryToken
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
 * Verifies a user parameter and retrieves stored keys
 * @param {string} userParameter - The user's parameter
 * @returns {Promise<Object|null>} The stored keys or null if verification fails
 */
async function verifyAndGetKeys(userParameter) {
  try {
    // Initialize device manager if not already done
    if (!deviceManager.deviceSecret) {
      await deviceManager.initialize();
    }

    // Verify the binding
    const isValid = await deviceManager.verifyBinding(userParameter);
    if (!isValid) {
      return {
        success: false,
        error: 'Invalid parameter'
      };
    }

    // Get the device ID
    const deviceId = deviceManager.getDeviceId();

    // Retrieve the keys
    const keyPair = await secureKeyStorage.getKey(deviceId);
    if (!keyPair) {
      return {
        success: false,
        error: 'No keys found'
      };
    }

    // Get key metadata
    const metadata = secureKeyStorage.getKeyMetadata(deviceId);
    
    return {
      success: true,
      publicKey: keyPair.publicKey,
      privateKey: keyPair.privateKey,
      deviceId: deviceId,
      metadata: metadata
    };
  } catch (error) {
    console.error('Error verifying keys:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Encrypt a message using the appropriate crypto implementation based on the current security tier
 * @param {Object} options - Encryption options
 * @returns {Promise<Object>} - The encrypted message result
 */
async function encryptMessageWithTier(options) {
  try {
    // Use EssentialCrypto implementation for essential tier
    if (currentSecurityTier === 'essential' && essentialCrypto) {
      if (options.useMetadataProtection) {
        return await essentialCrypto.encryptMessageSecure({
          message: options.message,
          recipientId: options.recipientId,
          metadata: options.metadata || {}
        });
      } else {
        return {
          ciphertext: await essentialCrypto.encryptMessage({
            message: options.message,
            publicKey: options.publicKey,
            armor: options.armor
          }),
          success: true
        };
      }
    } else {
      // Use the legacy implementation for other tiers
      const encrypted = await encryptMessage({
        message: options.message,
        publicKey: options.publicKey
      });
      
      return {
        ciphertext: options.armor ? armor(encrypted) : encrypted,
        success: true
      };
    }
  } catch (error) {
    return handleError(error, ERROR_CODES.CHAT_ERROR);
  }
}

/**
 * Decrypt a message using the appropriate crypto implementation based on the current security tier
 * @param {Object} options - Decryption options
 * @returns {Promise<Object>} - The decrypted message result
 */
async function decryptMessageWithTier(options) {
  try {
    // Use EssentialCrypto implementation for essential tier
    if (currentSecurityTier === 'essential' && essentialCrypto) {
      if (options.isSecureMessage) {
        const result = await essentialCrypto.decryptMessageSecure({
          ciphertext: options.message,
          senderId: options.senderId,
          messageId: options.messageId
        });
        
        return {
          plaintext: result.plaintext,
          metadata: result.metadata,
          success: true
        };
      } else {
        return {
          plaintext: await essentialCrypto.decryptMessage({
            message: options.message,
            privateKey: options.privateKey,
            passphrase: options.passphrase
          }),
          success: true
        };
      }
    } else {
      // Use the legacy implementation for other tiers
      const message = isArmored(options.message) ? dearmor(options.message) : options.message;
      
      const decrypted = await decryptMessage({
        encryptedMessage: message,
        privateKey: options.privateKey,
        passphrase: options.passphrase
      });
      
      return {
        plaintext: decrypted,
        success: true
      };
    }
  } catch (error) {
    return handleError(error, ERROR_CODES.CHAT_ERROR);
  }
}

/**
 * Store data securely using the appropriate storage implementation
 * @param {Object} options - Storage options
 * @returns {Promise<Object>} - Result of the storage operation
 */
async function storeDataSecurely(options) {
  try {
    // Use EssentialCrypto secure storage for essential tier
    if (currentSecurityTier === 'essential' && essentialCrypto) {
      await essentialCrypto.storeSecurely({
        key: options.key,
        data: options.data,
        keySensitivity: options.sensitivity || 'normal',
        expirationTime: options.expirationTime
      });
      
      return { success: true };
    } else {
      // Use the legacy secure storage for other tiers
      await secureStorage.set(options.key, options.data, options);
      return { success: true };
    }
  } catch (error) {
    return handleError(error, ERROR_CODES.STORAGE_ERROR);
  }
}

/**
 * Retrieve data securely using the appropriate storage implementation
 * @param {Object} options - Retrieval options
 * @returns {Promise<Object>} - Result of the retrieval operation with the data
 */
async function retrieveDataSecurely(options) {
  try {
    // Use EssentialCrypto secure storage for essential tier
    if (currentSecurityTier === 'essential' && essentialCrypto) {
      const data = await essentialCrypto.retrieveSecurely({
        key: options.key
      });
      
      return { 
        success: true,
        data
      };
    } else {
      // Use the legacy secure storage for other tiers
      const data = await secureStorage.get(options.key);
      return { 
        success: true,
        data
      };
    }
  } catch (error) {
    return handleError(error, ERROR_CODES.STORAGE_ERROR);
  }
}

// Helper functions for armored messages
function armor(data) {
  return `-----BEGIN ENCRYPTED MESSAGE-----\n${btoa(data)}\n-----END ENCRYPTED MESSAGE-----`;
}

function dearmor(armored) {
  const match = armored.match(/-----BEGIN ENCRYPTED MESSAGE-----\n([\s\S]*?)\n-----END ENCRYPTED MESSAGE-----/);
  return match ? atob(match[1]) : armored;
}

function isArmored(message) {
  return message.startsWith('-----BEGIN ENCRYPTED MESSAGE-----');
}

/**
 * Handle feature-specific messages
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
 * Module Manager for handling dynamic module loading and caching
 */
class ModuleManager {
  constructor() {
    this.cache = new Map();
  }

  async load(modulePath) {
    if (!this.cache.has(modulePath)) {
      try {
        const module = await import(/* webpackChunkName: "[request]" */ modulePath);
        this.cache.set(modulePath, module);
        console.log(`Module loaded: ${modulePath}`);
        return module;
      } catch (error) {
        console.error(`Failed to load module: ${modulePath}`, error);
        throw error;
      }
    }
    return this.cache.get(modulePath);
  }

  clear(keepModules = []) {
    const modulesToRemove = [];
    this.cache.forEach((value, key) => {
      if (!keepModules.includes(key)) {
        modulesToRemove.push(key);
      }
    });
    
    modulesToRemove.forEach(modulePath => {
      this.cache.delete(modulePath);
      console.log(`Module unloaded: ${modulePath}`);
    });
  }
}

const moduleManager = new ModuleManager();

// Consolidated key management functions
async function getStoredKeys(type = 'both') {
  const keyPair = await secureKeyStorage.getKey('chatKeyPair');
  if (!keyPair) return null;
  
  return {
    publicKey: type === 'both' || type === 'public' ? keyPair.publicKey : null,
    privateKey: type === 'both' || type === 'private' ? keyPair.privateKey : null
  };
}

/**
 * Initialize P2P transport
 */
async function initializeP2PTransport() {
  try {
    p2pTransport = new P2PTransport({
      bootstrapNodes: [
        '/dnsaddr/bootstrap.libp2p.io/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN',
        '/dnsaddr/bootstrap.libp2p.io/p2p/QmQCU2EcMqAqQPR2i9bChDtGNJchTbq5TbXJJ16u19uLTa'
      ],
      listenAddresses: [
        '/ip4/0.0.0.0/tcp/0',
        '/ip4/0.0.0.0/tcp/0/ws'
      ],
      enableWebRTC: true,
      enableWebSockets: true,
      enableTCP: true
    });

    await p2pTransport.initialize();
    console.log('P2P transport initialized successfully');
    return true;
  } catch (error) {
    console.error('Failed to initialize P2P transport:', error);
    return false;
  }
}

/**
 * Handle P2P-related messages
 */
async function handleP2PMessage(request, sender) {
  try {
    if (request.action === 'getPeerId') {
      if (!p2pTransport) {
        const initialized = await initializeP2PTransport();
        if (!initialized) {
          throw new Error('Failed to initialize P2P transport');
        }
      }
      return { 
        success: true, 
        peerId: await p2pTransport.getPeerId() 
      };
    }

    if (request.action === 'connectToPeer') {
      if (!p2pTransport) {
        const initialized = await initializeP2PTransport();
        if (!initialized) {
          throw new Error('Failed to initialize P2P transport');
        }
      }
      await p2pTransport.connect(request.peerId);
      return { success: true };
    }

    if (request.action === 'getConnectedPeers') {
      if (!p2pTransport) {
        const initialized = await initializeP2PTransport();
        if (!initialized) {
          throw new Error('Failed to initialize P2P transport');
        }
      }
      return { 
        success: true, 
        peers: await p2pTransport.getConnectedPeers() 
      };
    }

    return null;
  } catch (error) {
    console.error('P2P operation failed:', error);
    return handleError(error, ERROR_CODES.P2P_CONNECTION_ERROR);
  }
}

// Update the main message handler to include P2P messages
async function handleMessage(request, sender) {
  // Handle P2P messages
  const p2pResponse = await handleP2PMessage(request, sender);
  if (p2pResponse) {
    return p2pResponse;
  }

  try {
    if (request.type === 'feature') {
      return await handleFeatureMessage(request, sender);
    }

    switch (request.type) {
      case 'initialize_chat':
        return await initializeChat();
      case 'send_chat_message':
        return await sendChatMessage(request.chatId, request.message);
      case 'create_chat':
        return await createChat(request.participants);
      case 'get_chat_status':
        return await getChatStatus(request.chatId);
      default:
        throw new Error('Unknown message type');
    }
  } catch (error) {
    return handleError(error, ERROR_CODES.CHAT_ERROR);
  }
}

// Register message listener
chrome.runtime.onMessage.addListener(handleMessage);

// Initialize on extension load
chrome.runtime.onInstalled.addListener(async () => {
  try {
    // Initialize P2P transport
    await initializeP2PTransport();

    // Load saved keys if they exist
    const savedKeys = await getStoredKeys();
    if (savedKeys) {
      keyPair = savedKeys;
      await initializeChat();
    }
  } catch (error) {
    console.error('Failed to initialize extension:', error);
  }
});

/**
 * Set the security tier
 * @param {string} tier - The security tier to set
 * @returns {Promise<Object>} The result of the operation
 */
async function setSecurityTier(tier) {
  try {
    if (!SECURITY_TIERS[tier]) {
      throw new Error('Invalid security tier');
    }

    // Store previous tier for cleanup
    const previousTier = currentSecurityTier;
    
    // Store the new tier
    currentSecurityTier = tier;
    await chrome.storage.local.set({ securityTier: tier });

    // If keys exist, rotate them with new parameters
    const deviceId = deviceManager.getDeviceId();
    const existingKeys = await secureKeyStorage.getKey(deviceId);
    
    if (existingKeys) {
      // Generate new keys with updated parameters
      const newKeys = await generateKeyPair(SECURITY_TIERS[tier].keySize);
      
      // Store with new rotation interval
      await secureKeyStorage.storeKey(deviceId, newKeys, {
        generateRecoveryToken: true,
        rotationInterval: SECURITY_TIERS[tier].keyRotationInterval,
        securityTier: tier
      });
    }

    // Load crypto modules for the new tier
    await FeatureLoader.loadTierCryptoModules(tier);
    
    // Re-initialize secure components for the current tier
    await initializeSecureComponents();

    // If we're no longer in the enhanced tier, unload heavy features
    if (previousTier && isBetterTier(previousTier, tier)) {
      // Unload enhanced or maximum features
      await FeatureLoader.unloadSecurityFeaturesAbove(tier);
    }

    return {
      success: true,
      tier: SECURITY_TIERS[tier]
    };
  } catch (error) {
    console.error('Error setting security tier:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get the current security tier
 * @returns {Promise<Object>} The current security tier
 */
async function getSecurityTier() {
  try {
    const stored = await chrome.storage.local.get('securityTier');
    currentSecurityTier = stored.securityTier || 'essential';
    
    return {
      success: true,
      tier: SECURITY_TIERS[currentSecurityTier]
    };
  } catch (error) {
    console.error('Error getting security tier:', error);
    return {
        success: false,
        error: error.message
    };
  }
}

/**
 * Initialize chat functionality
 */
async function initializeChat() {
  try {
    chatManager = new ChatManager({
      securityTier: currentSecurityTier,
      keyPair: keyPair,
      onMessage: handleIncomingMessage,
      onStatusChange: handleChatStatusChange,
      onError: handleChatError
    });

    await chatManager.initialize();
    return { success: true };
  } catch (error) {
    return handleError(error, ERROR_CODES.CHAT_ERROR);
  }
}

// Initialize secure storage and ratchet manager
async function initializeSecureComponents() {
  try {
    // Initialize based on security tier
    if (currentSecurityTier === 'essential') {
      // Use new EssentialCrypto components
      essentialCrypto = new EssentialCrypto();
      await essentialCrypto.initialize();
      
      // Create and initialize secure storage using the essential tier implementation
      secureStorage = new SecureStorage();
      await secureStorage.initialize();
      
      // Initialize ratchet manager with existing secure storage for backward compatibility
      ratchetManager = new RatchetSessionManager(secureStorage);
      
      // Ensure crypto module loading for essential tier
      await FeatureLoader.loadTierCryptoModules('essential');
    } else {
      // Fall back to original implementation for other tiers
      secureStorage = new SecureStorage();
      await secureStorage.initialize();
      
      ratchetManager = new RatchetSessionManager(secureStorage);
    }
    
    return { success: true };
  } catch (error) {
    return handleError(error, ERROR_CODES.STORAGE_ERROR);
  }
}

// Update message handling to use Double Ratchet
async function handleIncomingMessage(message) {
  try {
    if (!ratchetManager) {
      throw new Error('Ratchet manager not initialized');
    }

    const chat = activeChats.get(message.chatId);
    if (!chat) {
      throw new Error(`Chat ${message.chatId} not found`);
    }

    // Decrypt message using Double Ratchet
    const decryptedContent = await ratchetManager.decryptMessage(
      message.chatId,
      message.sender,
      message.content
    );

    // Process the decrypted message
    const processedMessage = {
      ...message,
      content: decryptedContent
    };

    // Handle self-destruct if enabled
    if (chat.options.selfDestruct) {
      await handleSelfDestructMessage(processedMessage, chat.options.selfDestructTime);
    }

    // Update chat activity
    chat.lastActivity = Date.now();
    activeChats.set(message.chatId, chat);

    return { success: true, message: processedMessage };
  } catch (error) {
    return handleError(error, ERROR_CODES.CHAT_ERROR);
  }
}

/**
 * Handle chat status changes
 */
function handleChatStatusChange(chatId, status) {
  chrome.runtime.sendMessage({
    type: 'CHAT_STATUS_CHANGE',
    chatId: chatId,
    status: status
  });
}

/**
 * Handle chat errors
 */
function handleChatError(error) {
  console.error('Chat error:', error);
  chrome.runtime.sendMessage({
    type: 'CHAT_ERROR',
    error: error
  });
}

// Update message sending to use Double Ratchet
async function sendChatMessage(chatId, message, options = {}) {
  try {
    if (!ratchetManager) {
      throw new Error('Ratchet manager not initialized');
    }

    const chat = activeChats.get(chatId);
    if (!chat) {
      throw new Error(`Chat ${chatId} not found`);
    }

    // Convert message to Uint8Array if it's a string
    const messageContent = typeof message === 'string' 
      ? new TextEncoder().encode(message)
      : message;

    // Encrypt message using Double Ratchet
    const encryptedContent = await ratchetManager.encryptMessage(
      chatId,
      chat.participantId,
      messageContent
    );

    // Prepare message for sending
    const messageToSend = {
      chatId,
      sender: await getCurrentUserId(),
      content: encryptedContent,
      timestamp: Date.now(),
      metadata: options.metadata || {}
    };

    // Send message through transport layer
    // This would be implemented based on your transport mechanism
    // await transport.send(messageToSend);

    // Update chat activity
    chat.lastActivity = Date.now();
    activeChats.set(chatId, chat);

    return { success: true, messageId: messageToSend.id };
  } catch (error) {
    return handleError(error, ERROR_CODES.CHAT_ERROR);
  }
}

// Update chat creation to initialize Double Ratchet session
async function createChat(participantId, options = {}) {
  try {
    if (!ratchetManager) {
      throw new Error('Ratchet manager not initialized');
    }

    const chatId = `chat_${Date.now()}_${participantId}`;
    
    // Initialize Double Ratchet session
    await ratchetManager.initializeSession(chatId, participantId, true);

    const chat = {
      id: chatId,
      participantId,
      active: true,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      options
    };

    activeChats.set(chatId, chat);
    return { success: true, chat };
  } catch (error) {
    return handleError(error, ERROR_CODES.CHAT_ERROR);
  }
}

/**
 * Key Recovery System for handling key recovery operations
 */
class KeyRecoverySystem {
  constructor(secureStorage) {
    this.secureStorage = secureStorage;
  }

  async recover(recoveryToken) {
    try {
      const result = await this.secureStorage.recoverKey(recoveryToken);
      if (!result.success) {
        throw new Error('Failed to recover key');
      }

      // Generate new recovery token
      const newRecoveryToken = await this.secureStorage.generateRecoveryToken(result.key.id);

      return {
        success: true,
        key: result.key,
        newRecoveryToken
      };
    } catch (error) {
      return handleError(error, ERROR_CODES.KEY_RECOVERY_FAILED);
    }
  }

  async generateShards(privateKey, numShards = 5, threshold = 3) {
    try {
      const privateKeyHex = stringToHex(privateKey);
      const shares = secrets.share(privateKeyHex, numShards, threshold);
      
      return {
        success: true,
        shares,
        threshold
      };
    } catch (error) {
      return handleError(error, ERROR_CODES.KEY_RECOVERY_FAILED);
    }
  }

  async recoverFromShards(shards) {
    try {
      const privateKeyHex = secrets.combine(shards);
      const privateKey = hexToString(privateKeyHex);
      
      return {
        success: true,
        privateKey
      };
    } catch (error) {
      return handleError(error, ERROR_CODES.KEY_RECOVERY_FAILED);
    }
  }
}

const keyRecoverySystem = new KeyRecoverySystem(secureKeyStorage);

// Utility functions
function stringToHex(str) {
  let hex = '';
  for (let i = 0; i < str.length; i++) {
    const charCode = str.charCodeAt(i);
    hex += charCode.toString(16).padStart(4, '0');
  }
  return hex;
}

function hexToString(hex) {
  let str = '';
  for (let i = 0; i < hex.length; i += 4) {
    const charCode = parseInt(hex.substr(i, 4), 16);
    str += String.fromCharCode(charCode);
  }
  return str;
}

/**
 * Public Key Exchange System
 * Handles secure distribution and verification of public keys
 */
class PublicKeyExchange {
  constructor(secureStorage) {
    this.secureStorage = secureStorage;
    this.publicKeyCache = new Map();
    this.keyVerificationCache = new Map();
  }

  async requestPublicKey(participantId) {
    try {
      // Check cache first
      if (this.publicKeyCache.has(participantId)) {
        const cachedKey = this.publicKeyCache.get(participantId);
        if (this.isKeyValid(cachedKey)) {
          return { success: true, publicKey: cachedKey };
        }
      }

      // Request key from participant
      const response = await chrome.runtime.sendMessage({
        type: 'REQUEST_PUBLIC_KEY',
        participantId: participantId
      });

      if (!response || !response.success) {
        throw new Error('Failed to get public key');
      }

      // Verify the key
      const isValid = await this.verifyPublicKey(response.publicKey, participantId);
      if (!isValid) {
        throw new Error('Invalid public key received');
      }

      // Cache the verified key
      this.publicKeyCache.set(participantId, response.publicKey);
      this.keyVerificationCache.set(participantId, Date.now());

      return { success: true, publicKey: response.publicKey };
    } catch (error) {
      return handleError(error, ERROR_CODES.KEY_VERIFICATION_FAILED);
    }
  }

  async verifyPublicKey(publicKey, participantId) {
    try {
      // Check verification cache
      const lastVerified = this.keyVerificationCache.get(participantId);
      if (lastVerified && (Date.now() - lastVerified) < 24 * 60 * 60 * 1000) { // 24 hours
        return true;
      }

      // Perform key verification
      const verificationResult = await chrome.runtime.sendMessage({
        type: 'VERIFY_PUBLIC_KEY',
        publicKey: publicKey,
        participantId: participantId
      });

      if (!verificationResult || !verificationResult.success) {
        return false;
      }

      // Update verification cache
      this.keyVerificationCache.set(participantId, Date.now());
      return true;
    } catch (error) {
      console.error('Error verifying public key:', error);
      return false;
    }
  }

  isKeyValid(key) {
    if (!key || typeof key !== 'object') return false;
    if (!key.publicKey || !key.fingerprint) return false;
    return true;
  }

  async clearCache(participantId = null) {
    if (participantId) {
      this.publicKeyCache.delete(participantId);
      this.keyVerificationCache.delete(participantId);
    } else {
      this.publicKeyCache.clear();
      this.keyVerificationCache.clear();
    }
  }
}

const publicKeyExchange = new PublicKeyExchange(secureKeyStorage);

/**
 * Message Signing System
 * Handles message signing and verification
 */
class MessageSigning {
  constructor(secureStorage) {
    this.secureStorage = secureStorage;
  }

  async signMessage(message, senderId) {
    try {
      // Get sender's private key
      const keys = await getStoredKeys('private');
      if (!keys || !keys.privateKey) {
        throw new Error('Private key not found');
      }

      // Create message signature
      const messageHash = await hashMessage(JSON.stringify(message));
      const signature = await signMessage(messageHash, keys.privateKey);

      return {
        success: true,
        signature,
        messageHash
      };
    } catch (error) {
      return handleError(error, ERROR_CODES.CHAT_ERROR);
    }
  }

  async verifyMessage(message, signature, senderId) {
    try {
      // Get sender's public key
      const publicKeyResult = await publicKeyExchange.requestPublicKey(senderId);
      if (!publicKeyResult.success) {
        throw new Error('Failed to get sender public key');
      }

      // Verify message signature
      const messageHash = await hashMessage(JSON.stringify(message));
      const isValid = await verifyMessage(messageHash, signature, publicKeyResult.publicKey);

      return {
        success: true,
        isValid
      };
    } catch (error) {
      return handleError(error, ERROR_CODES.CHAT_ERROR);
    }
  }
}

const messageSigning = new MessageSigning(secureKeyStorage); 