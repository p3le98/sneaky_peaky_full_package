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

// Import the feature loader module
import * as FeatureLoader from './js/feature-loader.js';

// Import the self-destruct module (part of essential tier)
import { initializeSelfDestruct, handleSelfDestructMessage } from './js/self-destruct.js';

// Import the Shamir's Secret Sharing library (part of essential tier)
import * as secrets from './js/secrets.js';

// Import the device manager
import { deviceManager } from './js/device-manager.js';

// Import the chat manager
import { ChatManager } from './js/chat-manager.js';

// Global state
let currentSecurityTier = 'essential'; // Single source of truth for security tier
let keyPair = null;
let chatManager = null;
let activeChats = new Map();
let messageQueue = new Map();

// Module cache for dynamically loaded modules
const moduleCache = new Map();

// Security Tier Definitions
const SECURITY_TIERS = {
  essential: {
    name: 'Essential',
    description: 'Basic encryption with self-destructing messages',
    features: ['core-encryption', 'key-management', 'self-destruct'],
    keySize: 2048,
    keyRotationInterval: 30 * 24 * 60 * 60 * 1000, // 30 days
    storageSize: '~50MB'
  },
  enhanced: {
    name: 'Enhanced',
    description: 'Perfect forward secrecy and enhanced security',
    features: ['core-encryption', 'key-management', 'self-destruct', 'perfect-forward-secrecy'],
    keySize: 3072,
    keyRotationInterval: 15 * 24 * 60 * 60 * 1000, // 15 days
    storageSize: '~200MB'
  },
  maximum: {
    name: 'Maximum',
    description: 'Tor integration and advanced protections',
    features: ['core-encryption', 'key-management', 'self-destruct', 'perfect-forward-secrecy', 'tor-integration', 'circuit-management'],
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
  CHAT_ERROR: 'CHAT_ERROR'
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
  [ERROR_CODES.CHAT_ERROR]: 'Chat operation failed. Please try again.'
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
    const keys = await secureKeyStorage.getKey(deviceId);
    if (!keys) {
      return {
        success: false,
        error: 'No keys found'
      };
    }

    // Get key metadata
    const metadata = secureKeyStorage.getKeyMetadata(deviceId);
    
    return {
      success: true,
      publicKey: keys.publicKey,
      privateKey: keys.privateKey,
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
 * Encrypt a message for a participant
 * @param {string} participantId - The participant's ID
 * @param {string} message - Message to encrypt
 * @returns {Promise<Object>} - Encrypted message
 */
async function encryptMessageForParticipant(participantId, message) {
  try {
    const publicKeyData = await getStoredPublicKey();
    if (!publicKeyData) {
      throw new Error('Public key not found');
    }
    
    const encryptedData = await encryptMessage(message, publicKeyData);
    return encryptedData;
  } catch (error) {
    console.error('Error encrypting message:', error);
    throw error;
  }
}

/**
 * Get the stored public key
 */
async function getStoredPublicKey() {
  const keyPair = await secureKeyStorage.getKey('chatKeyPair');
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
  const keyPair = await secureKeyStorage.getKey('chatKeyPair');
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
  try {
    keyPair = null;
    await secureKeyStorage.deleteKey('chatKeyPair');
    return { success: true };
  } catch (error) {
    return handleError(error, ERROR_CODES.STORAGE_ERROR);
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

// Unified message handling
async function handleMessage(request, sender) {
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

/**
 * Handle incoming chat messages
 */
async function handleIncomingMessage(message) {
  try {
    // Verify message signature
    const verificationResult = await messageSigning.verifyMessage(
      message,
      message.signature,
      message.senderId
    );

    if (!verificationResult.success || !verificationResult.isValid) {
      throw new Error('Message signature verification failed');
    }

    // Decrypt message if needed
    if (message.encrypted) {
      message = await decryptMessageWithPrivateKey(message);
    }

    // Handle self-destructing messages
    if (message.selfDestruct) {
      message = await handleSelfDestructMessage(message);
    }

    // Update chat UI
    chrome.runtime.sendMessage({
      type: 'NEW_MESSAGE',
      chatId: message.chatId,
      message: message
    });

    return { success: true };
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

/**
 * Send a chat message
 */
async function sendChatMessage(chatId, message, options = {}) {
  try {
    if (!chatManager) {
      throw new Error('Chat not initialized');
    }

    // Get recipient's public key
    const recipientId = options.recipientId;
    if (!recipientId) {
      throw new Error('Recipient ID is required');
    }

    const publicKeyResult = await publicKeyExchange.requestPublicKey(recipientId);
    if (!publicKeyResult.success) {
      throw new Error('Failed to get recipient public key');
    }

    // Prepare message
    const chatMessage = {
      chatId,
      content: message,
      timestamp: Date.now(),
      selfDestruct: options.selfDestruct || false,
      encrypted: true,
      senderId: deviceManager.getDeviceId()
    };

    // Sign the message
    const signatureResult = await messageSigning.signMessage(chatMessage, deviceManager.getDeviceId());
    if (!signatureResult.success) {
      throw new Error('Failed to sign message');
    }

    // Encrypt message with recipient's public key
    const encryptedMessage = await encryptMessage(chatMessage, publicKeyResult.publicKey);

    // Add signature to encrypted message
    const finalMessage = {
      ...encryptedMessage,
      signature: signatureResult.signature,
      messageHash: signatureResult.messageHash
    };

    // Send message
    await chatManager.sendMessage(finalMessage);

    return { success: true };
  } catch (error) {
    return handleError(error, ERROR_CODES.CHAT_ERROR);
  }
}

/**
 * Create a new chat
 */
async function createChat(participantId, options = {}) {
  try {
    if (!chatManager) {
      throw new Error('Chat not initialized');
    }

    const chat = await chatManager.createChat(participantId, options);
    activeChats.set(chat.id, chat);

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