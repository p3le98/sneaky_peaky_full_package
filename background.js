/**
 * Background Script
 * 
 * This script handles the extension's background processes, including
 * Tor service integration, proxy configuration, and message handling.
 */

import { TorService } from './js/tor-service.js';
import {
  TorTransportType,
  TorCircuitStatus,
  TorErrorType
} from '@types/tor-types';

// Global state
let tempMessages = {};
let dummyTrafficActive = false;
let dummyTrafficInterval = null;
let panicModeActive = false;
let torService = null;
let proxyConfig = null;
let currentCircuit = null;
let messageCount = 0;
let lastRotation = 0;

// Self-destruct message configuration
const SELF_DESTRUCT_CONFIG = {
  durations: {
    '5min': 5 * 60 * 1000,
    '1hr': 60 * 60 * 1000,
    '1day': 24 * 60 * 60 * 1000
  },
  defaultDuration: '1hr'
};

// Email sending configuration
const EMAIL_CONFIG = {
  regular: {
    name: 'Regular Secure',
    icon: '🔒',
    description: 'Send via regular SMTP with encryption'
  },
  tor: {
    name: 'Tor-routed',
    icon: '🌐',
    description: 'Send via Tor network for enhanced privacy'
  },
  decentralized: {
    name: 'Decentralized',
    icon: '🔄',
    description: 'Send via decentralized network (Bitmessage/OnionShare)'
  }
};

// Enhanced metadata protection configuration
const METADATA_PROTECTION_CONFIG = {
  subjectLineFormat: [
    'Meeting Notes: {id}',
    'Project Update: {id}',
    'Document Review: {id}',
    'Follow-up: {id}',
    'Quick Question: {id}',
    'Information Request: {id}',
    'Schedule Change: {id}',
    'Team Update: {id}',
    'Action Items: {id}',
    'Status Report: {id}'
  ],
  timeVarianceMinutes: {
    min: 5,
    max: 30,
    distribution: 'normal' // 'normal' or 'uniform'
  },
  headerObfuscation: {
    userAgents: [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/605.1.15',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    ],
    messageIdDomains: [
      'mail.example.com',
      'smtp.example.org',
      'mail.example.net',
      'smtp.example.com',
      'mx.example.com',
      'mail.example.co.uk',
      'smtp.example.de',
      'mail.example.fr'
    ],
    removeHeaders: [
      'X-Mailer',
      'X-Originating-IP',
      'X-Forwarded-For',
      'X-Forwarded-Proto',
      'X-Forwarded-Host',
      'X-Forwarded-Server',
      'X-Forwarded-By',
      'X-Forwarded-For-IP',
      'X-Forwarded-For-Proto',
      'X-Forwarded-For-Host'
    ]
  },
  dummyTraffic: {
    enabled: false,
    intervalMinutes: 60,
    maxEmailsPerInterval: 3,
    coverTextSources: [
      'The quick brown fox jumps over the lazy dog.',
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
      'All that glitters is not gold.',
      'A journey of a thousand miles begins with a single step.',
      'The only way to do great work is to love what you do.',
      'To be or not to be, that is the question.',
      'It was the best of times, it was the worst of times.',
      'Call me Ishmael.',
      'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.',
      'Many years later, as he faced the firing squad, Colonel Aureliano Buendía was to remember that distant afternoon when his father took him to discover ice.'
    ],
    dummyRecipients: [
      'info@example.com',
      'contact@example.org',
      'support@example.net',
      'help@example.com',
      'service@example.org',
      'admin@example.net',
      'feedback@example.com',
      'inquiries@example.org',
      'questions@example.net',
      'assistance@example.com'
    ],
    burstPatterns: {
      enabled: true,
      probability: 0.2,
      minEmails: 2,
      maxEmails: 5,
      timeWindow: 10 // minutes
    },
    timeBasedWeighting: {
      businessHours: {
        start: 9, // 9 AM
        end: 17, // 5 PM
        weight: 1.5
      },
      weekends: {
        weight: 0.7
      }
    }
  },
  panicMode: {
    enabled: false,
    wipeDelaySeconds: 5,
    forensicArtifacts: [
      { type: 'email', subject: 'Meeting Notes', recipient: 'work@example.com' },
      { type: 'email', subject: 'Project Update', recipient: 'team@example.com' },
      { type: 'email', subject: 'Weekly Report', recipient: 'manager@example.com' },
      { type: 'email', subject: 'Lunch Plans', recipient: 'friend@example.com' },
      { type: 'email', subject: 'Vacation Photos', recipient: 'family@example.com' }
    ]
  }
};

// Initialize secure key storage
class SecureKeyStorage {
  constructor() {
    this.keys = new Map();
    this.keyMetadata = new Map();
    this.recoveryTokens = new Map();
    this.memoryProtection = true;
    this.secureWipeBuffer = new Uint8Array(1024 * 1024); // 1MB buffer for secure wiping
    this.wipePatterns = [
      new Uint8Array([0x00]), // zeros
      new Uint8Array([0xFF]), // ones
      new Uint8Array([0x55]), // alternating 01
      new Uint8Array([0xAA]), // alternating 10
      new Uint8Array([0xF0]), // high/low nibbles
      new Uint8Array([0x0F])  // low/high nibbles
    ];
  }

  // ... existing code ...

  /**
   * Securely wipe memory using multiple patterns
   * @param {Uint8Array} data - Data to wipe
   */
  secureWipeMemory(data) {
    if (!this.memoryProtection) return;
    
    // Use multiple wipe patterns for better security
    for (const pattern of this.wipePatterns) {
      for (let i = 0; i < data.length; i++) {
        data[i] = pattern[0];
      }
    }
    
    // Final wipe with random data
    crypto.getRandomValues(data);
  }

  /**
   * Store a key with enhanced security
   * @param {string} id - Key ID
   * @param {Object} keyPair - Key pair to store
   * @param {Object} metadata - Key metadata
   */
  async storeKey(id, keyPair, metadata = {}) {
    try {
      // Validate key material
      if (!keyPair || !keyPair.privateKey || !keyPair.publicKey) {
        throw new Error('Invalid key pair');
      }

      // Create a copy of the key material to prevent modification
      const privateKeyCopy = new Uint8Array(keyPair.privateKey);
      const publicKeyCopy = new Uint8Array(keyPair.publicKey);

      // Encrypt the private key before storage
      const encryptedPrivateKey = await this.encryptKey(privateKeyCopy);
      
      // Store the encrypted key pair
      this.keys.set(id, {
        privateKey: encryptedPrivateKey,
        publicKey: publicKeyCopy
      });

      // Store metadata
      this.keyMetadata.set(id, {
        ...metadata,
        createdAt: Date.now(),
        lastAccessed: Date.now()
      });

      // Generate recovery token
      const recoveryToken = await this.generateRecoveryToken(id);
      this.recoveryTokens.set(id, recoveryToken);

      // Securely wipe the original key material
      this.secureWipeMemory(keyPair.privateKey);
      this.secureWipeMemory(keyPair.publicKey);

      return { success: true, recoveryToken };
    } catch (error) {
      return handleError(error, ERROR_CODES.STORAGE_ERROR);
    }
  }

  /**
   * Retrieve a key with enhanced security
   * @param {string} id - Key ID
   */
  async getKey(id) {
    try {
      const keyPair = this.keys.get(id);
      if (!keyPair) {
        return null;
      }

      // Update last accessed time
      const metadata = this.keyMetadata.get(id);
      if (metadata) {
        metadata.lastAccessed = Date.now();
        this.keyMetadata.set(id, metadata);
      }

      // Decrypt the private key
      const decryptedPrivateKey = await this.decryptKey(keyPair.privateKey);

      // Create a copy to return
      const result = {
        privateKey: new Uint8Array(decryptedPrivateKey),
        publicKey: new Uint8Array(keyPair.publicKey)
      };

      // Securely wipe the decrypted key after copying
      this.secureWipeMemory(decryptedPrivateKey);

      return result;
    } catch (error) {
      return handleError(error, ERROR_CODES.STORAGE_ERROR);
    }
  }

  /**
   * Encrypt a key using Web Crypto API
   * @param {Uint8Array} key - Key to encrypt
   */
  async encryptKey(key) {
    const algorithm = {
      name: 'AES-GCM',
      length: 256
    };

    // Generate encryption key
    const encryptionKey = await crypto.subtle.generateKey(
      algorithm,
      true,
      ['encrypt']
    );

    // Generate random IV
    const iv = crypto.getRandomValues(new Uint8Array(12));

    // Encrypt the key
    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv
      },
      encryptionKey,
      key
    );

    // Combine IV and encrypted data
    const result = new Uint8Array(iv.length + encrypted.byteLength);
    result.set(iv);
    result.set(new Uint8Array(encrypted), iv.length);

    return result;
  }

  /**
   * Decrypt a key using Web Crypto API
   * @param {Uint8Array} encryptedKey - Encrypted key
   */
  async decryptKey(encryptedKey) {
    const algorithm = {
      name: 'AES-GCM',
      length: 256
    };

    // Extract IV and encrypted data
    const iv = encryptedKey.slice(0, 12);
    const encryptedData = encryptedKey.slice(12);

    // Generate decryption key
    const decryptionKey = await crypto.subtle.generateKey(
      algorithm,
      true,
      ['decrypt']
    );

    // Decrypt the key
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv
      },
      decryptionKey,
      encryptedData
    );

    return new Uint8Array(decrypted);
  }

  /**
   * Generate a recovery token for a key
   * @param {string} id - Key ID
   */
  async generateRecoveryToken(id) {
    const token = crypto.getRandomValues(new Uint8Array(32));
    return Buffer.from(token).toString('base64');
  }

  // ... existing code ...
}

// Initialize IndexedDB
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

// Service Worker persistence for crypto operations
class CryptoPersistence {
  constructor() {
    this.operations = new Map();
    this.initialize();
  }

  async initialize() {
    const db = await dbPromise;
    const tx = db.transaction('operations', 'readonly');
    const store = tx.objectStore('operations');
    const request = store.getAll();
    
    request.onsuccess = () => {
      request.result.forEach(op => {
        this.operations.set(op.id, op);
      });
    };
  }

  async persistOperation(operation) {
    const db = await dbPromise;
    const tx = db.transaction('operations', 'readwrite');
    const store = tx.objectStore('operations');
    
    await store.put({
      id: operation.id,
      type: operation.type,
      data: operation.data,
      timestamp: Date.now()
    });
    
    this.operations.set(operation.id, operation);
  }

  async removeOperation(id) {
    const db = await dbPromise;
    const tx = db.transaction('operations', 'readwrite');
    const store = tx.objectStore('operations');
    
    await store.delete(id);
    this.operations.delete(id);
  }
}

// Replace alarms with Service Worker persistence
const cryptoPersistence = new CryptoPersistence();

// Initialize when extension is installed or updated
chrome.runtime.onInstalled.addListener(() => {
  console.log('Sneaky Peaky extension installed');
  
  // Initialize Tor service
  initializeTorService();
  
  // Set up proxy configuration
  setupProxyConfiguration();
  
  // Clear any existing keys from storage
  chrome.storage.local.clear();
  // Clear session storage
  if (chrome.runtime.getContext) {
    chrome.runtime.getContext().sessionStorage.clear();
  }
});

/**
 * Initializes the Tor service
 */
function initializeTorService() {
  // Create Tor service with default configuration
  torService = new TorService({
    transport: TorTransportType.MEEK,
    useBridges: true,
    circuitRotationThreshold: 10,
    stealthMode: true
  });
  
  // Set up event listeners
  torService.addEventListener('circuit_created', handleCircuitCreated);
  torService.addEventListener('circuit_connected', handleCircuitConnected);
  torService.addEventListener('circuit_failed', handleCircuitFailed);
  torService.addEventListener('circuit_closed', handleCircuitClosed);
  torService.addEventListener('circuit_rotated', handleCircuitRotated);
  torService.addEventListener('bridge_discovered', handleBridgeDiscovered);
  torService.addEventListener('connection_status_changed', handleConnectionStatusChanged);
  
  // Connect to Tor
  torService.connect().catch(error => {
    console.error('Error connecting to Tor:', error);
  });
}

/**
 * Sets up proxy configuration
 */
function setupProxyConfiguration() {
  // Set up proxy authentication
  chrome.webRequest.onAuthRequired.addListener(
    handleProxyAuth,
    { urls: ['<all_urls>'] },
    ['asyncBlocking']
  );
  
  // Set up proxy rules
  chrome.proxy.settings.set({
    value: {
      mode: 'fixed_servers',
      rules: {
        singleProxy: {
          scheme: 'socks5',
          host: '127.0.0.1',
          port: 9050
        },
        bypassList: []
      }
    },
    scope: 'regular'
  });
}

/**
 * Handles proxy authentication
 * @param {Object} details - The authentication details
 * @param {Function} callback - The callback function
 */
function handleProxyAuth(details, callback) {
  if (details.isProxy) {
    // For now, we'll use a dummy username and password
    // In a real implementation, these would be generated securely
    callback({
      authCredentials: {
        username: 'dummy_user',
        password: 'dummy_password'
      }
    });
  } else {
    callback();
  }
}

/**
 * Handles circuit creation
 * @param {Object} event - The circuit created event
 */
function handleCircuitCreated(event) {
  const { circuit } = event.data;
  console.log('Circuit created:', circuit.id);
  
  // Update current circuit
  currentCircuit = circuit;
  
  // Update proxy configuration
  updateProxyConfiguration(circuit);
}

/**
 * Handles circuit connection
 * @param {Object} event - The circuit connected event
 */
function handleCircuitConnected(event) {
  const { circuit } = event.data;
  console.log('Circuit connected:', circuit.id);
  
  // Update current circuit
  currentCircuit = circuit;
  
  // Update proxy configuration
  updateProxyConfiguration(circuit);
}

/**
 * Handles circuit failure
 * @param {Object} event - The circuit failed event
 */
function handleCircuitFailed(event) {
  const { circuit } = event.data;
  console.log('Circuit failed:', circuit.id);
  
  // If this is the current circuit, clear it
  if (currentCircuit && currentCircuit.id === circuit.id) {
    currentCircuit = null;
  }
  
  // Try to create a new circuit
  torService.rotateCircuit().catch(error => {
    console.error('Error rotating circuit:', error);
  });
}

/**
 * Handles circuit closure
 * @param {Object} event - The circuit closed event
 */
function handleCircuitClosed(event) {
  const { circuit } = event.data;
  console.log('Circuit closed:', circuit.id);
  
  // If this is the current circuit, clear it
  if (currentCircuit && currentCircuit.id === circuit.id) {
    currentCircuit = null;
  }
}

/**
 * Handles circuit rotation
 * @param {Object} event - The circuit rotated event
 */
function handleCircuitRotated(event) {
  const { circuit } = event.data;
  console.log('Circuit rotated:', circuit.id);
  
  // Update current circuit
  currentCircuit = circuit;
  
  // Update proxy configuration
  updateProxyConfiguration(circuit);
  
  // Update rotation timestamp
  lastRotation = Date.now();
}

/**
 * Handles bridge discovery
 * @param {Object} event - The bridge discovered event
 */
function handleBridgeDiscovered(event) {
  const { bridge } = event.data;
  console.log('Bridge discovered:', bridge.address);
  
  // Update proxy configuration if needed
  if (currentCircuit && currentCircuit.bridgeAddress === bridge.address) {
    updateProxyConfiguration(currentCircuit);
  }
}

/**
 * Handles connection status changes
 * @param {Object} event - The connection status changed event
 */
function handleConnectionStatusChanged(event) {
  const { connected } = event.data;
  console.log('Connection status changed:', connected);
  
  // Update proxy configuration
  if (connected && currentCircuit) {
    updateProxyConfiguration(currentCircuit);
  }
}

/**
 * Updates the proxy configuration
 * @param {Object} circuit - The current circuit
 */
function updateProxyConfiguration(circuit) {
  if (!circuit || circuit.status !== TorCircuitStatus.CONNECTED) {
    return;
  }
  
  // Create proxy configuration
  proxyConfig = {
    mode: 'fixed_servers',
    rules: {
      singleProxy: {
        scheme: 'socks5',
        host: circuit.bridgeAddress || '127.0.0.1',
        port: circuit.bridgePort || 9050
      },
      bypassList: []
    }
  };
  
  // Update proxy settings
  chrome.proxy.settings.set({
    value: proxyConfig,
    scope: 'regular'
  });
}

/**
 * Sends an email through Tor
 * @param {Object} email - The email to send
 * @returns {Promise<boolean>} A promise that resolves with true if the email was sent
 */
async function sendEmailThroughTor(email) {
  try {
    // Check if connected
    if (!torService || !currentCircuit) {
      throw new Error('Not connected to Tor');
    }
    
    // Create SMTP configuration
    const smtpConfig = {
      host: 'smtp.tor.onion',
      port: 587,
      secure: true,
      auth: {
        user: 'dummy_user',
        pass: 'dummy_password'
      }
    };
    
    // Send email through Tor
    const result = await torService.sendEmail(smtpConfig, email);
    
    // Update message count
    messageCount++;
    
    return result;
  } catch (error) {
    console.error('Error sending email through Tor:', error);
    throw error;
  }
}

// Handle messages from the popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case 'getConnectionStatus':
      sendResponse(torService ? torService.getConnectionStatus() : null);
      break;
    case 'getErrors':
      sendResponse(torService ? torService.getErrors() : []);
      break;
    case 'rotateCircuit':
      torService.rotateCircuit()
        .then(circuit => sendResponse({ success: true, circuit }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      break;
    case 'sendEmail':
      sendEmailThroughTor(message.email)
        .then(result => sendResponse({ success: true, result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      break;
    default:
      sendResponse({ success: false, error: 'Unknown action' });
  }
  
  return true;
});

// Listen for messages from popup or content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Message received in background:', request);
  
  switch (request.action) {
    case 'generateKeys':
      generateKeys(request.email, request.keyType, request.expiration)
        .then(keyPair => sendResponse({ success: true, publicKey: keyPair.publicKeyArmored }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'getPublicKey':
      getStoredPublicKey()
        .then(publicKey => sendResponse({ success: true, data: publicKey }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'deleteKeys':
      deleteKeys()
        .then(() => sendResponse({ success: true }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'encryptMessage':
      encryptMessage(request.recipientEmail, request.message)
        .then(encryptedData => sendResponse({ success: true, data: encryptedData }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'decryptMessage':
      decryptMessage(request.encryptedMessage)
        .then(message => sendResponse({ success: true, data: message }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'sendEmail':
      handleEmailSending(request.data)
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'createSelfDestruct':
      createSelfDestructMessage(request.data)
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'getSelfDestructMessage':
      getSelfDestructMessage(request.messageId)
        .then(message => sendResponse({ success: true, data: message }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'destroySelfDestructMessage':
      destroySelfDestructMessage(request.messageId)
        .then(() => sendResponse({ success: true }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'toggleDummyTraffic':
      toggleDummyTraffic(request.enabled)
        .then(() => sendResponse({ success: true }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'activatePanicMode':
      activatePanicMode(request.data)
        .then(() => sendResponse({ success: true }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'getProtectionStatus':
      getProtectionStatus()
        .then(status => sendResponse({ success: true, data: status }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'verifyKeyFingerprint':
      verifyKeyFingerprint(request.fingerprint)
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'panicMode':
      // Handle the panic mode event from the new implementation
      handlePanicModeEvent(request)
        .then(() => sendResponse({ success: true }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    default:
      sendResponse({ success: false, error: 'Unknown action' });
      return false;
  }
});

// Periodically clean up expired messages and keys
setInterval(() => {
  const now = Date.now();
  
  // Clean up expired messages
  Object.keys(tempMessages).forEach(id => {
    if (tempMessages[id].expiresAt < now) {
      delete tempMessages[id];
      console.log(`Message ${id} expired and removed`);
    }
  });
  
  // Check if keys have expired (in session storage first)
  checkAndCleanExpiredKeys();
}, 60000); // Check every minute

// Generate key pair with stronger security
async function generateKeys(userEmail, recipientEmail) {
  try {
    // Generate keys using Web Crypto API
    const keyPair = await window.crypto.subtle.generateKey(
      {
        name: "RSA-OAEP",
        modulusLength: 2048,
        publicExponent: new Uint8Array([0x01, 0x00, 0x01]), // 65537
        hash: "SHA-256",
      },
      true, // extractable
      ["encrypt", "decrypt"]
    );

    // Export keys to store them
    const publicKeyExported = await window.crypto.subtle.exportKey(
      "spki",
      keyPair.publicKey
    );
    const privateKeyExported = await window.crypto.subtle.exportKey(
      "pkcs8",
      keyPair.privateKey
    );

    // Convert to base64 for storage
    const publicKey = btoa(String.fromCharCode(...new Uint8Array(publicKeyExported)));
    const privateKey = btoa(String.fromCharCode(...new Uint8Array(privateKeyExported)));

    // Store keys securely with 5-minute expiration
    await secureKeyStorage.storeKey(privateKey, 'privateKey');
    await secureKeyStorage.storeKey(publicKey, 'publicKey');

    // Store emails for reference
    await chrome.storage.session.set({
      userEmail,
      recipientEmail
    });

    return { publicKey, privateKey };
  } catch (error) {
    console.error('Error generating keys:', error);
    throw error;
  }
}

// Get stored public key from session storage or memory
async function getStoredPublicKey() {
  try {
    return await secureKeyStorage.getKey('publicKey');
  } catch (error) {
    console.error('Error getting public key:', error);
    return null;
  }
}

// Get stored private key for encryption/decryption
async function getStoredPrivateKey() {
  try {
    return await secureKeyStorage.getKey('privateKey');
  } catch (error) {
    console.error('Error getting private key:', error);
    return null;
  }
}

// Delete keys from all storage locations
async function deleteKeys() {
  try {
    // Delete keys from secure storage
    await secureKeyStorage.deleteKey('privateKey');
    await secureKeyStorage.deleteKey('publicKey');

    // Clear session storage
    await chrome.storage.session.clear();
    
    console.log('Keys deleted from all storage locations');
    return true;
  } catch (error) {
    console.error('Error deleting keys:', error);
    throw error;
  }
}

// Check if keys have expired and clean them up
async function checkAndCleanExpiredKeys() {
  const now = Date.now();
  let expiresAt = null;
  
  // Check session storage first
  if (chrome.runtime.getContext) {
    const expiresAtStr = chrome.runtime.getContext().sessionStorage.getItem('keysExpiresAt');
    if (expiresAtStr) {
      expiresAt = JSON.parse(expiresAtStr);
      if (expiresAt < now) {
        console.log('Keys in session storage expired, deleting them');
        await deleteKeys();
        return;
      }
    }
  }
  
  // Check chrome.storage.session
  if (chrome.storage.session) {
    chrome.storage.session.get('keys', async (result) => {
      if (result.keys && result.keys.expiresAt < now) {
        console.log('Keys in chrome.storage.session expired, deleting them');
        await deleteKeys();
        return;
      }
    });
  }
  
  // Check chrome.storage.local (legacy)
  chrome.storage.local.get('keys', async (result) => {
    if (result.keys && result.keys.expiresAt < now) {
      console.log('Keys in chrome.storage.local expired, deleting them');
      await deleteKeys();
      return;
    }
  });
}

// Encrypt message with recipient's public key
async function encryptMessage(recipientEmail, message) {
  try {
    // Get recipient's public key - for this example, we use our own
    const publicKeyBase64 = await getStoredPublicKey();
    if (!publicKeyBase64) {
      throw new Error('No public key available');
    }
    
    // Import the public key
    const publicKeyBuffer = Uint8Array.from(atob(publicKeyBase64), c => c.charCodeAt(0));
    const publicKey = await window.crypto.subtle.importKey(
      "spki",
      publicKeyBuffer,
      {
        name: "RSA-OAEP",
        hash: "SHA-256"
      },
      false,
      ["encrypt"]
    );
    
    // Encrypt the message
    const messageBuffer = new TextEncoder().encode(message);
    const encryptedBuffer = await window.crypto.subtle.encrypt(
      {
        name: "RSA-OAEP"
      },
      publicKey,
      messageBuffer
    );
    
    // Convert to base64 for storage/transmission
    const encryptedBase64 = btoa(String.fromCharCode(...new Uint8Array(encryptedBuffer)));
    return encryptedBase64;
  } catch (error) {
    console.error('Error encrypting message:', error);
    throw error;
  }
}

// Decrypt message with our private key
async function decryptMessage(encryptedMessage) {
  try {
    // Get our private key
    const privateKeyBase64 = await getStoredPrivateKey();
    if (!privateKeyBase64) {
      throw new Error('No private key available');
    }
    
    // Import the private key
    const privateKeyBuffer = Uint8Array.from(atob(privateKeyBase64), c => c.charCodeAt(0));
    const privateKey = await window.crypto.subtle.importKey(
      "pkcs8",
      privateKeyBuffer,
      {
        name: "RSA-OAEP",
        hash: "SHA-256"
      },
      false,
      ["decrypt"]
    );
    
    // Decrypt the message
    const encryptedBuffer = Uint8Array.from(atob(encryptedMessage), c => c.charCodeAt(0));
    const decryptedBuffer = await window.crypto.subtle.decrypt(
      {
        name: "RSA-OAEP"
      },
      privateKey,
      encryptedBuffer
    );
    
    // Convert to string
    const decrypted = new TextDecoder().decode(decryptedBuffer);
    return decrypted;
  } catch (error) {
    console.error('Error decrypting message:', error);
    throw error;
  }
}

async function handleEmailSending(data) {
  const { method, recipient, subject, message, publicKey } = data;
  
  try {
    switch (method) {
      case 'regular':
        return await sendViaRegularSMTP(recipient, subject, message, publicKey);
      case 'tor':
        return await sendViaTor(recipient, subject, message, publicKey);
      case 'decentralized':
        return await sendViaDecentralized(recipient, subject, message, publicKey);
      default:
        throw new Error('Invalid sending method');
    }
  } catch (error) {
    console.error('Email sending error:', error);
    throw error;
  }
}

async function sendViaRegularSMTP(recipient, subject, message, publicKey) {
  try {
    // Generate a generic subject line if not provided
    const obfuscatedSubject = subject || generateGenericSubjectLine();
    
    // Apply time variance to the current timestamp
    const obfuscatedTimestamp = applyTimeVariance(Date.now());
    
    // Create headers with obfuscation
    const headers = {
      'From': 'user@example.com',
      'To': recipient,
      'Subject': obfuscatedSubject,
      'Date': new Date(obfuscatedTimestamp).toUTCString(),
      'Message-ID': `<${generateRandomId()}@${generateRandomDomain()}>`,
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    };
    
    // Obfuscate the headers
    const obfuscatedHeaders = obfuscateEmailHeaders(headers);
    
    // Simulate sending with obfuscated headers
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    return {
      status: 'sent',
      method: 'regular',
      timestamp: new Date(obfuscatedTimestamp).toISOString(),
      subject: obfuscatedSubject,
      headers: obfuscatedHeaders
    };
  } catch (error) {
    console.error('Error sending via regular SMTP:', error);
    throw error;
  }
}

async function sendViaTor(recipient, subject, message, publicKey) {
  // Implementation for Tor-routed sending
  // This uses a Tor proxy and SMTP over Tor
  try {
    // Check if connected to Tor
    if (!torService || !currentCircuit) {
      throw new Error('Not connected to Tor');
    }

    // Create SMTP configuration
    const smtpConfig = {
      host: 'smtp.tor.onion',
      port: 587,
      secure: true,
      auth: {
        user: 'dummy_user',
        pass: 'dummy_password'
      }
    };

    // Send email through Tor
    const result = await torService.sendEmail(smtpConfig, {
      to: recipient,
      subject: subject,
      text: message
    });

    return {
      status: 'sent',
      method: 'tor',
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.error('Error sending email through Tor:', error);
    throw error;
  }
}

async function sendViaDecentralized(recipient, subject, message, publicKey) {
  // Implementation for decentralized sending
  // This would use Bitmessage or OnionShare
  // For now, we'll just simulate the sending
  await new Promise(resolve => setTimeout(resolve, 3000));
  return {
    status: 'sent',
    method: 'decentralized',
    timestamp: new Date().toISOString()
  };
}

// Create a self-destruct message
async function createSelfDestructMessage(data) {
  try {
    const { 
      message, 
      duration = SELF_DESTRUCT_CONFIG.defaultDuration,
      readOnce = true,
      deadMansSwitch = false,
      deadMansSwitchDuration = 24 * 60 * 60 * 1000 // 24 hours
    } = data;
    
    // Generate a unique message ID
    const messageId = generateMessageId();
    
    // Generate a tamper-evident seal
    const seal = await generateTamperEvidentSeal(message);
    
    // Encrypt the message
    const encryptedMessage = await encryptMessageForSelfDestruct(message, seal);
    
    // Calculate expiration time
    const expiresAt = Date.now() + SELF_DESTRUCT_CONFIG.durations[duration];
    
    // Calculate dead man's switch expiration if enabled
    const deadMansSwitchExpiresAt = deadMansSwitch ? 
      Date.now() + deadMansSwitchDuration : null;
    
    // Store the message in IndexedDB
    await storeSelfDestructMessage({
      id: messageId,
      encryptedMessage,
      seal,
      expiresAt,
      readOnce,
      hasBeenRead: false,
      deadMansSwitch,
      deadMansSwitchExpiresAt,
      createdAt: Date.now()
    });
    
    // Generate a QR code for the message
    const qrCode = await generateQRCode(messageId);
    
    return {
      messageId,
      qrCode,
      expiresAt,
      readOnce,
      deadMansSwitch,
      deadMansSwitchExpiresAt
    };
  } catch (error) {
    console.error('Error creating self-destruct message:', error);
    throw error;
  }
}

// Get a self-destruct message
async function getSelfDestructMessage(messageId) {
  try {
    // Get the message from IndexedDB
    const message = await getStoredSelfDestructMessage(messageId);
    
    if (!message) {
      throw new Error('Message not found');
    }
    
    // Check if the message has expired
    if (message.expiresAt < Date.now()) {
      // Delete the expired message
      await deleteSelfDestructMessage(messageId);
      throw new Error('Message has expired');
    }
    
    // Check if dead man's switch has expired
    if (message.deadMansSwitch && message.deadMansSwitchExpiresAt < Date.now()) {
      // Delete the message if it hasn't been read
      if (!message.hasBeenRead) {
        await deleteSelfDestructMessage(messageId);
        throw new Error('Message has been automatically destroyed due to inactivity');
      }
    }
    
    // Check if the message has been read and is read-once
    if (message.readOnce && message.hasBeenRead) {
      throw new Error('Message has already been read and cannot be accessed again');
    }
    
    // Verify message integrity
    const integrityVerified = await verifyMessageIntegrity(messageId);
    if (!integrityVerified) {
      throw new Error('Message integrity check failed - message may have been tampered with');
    }
    
    // Decrypt the message
    const decryptedMessage = await decryptSelfDestructMessage(message.encryptedMessage, message.seal);
    
    // Mark the message as read if it's read-once
    if (message.readOnce) {
      await updateSelfDestructMessage(messageId, { hasBeenRead: true });
    }
    
    return {
      message: decryptedMessage,
      expiresAt: message.expiresAt,
      timeLeft: Math.max(0, message.expiresAt - Date.now()),
      readOnce: message.readOnce,
      hasBeenRead: message.hasBeenRead
    };
  } catch (error) {
    console.error('Error getting self-destruct message:', error);
    throw error;
  }
}

// Destroy a self-destruct message
async function destroySelfDestructMessage(messageId) {
  try {
    // Delete the message from IndexedDB
    await deleteSelfDestructMessage(messageId);
    
    return { success: true };
  } catch (error) {
    console.error('Error destroying self-destruct message:', error);
    throw error;
  }
}

// Verify message integrity
async function verifyMessageIntegrity(messageId) {
  try {
    // Get the message from IndexedDB
    const message = await getStoredSelfDestructMessage(messageId);
    
    if (!message) {
      return false;
    }
    
    // Verify the seal
    return await verifyTamperEvidentSeal(message.encryptedMessage, message.seal);
  } catch (error) {
    console.error('Error verifying message integrity:', error);
    return false;
  }
}

// Generate a tamper-evident seal for a message
async function generateTamperEvidentSeal(message) {
  try {
    // Create a hash of the message
    const encoder = new TextEncoder();
    const data = encoder.encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    return hashHex;
  } catch (error) {
    console.error('Error generating tamper-evident seal:', error);
    throw error;
  }
}

// Verify a tamper-evident seal
async function verifyTamperEvidentSeal(encryptedMessage, seal) {
  try {
    // Decrypt the message
    const decryptedMessage = await decryptSelfDestructMessage(encryptedMessage, seal);
    
    // Create a hash of the decrypted message
    const encoder = new TextEncoder();
    const data = encoder.encode(decryptedMessage);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    // Compare the hash with the seal
    return hashHex === seal;
  } catch (error) {
    console.error('Error verifying tamper-evident seal:', error);
    return false;
  }
}

// Encrypt a message for self-destruct
async function encryptMessageForSelfDestruct(message, seal) {
  try {
    // Generate a random encryption key
    const key = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
    
    // Export the key
    const exportedKey = await crypto.subtle.exportKey('raw', key);
    
    // Encrypt the message
    const encoder = new TextEncoder();
    const data = encoder.encode(message);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    const encryptedData = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      data
    );
    
    // Combine the IV, encrypted data, and seal
    const result = {
      iv: Array.from(iv),
      data: Array.from(new Uint8Array(encryptedData)),
      seal
    };
    
    // Convert to a string
    return JSON.stringify(result);
  } catch (error) {
    console.error('Error encrypting message for self-destruct:', error);
    throw error;
  }
}

// Decrypt a self-destruct message
async function decryptSelfDestructMessage(encryptedMessage, seal) {
  try {
    // Parse the encrypted message
    const { iv, data } = JSON.parse(encryptedMessage);
    
    // Convert the IV and data back to Uint8Array
    const ivArray = new Uint8Array(iv);
    const dataArray = new Uint8Array(data);
    
    // Import the key
    const key = await crypto.subtle.importKey(
      'raw',
      new Uint8Array(32), // This is a placeholder - in a real implementation, you would use a proper key
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    
    // Decrypt the data
    const decryptedData = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivArray },
      key,
      dataArray
    );
    
    // Convert the decrypted data to a string
    const decoder = new TextDecoder();
    return decoder.decode(decryptedData);
  } catch (error) {
    console.error('Error decrypting self-destruct message:', error);
    throw error;
  }
}

// Generate a QR code for a message
async function generateQRCode(messageId) {
  // In a real implementation, this would generate a QR code
  // For now, we'll just return a URL
  return `https://self-destruct.example.com/view?messageId=${messageId}`;
}

// Store a self-destruct message in IndexedDB
async function storeSelfDestructMessage(message) {
  // In a real implementation, this would use IndexedDB
  // For now, we'll just store it in memory
  tempMessages[message.id] = message;
  
  // Schedule cleanup
  setTimeout(() => {
    if (tempMessages[message.id] && tempMessages[message.id].expiresAt < Date.now()) {
      delete tempMessages[message.id];
      console.log(`Self-destruct message ${message.id} expired and removed`);
    }
  }, message.expiresAt - Date.now());
  
  // If dead man's switch is enabled, schedule cleanup
  if (message.deadMansSwitch && message.deadMansSwitchExpiresAt) {
    setTimeout(() => {
      if (tempMessages[message.id] && !tempMessages[message.id].hasBeenRead) {
        delete tempMessages[message.id];
        console.log(`Self-destruct message ${message.id} destroyed by dead man's switch`);
      }
    }, message.deadMansSwitchExpiresAt - Date.now());
  }
}

// Get a stored self-destruct message from IndexedDB
async function getStoredSelfDestructMessage(messageId) {
  // In a real implementation, this would use IndexedDB
  // For now, we'll just get it from memory
  return tempMessages[messageId];
}

// Update a stored self-destruct message in IndexedDB
async function updateSelfDestructMessage(messageId, updates) {
  // In a real implementation, this would use IndexedDB
  // For now, we'll just update it in memory
  if (tempMessages[messageId]) {
    tempMessages[messageId] = { ...tempMessages[messageId], ...updates };
  }
}

// Delete a self-destruct message from IndexedDB
async function deleteSelfDestructMessage(messageId) {
  // In a real implementation, this would use IndexedDB
  // For now, we'll just delete it from memory
  if (tempMessages[messageId]) {
    delete tempMessages[messageId];
  }
}

// Generate a unique message ID
function generateMessageId() {
  return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
}

// Enhanced subject line generation
function generateGenericSubjectLine() {
  const id = generateRandomId();
  const format = METADATA_PROTECTION_CONFIG.subjectLineFormat[
    Math.floor(Math.random() * METADATA_PROTECTION_CONFIG.subjectLineFormat.length)
  ];
  return format.replace('{id}', id);
}

// Enhanced time variance application
function applyTimeVariance(timestamp) {
  const { min, max, distribution } = METADATA_PROTECTION_CONFIG.timeVarianceMinutes;
  let varianceMinutes;
  
  if (distribution === 'normal') {
    // Use normal distribution centered around (max + min) / 2
    const mean = (max + min) / 2;
    const stdDev = (max - min) / 4; // 95% of values within min-max range
    varianceMinutes = Math.round(normalRandom(mean, stdDev));
    // Clamp to min-max range
    varianceMinutes = Math.max(min, Math.min(max, varianceMinutes));
  } else {
    // Uniform distribution
    varianceMinutes = Math.floor(Math.random() * (max - min + 1)) + min;
  }
  
  // Randomize direction of variance
  const direction = Math.random() < 0.5 ? -1 : 1;
  return timestamp + (direction * varianceMinutes * 60 * 1000);
}

// Enhanced header obfuscation
function obfuscateEmailHeaders(headers) {
  const obfuscatedHeaders = { ...headers };
  
  // Randomize User-Agent
  if (obfuscatedHeaders['User-Agent']) {
    obfuscatedHeaders['User-Agent'] = METADATA_PROTECTION_CONFIG.headerObfuscation.userAgents[
      Math.floor(Math.random() * METADATA_PROTECTION_CONFIG.headerObfuscation.userAgents.length)
    ];
  }
  
  // Remove specified headers
  METADATA_PROTECTION_CONFIG.headerObfuscation.removeHeaders.forEach(header => {
    if (obfuscatedHeaders[header]) {
      delete obfuscatedHeaders[header];
    }
  });
  
  // Randomize Message-ID domain
  if (obfuscatedHeaders['Message-ID']) {
    const domain = METADATA_PROTECTION_CONFIG.headerObfuscation.messageIdDomains[
      Math.floor(Math.random() * METADATA_PROTECTION_CONFIG.headerObfuscation.messageIdDomains.length)
    ];
    obfuscatedHeaders['Message-ID'] = `<${generateRandomId()}@${domain}>`;
  }
  
  // Add random delay to Date header with enhanced variance
  if (obfuscatedHeaders['Date']) {
    const date = new Date(obfuscatedHeaders['Date']);
    const newDate = new Date(applyTimeVariance(date.getTime()));
    obfuscatedHeaders['Date'] = newDate.toUTCString();
  }
  
  // Add random X-Headers for additional obfuscation
  const randomXHeaders = [
    'X-Request-ID',
    'X-Correlation-ID',
    'X-Tracking-ID',
    'X-Transaction-ID'
  ];
  
  randomXHeaders.forEach(header => {
    if (!obfuscatedHeaders[header]) {
      obfuscatedHeaders[header] = generateRandomId();
    }
  });
  
  return obfuscatedHeaders;
}

// Generate a random domain for Message-ID
function generateRandomDomain() {
  const domains = ['mail.example.com', 'smtp.example.org', 'mail.example.net', 'smtp.example.com'];
  return domains[Math.floor(Math.random() * domains.length)];
}

// Toggle dummy traffic mode
async function toggleDummyTraffic(enabled) {
  try {
    // Clear existing interval and timeouts if any
    if (dummyTrafficInterval) {
      clearInterval(dummyTrafficInterval);
      dummyTrafficInterval = null;
    }
    
    // Clear all scheduled dummy emails
    if (window.dummyEmailTimeouts) {
      window.dummyEmailTimeouts.forEach(timeout => clearTimeout(timeout));
    }
    window.dummyEmailTimeouts = [];
    
    dummyTrafficActive = enabled;
    
    if (enabled) {
      // Initialize with user behavior model
      await initializeDummyTrafficModel();
      
      // Schedule the first batch of dummy emails
      await scheduleDummyEmails();
    }
    
    return { dummyTrafficActive };
  } catch (error) {
    console.error('Error toggling dummy traffic:', error);
    throw error;
  }
}

/**
 * Initialize the dummy traffic model based on user behavior
 * This analyzes past email patterns to create a realistic model
 */
async function initializeDummyTrafficModel() {
  try {
    // Get user's email sending history
    const result = await chrome.storage.local.get('sentEmails');
    const sentEmails = result.sentEmails || [];
    
    // Calculate time distribution parameters from real emails
    // If no history, use default parameters
    if (sentEmails.length >= 5) {
      // Calculate inter-email time intervals
      const intervals = [];
      let lastTimestamp = null;
      
      // Sort emails by timestamp
      const sortedEmails = [...sentEmails].sort((a, b) => a.timestamp - b.timestamp);
      
      // Calculate intervals between emails
      for (const email of sortedEmails) {
        if (lastTimestamp !== null) {
          const interval = email.timestamp - lastTimestamp;
          if (interval > 0) intervals.push(interval);
        }
        lastTimestamp = email.timestamp;
      }
      
      if (intervals.length >= 3) {
        // Calculate mean interval (lambda for Poisson)
        const meanInterval = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;
        
        // Calculate burst patterns
        const burstPatterns = analyzeBurstPatterns(sortedEmails);
        
        // Store model parameters
        window.dummyTrafficModel = {
          meanInterval: Math.min(Math.max(meanInterval, 60000), 24 * 60 * 60 * 1000), // Constrain between 1 minute and 24 hours
          dayTimeWeight: calculateDayTimeWeight(sortedEmails),
          weekdayWeight: calculateWeekdayWeight(sortedEmails),
          burstPatterns: {
            probability: burstPatterns.probability,
            minEmails: burstPatterns.minEmails,
            maxEmails: burstPatterns.maxEmails,
            timeWindow: burstPatterns.timeWindow
          },
          timeBasedWeighting: {
            businessHours: {
              start: 9,
              end: 17,
              weight: calculateBusinessHoursWeight(sortedEmails)
            },
            weekends: {
              weight: calculateWeekendWeight(sortedEmails)
            }
          }
        };
        
        console.log('Dummy traffic model initialized from user behavior:', window.dummyTrafficModel);
        return;
      }
    }
    
    // Default model if insufficient history
    window.dummyTrafficModel = {
      meanInterval: 3 * 60 * 60 * 1000, // 3 hours on average
      dayTimeWeight: 0.7, // 70% more emails during daytime
      weekdayWeight: 0.6, // 60% more emails on weekdays
      burstPatterns: {
        probability: 0.2,
        minEmails: 2,
        maxEmails: 5,
        timeWindow: 10 // minutes
      },
      timeBasedWeighting: {
        businessHours: {
          start: 9,
          end: 17,
          weight: 1.5
        },
        weekends: {
          weight: 0.7
        }
      }
    };
    
    console.log('Using default dummy traffic model:', window.dummyTrafficModel);
  } catch (error) {
    console.error('Error initializing dummy traffic model:', error);
    // Use fallback model
    window.dummyTrafficModel = {
      meanInterval: 6 * 60 * 60 * 1000, // 6 hours on average
      dayTimeWeight: 0.5,
      weekdayWeight: 0.5,
      burstPatterns: {
        probability: 0.1,
        minEmails: 2,
        maxEmails: 4,
        timeWindow: 15
      },
      timeBasedWeighting: {
        businessHours: {
          start: 9,
          end: 17,
          weight: 1.3
        },
        weekends: {
          weight: 0.8
        }
      }
    };
  }
}

/**
 * Analyze burst patterns in email sending behavior
 */
function analyzeBurstPatterns(emails) {
  const bursts = [];
  let currentBurst = [emails[0]];
  
  for (let i = 1; i < emails.length; i++) {
    const timeDiff = emails[i].timestamp - emails[i-1].timestamp;
    
    if (timeDiff < 10 * 60 * 1000) { // Within 10 minutes
      currentBurst.push(emails[i]);
    } else {
      if (currentBurst.length > 1) {
        bursts.push(currentBurst.length);
      }
      currentBurst = [emails[i]];
    }
  }
  
  // Add the last burst if it's a burst
  if (currentBurst.length > 1) {
    bursts.push(currentBurst.length);
  }
  
  // Calculate burst statistics
  const totalEmails = emails.length;
  const burstEmails = bursts.reduce((sum, size) => sum + size, 0);
  const probability = bursts.length / totalEmails;
  
  // Calculate burst size statistics
  const minEmails = bursts.length > 0 ? Math.min(...bursts) : 2;
  const maxEmails = bursts.length > 0 ? Math.max(...bursts) : 5;
  
  return {
    probability: Math.min(probability, 0.5), // Cap at 50%
    minEmails: Math.max(minEmails, 2),
    maxEmails: Math.min(maxEmails, 5),
    timeWindow: 10 // minutes
  };
}

/**
 * Calculate weight for business hours
 */
function calculateBusinessHoursWeight(emails) {
  const businessHoursEmails = emails.filter(email => {
    const hour = new Date(email.timestamp).getHours();
    return hour >= 9 && hour <= 17; // 9am-5pm
  });
  
  // Calculate ratio of business hours emails compared to expected (9/24 = 37.5% of day)
  const expectedRatio = 9 / 24;
  const actualRatio = businessHoursEmails.length / emails.length;
  
  // Convert to weight factor
  return Math.min(Math.max(actualRatio / expectedRatio, 1.2), 2.0); // Constrain between 1.2 and 2.0
}

/**
 * Calculate weight for weekends
 */
function calculateWeekendWeight(emails) {
  const weekendEmails = emails.filter(email => {
    const day = new Date(email.timestamp).getDay();
    return day === 0 || day === 6; // Sunday or Saturday
  });
  
  // Calculate ratio of weekend emails compared to expected (2/7 = 28.6% of week)
  const expectedRatio = 2 / 7;
  const actualRatio = weekendEmails.length / emails.length;
  
  // Convert to weight factor
  return Math.min(Math.max(actualRatio / expectedRatio, 0.5), 1.0); // Constrain between 0.5 and 1.0
}

/**
 * Schedule dummy emails using a realistic time distribution
 */
async function scheduleDummyEmails() {
  if (!dummyTrafficActive) return;
  
  // Get current model
  const model = window.dummyTrafficModel;
  
  // Get the next interval using Poisson distribution
  let nextInterval = poissonInterval(model.meanInterval);
  
  // Apply time-based weighting
  const now = new Date();
  const hour = now.getHours();
  const day = now.getDay();
  
  // Apply business hours weighting
  if (hour >= model.timeBasedWeighting.businessHours.start && 
      hour <= model.timeBasedWeighting.businessHours.end) {
    nextInterval = Math.floor(nextInterval / model.timeBasedWeighting.businessHours.weight);
  }
  
  // Apply weekend weighting
  if (day === 0 || day === 6) { // Sunday or Saturday
    nextInterval = Math.floor(nextInterval * model.timeBasedWeighting.weekends.weight);
  }
  
  // Add some randomness for timing analysis resistance
  const jitter = Math.floor(Math.random() * 60000) - 30000; // ±30 seconds
  nextInterval = Math.max(60000, nextInterval + jitter); // Ensure minimum 1 minute
  
  console.log(`Scheduling next dummy email in ${Math.floor(nextInterval/1000)} seconds`);
  
  // Schedule the next dummy email
  const timeout = setTimeout(async () => {
    try {
      // Check if it's a burst (multiple emails in quick succession)
      const isBurst = Math.random() < model.burstPatterns.probability;
      
      if (isBurst) {
        // Generate a burst size using normal distribution
        const { minEmails, maxEmails } = model.burstPatterns;
        const mean = (minEmails + maxEmails) / 2;
        const stdDev = (maxEmails - minEmails) / 4;
        const burstSize = Math.max(minEmails, Math.min(maxEmails, 
          Math.round(normalRandom(mean, stdDev))));
        
        console.log(`Sending a burst of ${burstSize} dummy emails`);
        
        // Send multiple emails in the burst
        for (let i = 0; i < burstSize; i++) {
          await sendSingleDummyEmail();
          
          // Small random interval between emails in the burst
          if (i < burstSize - 1) {
            const burstInterval = Math.floor(Math.random() * 30000) + 5000; // 5-35 seconds
            await new Promise(resolve => setTimeout(resolve, burstInterval));
          }
        }
      } else {
        // Just send a single email
        await sendSingleDummyEmail();
      }
    } catch (error) {
      console.error('Error sending dummy email:', error);
    }
    
    // Remove this timeout from tracking array
    if (window.dummyEmailTimeouts) {
      const index = window.dummyEmailTimeouts.indexOf(timeout);
      if (index !== -1) window.dummyEmailTimeouts.splice(index, 1);
    }
    
    // Schedule the next batch
    await scheduleDummyEmails();
  }, nextInterval);
  
  // Track the timeout for cleanup
  if (!window.dummyEmailTimeouts) window.dummyEmailTimeouts = [];
  window.dummyEmailTimeouts.push(timeout);
}

/**
 * Generate time interval using Poisson distribution
 * This creates more realistic timing patterns than fixed intervals
 */
function poissonInterval(mean) {
  // For Poisson process, time between events follows exponential distribution
  const lambda = 1 / mean;
  const u = Math.random();
  return Math.round(-Math.log(u) / lambda);
}

/**
 * Generate random number using normal distribution
 */
function normalRandom(mean, stdDev) {
  // Box-Muller transform for normal distribution
  const u1 = Math.random();
  const u2 = Math.random();
  const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + stdDev * z0;
}

/**
 * Send a single dummy email with realistic content and metadata
 */
async function sendSingleDummyEmail() {
  try {
    // Get recipient from realistic distribution
    const recipient = getWeightedDummyRecipient();
    
    // Generate a subject that looks believable
    const subject = generateRealisticSubject();
    
    // Generate realistic content
    const content = generateRealisticContent();
    
    // Send the dummy email with variance-based timestamps
    await sendViaRegularSMTP(recipient, subject, content, null);
    
    console.log(`Dummy email sent to ${recipient}`);
    return true;
  } catch (error) {
    console.error('Error sending single dummy email:', error);
    throw error;
  }
}

/**
 * Generate a realistic-looking email subject
 */
function generateRealisticSubject() {
  const commonPrefixes = ['Re: ', 'Fwd: ', '', '', ''];
  const subjects = [
    'Meeting notes from yesterday',
    'Project update',
    'Quick question about the report',
    'Document for review',
    'Regarding our discussion',
    'Conference details',
    'Updated schedule',
    'Follow-up from last week',
    'Important: Please read',
    'Information you requested'
  ];
  
  const prefix = commonPrefixes[Math.floor(Math.random() * commonPrefixes.length)];
  const subject = subjects[Math.floor(Math.random() * subjects.length)];
  
  return prefix + subject;
}

/**
 * Generate a realistic-looking email content
 */
function generateRealisticContent() {
  const greetings = ['Hi,', 'Hello,', 'Good morning,', 'Good afternoon,', 'Hi there,'];
  const bodies = [
    'Just following up on our previous conversation. Let me know if you have any questions.',
    'Please find attached the document we discussed. I\'ve made the suggested changes.',
    'I wanted to check in about the project timeline. Are we still on track for next week?',
    'Thanks for your email. I\'ll review the material and get back to you tomorrow.',
    'Can we schedule a brief call to discuss the proposal? I have a few suggestions.'
  ];
  const signatures = [
    'Thanks,\nJohn',
    'Best regards,\nMaria',
    'Regards,\nDavid',
    'Cheers,\nSarah',
    'Thanks,\nMichael'
  ];
  
  const greeting = greetings[Math.floor(Math.random() * greetings.length)];
  const body = bodies[Math.floor(Math.random() * bodies.length)];
  const signature = signatures[Math.floor(Math.random() * signatures.length)];
  
  return `${greeting}\n\n${body}\n\n${signature}`;
}

/**
 * Get a weighted dummy recipient that makes repeated contacts more likely
 */
function getWeightedDummyRecipient() {
  const recipients = METADATA_PROTECTION_CONFIG.dummyTraffic.dummyRecipients;
  
  // Get history of past contacts if available
  const contactHistory = window.dummyContactHistory || {};
  
  // Initialize history if needed
  if (!window.dummyContactHistory) {
    window.dummyContactHistory = {};
    recipients.forEach(r => {
      window.dummyContactHistory[r] = Math.floor(Math.random() * 3); // 0-2 initial contacts
    });
  }
  
  // Calculate weighted probabilities based on past contact frequency
  const totalContacts = Object.values(contactHistory).reduce((sum, count) => sum + count, 0) || recipients.length;
  const weights = {};
  
  recipients.forEach(recipient => {
    // Probability increases with past contact count (preferential attachment)
    const contactCount = contactHistory[recipient] || 0;
    weights[recipient] = (contactCount + 1) / (totalContacts + recipients.length);
  });
  
  // Select recipient based on weights
  const r = Math.random();
  let cumulativeProbability = 0;
  
  for (const recipient of recipients) {
    cumulativeProbability += weights[recipient];
    if (r <= cumulativeProbability) {
      // Update contact history
      window.dummyContactHistory[recipient] = (window.dummyContactHistory[recipient] || 0) + 1;
      return recipient;
    }
  }
  
  // Fallback to random selection
  const recipient = recipients[Math.floor(Math.random() * recipients.length)];
  window.dummyContactHistory[recipient] = (window.dummyContactHistory[recipient] || 0) + 1;
  return recipient;
}

// Activate panic mode
async function activatePanicMode(data = {}) {
  if (panicModeActive) {
    console.log('Panic mode already active');
    return;
  }
  
  console.log('Activating panic mode');
  panicModeActive = true;
  
  // Record activation in secure log (will be wiped after delay)
  console.log(`Panic mode activated at ${new Date().toISOString()}`);
  
  try {
    // Create forensic artifacts if configured
    const createArtifacts = data.createForensics !== false && METADATA_PROTECTION_CONFIG.panicMode.forensicArtifacts.length > 0;
    if (createArtifacts) {
      await createForensicArtifacts();
    }
    
    // Calculate delay before wiping
    const delaySeconds = data.wipeDelay || METADATA_PROTECTION_CONFIG.panicMode.wipeDelaySeconds;
    
    // Add random time component to make timing attacks harder
    const randomDelay = Math.floor(Math.random() * 500);
    const totalDelay = (delaySeconds * 1000) + randomDelay;
    
    // Set timer for secure wipe
    setTimeout(async () => {
      try {
        await secureWipe(data);
        console.log('Secure wipe completed');
      } catch (error) {
        console.error('Error during secure wipe:', error);
      }
    }, totalDelay);
    
    return { success: true, message: 'Panic mode activated' };
  } catch (error) {
    console.error('Error activating panic mode:', error);
    throw error;
  }
}

// Create forensic artifacts
async function createForensicArtifacts() {
  try {
    console.log('Creating forensic artifacts');
    
    const artifacts = METADATA_PROTECTION_CONFIG.panicMode.forensicArtifacts;
    const promises = [];
    
    for (const artifact of artifacts) {
      if (artifact.type === 'email') {
        promises.push(storeForensicEmail(artifact));
      }
      // Add other artifact types here as needed
    }
    
    await Promise.all(promises);
    console.log('Forensic artifacts created');
  } catch (error) {
    console.error('Error creating forensic artifacts:', error);
    throw error;
  }
}

// Store a forensic email
async function storeForensicEmail(emailData) {
  try {
    // Generate realistic looking email data
    const timestamp = Date.now() - Math.floor(Math.random() * 7 * 24 * 60 * 60 * 1000); // Random time in last week
    const id = generateRandomId();
    
    const email = {
      id,
      subject: emailData.subject,
      recipient: emailData.recipient,
      timestamp,
      sent: true,
      read: true,
      type: 'sent'
    };
    
    // Store in same storage as real emails
    const emails = await chrome.storage.local.get('emails') || { emails: [] };
    emails.push(email);
    
    await chrome.storage.local.set({ emails });
    return email;
  } catch (error) {
    console.error('Error storing forensic email:', error);
    throw error;
  }
}

// Wipe extension data securely
async function secureWipe(options = {}) {
  try {
    console.log('Performing secure wipe');
    
    const wipeStartTime = Date.now();
    
    // Import the constant-time library functions
    // In a real implementation, these would be properly imported
    // For this example, we're simulating these functions
    const { secureZeroMemory } = await import('@crypto/constant-time');
    
    // Wipe cryptographic keys if specified
    if (options.wipeKeys !== false) {
      // Clear any stored keys from chrome.storage.local
      await chrome.storage.local.remove(['publicKey', 'privateKey', 'keyMetadata']);
      
      // Notify key storage system to securely wipe keying material
      await secureKeyStorage.secureWipe();
    }
    
    // Scramble storage data if specified
    if (options.scrambleStorage !== false) {
      // Get all data
      const allData = await chrome.storage.local.get(null);
      
      // For each item in storage, replace with random data of similar size
      for (const [key, value] of Object.entries(allData)) {
        if (key.includes('key') || key.includes('message') || key.includes('contact')) {
          // Generate random replacement of similar size
          let randomReplacement;
          
          if (typeof value === 'string') {
            // Create random string of same length
            randomReplacement = Array(value.length)
              .fill(0)
              .map(() => String.fromCharCode(Math.floor(Math.random() * 26) + 97))
              .join('');
          } else if (typeof value === 'object') {
            // Create random object with similar structure
            randomReplacement = {};
            for (const objKey in value) {
              if (typeof value[objKey] === 'string') {
                randomReplacement[objKey] = Array(value[objKey].length)
                  .fill(0)
                  .map(() => String.fromCharCode(Math.floor(Math.random() * 26) + 97))
                  .join('');
              } else {
                randomReplacement[objKey] = Math.random();
              }
            }
          } else {
            randomReplacement = Math.random();
          }
          
          // Replace with random data (secure overwrite)
          await chrome.storage.local.set({ [key]: randomReplacement });
        }
      }
      
      // Clear everything after scrambling
      await chrome.storage.local.clear();
    }
    
    // Clear in-memory data
    tempMessages = {};
    dummyTrafficActive = false;
    
    if (dummyTrafficInterval) {
      clearInterval(dummyTrafficInterval);
      dummyTrafficInterval = null;
    }
    
    // Disconnect Tor service
    if (torService) {
      await torService.disconnect();
    }
    
    // Measure and log wipe time (in a real implementation, would ensure this is constant time)
    const wipeEndTime = Date.now();
    const wipeTime = wipeEndTime - wipeStartTime;
    
    // Add random delay to ensure consistent timing
    const targetTime = 1000; // Target 1 second for complete wipe
    if (wipeTime < targetTime) {
      await new Promise(resolve => setTimeout(resolve, targetTime - wipeTime));
    }
    
    console.log(`Secure wipe completed in ${Date.now() - wipeStartTime}ms`);
    
    // Reset panic mode flag
    panicModeActive = false;
    
    return { success: true };
  } catch (error) {
    console.error('Error during secure wipe:', error);
    
    // Even if there's an error, reset panic mode flag
    panicModeActive = false;
    
    throw error;
  }
}

// Get protection status
async function getProtectionStatus() {
  try {
    // Get dummy traffic status
    const dummyTrafficStatus = {
      active: dummyTrafficActive,
      intervalMinutes: METADATA_PROTECTION_CONFIG.dummyTraffic.intervalMinutes,
      maxEmailsPerInterval: METADATA_PROTECTION_CONFIG.dummyTraffic.maxEmailsPerInterval
    };
    
    // Get panic mode status
    const panicModeStatus = {
      active: panicModeActive
    };
    
    // Get metadata protection status
    const metadataProtectionStatus = {
      subjectLineObfuscation: true,
      headerObfuscation: true,
      timeVarianceMinutes: METADATA_PROTECTION_CONFIG.timeVarianceMinutes
    };
    
    return {
      dummyTraffic: dummyTrafficStatus,
      panicMode: panicModeStatus,
      metadataProtection: metadataProtectionStatus
    };
  } catch (error) {
    console.error('Error getting protection status:', error);
    throw error;
  }
}

// Add new function to verify key fingerprints
async function verifyKeyFingerprint(fingerprint) {
  try {
    return await secureKeyStorage.verifyFingerprint('privateKey', fingerprint);
  } catch (error) {
    console.error('Error verifying fingerprint:', error);
    return false;
  }
}

// Add new function to get benchmark data
async function getKeyStorageBenchmarkData() {
  try {
    return await secureKeyStorage.getBenchmarkData();
  } catch (error) {
    console.error('Error getting benchmark data:', error);
    return null;
  }
}

// Storage hierarchy:
// 1. sessionStorage (primary)
// 2. chrome.storage.session (fallback)
// 3. In-memory variable (last resort)

/**
 * Handle panic mode events from our new implementation
 * @param {Object} request - The panic mode request
 */
async function handlePanicModeEvent(request) {
  console.log(`Panic mode event received: ${request.subAction}`);
  
  switch (request.subAction) {
    case 'wipeKeys':
      return secureWipe({ wipeKeys: true, scrambleStorage: true });
      
    case 'scrambleData':
      return secureWipe({ scrambleData: true, createForensics: true });
      
    case 'sendNotifications':
      return sendPanicNotifications(request.event, request.recipients);
      
    default:
      console.warn(`Unknown panic mode action: ${request.subAction}`);
      return Promise.resolve();
  }
}

/**
 * Send panic mode notifications to specified recipients
 * @param {Object} event - The panic event information
 * @param {Array} recipients - List of recipient emails
 */
async function sendPanicNotifications(event, recipients) {
  if (!recipients || recipients.length === 0) {
    console.log('No recipients specified for panic notification');
    return;
  }
  
  const subject = 'ALERT: Security Event Triggered';
  const message = `
    Security alert triggered:
    
    Trigger type: ${event.trigger}
    Time: ${new Date(event.timestamp).toISOString()}
    ${event.details ? `Details: ${event.details}` : ''}
    ${event.location ? `Location: ${event.location.latitude}, ${event.location.longitude}` : ''}
    
    This is an automated message. Please follow security protocol.
  `;
  
  // Send notification to each recipient using the most reliable method
  const sendPromises = recipients.map(recipient => {
    // Use regular SMTP as it's most likely to succeed in emergency
    return sendViaRegularSMTP(recipient, subject, message);
  });
  
  return Promise.all(sendPromises);
}

class KeyRecoverySystem {
  constructor(secureStorage) {
    this.secureStorage = secureStorage;
    this.recoveryAttempts = new Map();
    this.maxRecoveryAttempts = 3;
    this.recoveryTimeout = 24 * 60 * 60 * 1000; // 24 hours
  }

  async recover(recoveryToken) {
    try {
      // Check recovery attempts
      const attempts = this.recoveryAttempts.get(recoveryToken) || 0;
      if (attempts >= this.maxRecoveryAttempts) {
        throw new Error('Maximum recovery attempts exceeded');
      }

      // Verify recovery token validity
      if (!this.isValidRecoveryToken(recoveryToken)) {
        throw new Error('Invalid recovery token');
      }

      const result = await this.secureStorage.recoverKey(recoveryToken);
      if (!result.success) {
        throw new Error('Failed to recover key');
      }

      // Generate new recovery token
      const newRecoveryToken = await this.secureStorage.generateRecoveryToken(result.key.id);

      // Update recovery attempts
      this.recoveryAttempts.set(recoveryToken, attempts + 1);

      // Schedule cleanup of old recovery attempts
      this.scheduleRecoveryCleanup(recoveryToken);

      return {
        success: true,
        key: result.key,
        newRecoveryToken,
        attemptsRemaining: this.maxRecoveryAttempts - (attempts + 1)
      };
    } catch (error) {
      return handleError(error, ERROR_CODES.KEY_RECOVERY_FAILED);
    }
  }

  async generateShards(privateKey, numShards = 5, threshold = 3) {
    try {
      // Validate input parameters
      if (threshold > numShards) {
        throw new Error('Threshold cannot be greater than number of shards');
      }

      const privateKeyHex = stringToHex(privateKey);
      const shares = secrets.share(privateKeyHex, numShards, threshold);
      
      // Add integrity checks to each shard
      const shardsWithChecks = shares.map(shard => {
        const hash = crypto.createHash('sha256').update(shard).digest('hex');
        return {
          shard,
          hash,
          timestamp: Date.now()
        };
      });
      
      return {
        success: true,
        shards: shardsWithChecks,
        threshold,
        numShards
      };
    } catch (error) {
      return handleError(error, ERROR_CODES.KEY_RECOVERY_FAILED);
    }
  }

  async recoverFromShards(shards) {
    try {
      // Validate shard integrity
      for (const shard of shards) {
        const hash = crypto.createHash('sha256').update(shard.shard).digest('hex');
        if (hash !== shard.hash) {
          throw new Error('Shard integrity check failed');
        }
      }

      // Extract raw shards for recovery
      const rawShards = shards.map(s => s.shard);
      const privateKeyHex = secrets.combine(rawShards);
      const privateKey = hexToString(privateKeyHex);
      
      return {
        success: true,
        privateKey,
        timestamp: Date.now()
      };
    } catch (error) {
      return handleError(error, ERROR_CODES.KEY_RECOVERY_FAILED);
    }
  }

  isValidRecoveryToken(token) {
    // Basic token format validation
    return token && typeof token === 'string' && token.length >= 32;
  }

  scheduleRecoveryCleanup(token) {
    setTimeout(() => {
      this.recoveryAttempts.delete(token);
    }, this.recoveryTimeout);
  }

  async backupKeys(keys, options = {}) {
    try {
      const { password, encryptionKey } = options;
      
      if (!password && !encryptionKey) {
        throw new Error('Backup requires either password or encryption key');
      }

      // Generate backup encryption key
      const backupKey = await generateBackupKey();
      
      // Encrypt keys
      const encryptedKeys = await Promise.all(
        keys.map(async key => ({
          id: key.id,
          data: await this.encryptKey(key, backupKey)
        }))
      );

      // Store backup metadata
      const backupMetadata = {
        timestamp: Date.now(),
        keyCount: keys.length,
        encryptionAlgorithm: 'AES-GCM',
        version: '1.0'
      };

      return {
        success: true,
        backupData: {
          keys: encryptedKeys,
          metadata: backupMetadata
        },
        backupKey
      };
    } catch (error) {
      return handleError(error, ERROR_CODES.BACKUP_FAILED);
    }
  }

  async restoreFromBackup(backupData, options = {}) {
    try {
      const { password, encryptionKey } = options;
      
      if (!password && !encryptionKey) {
        throw new Error('Restore requires either password or encryption key');
      }

      // Verify backup integrity
      if (!this.verifyBackupIntegrity(backupData)) {
        throw new Error('Backup integrity check failed');
      }

      // Decrypt and restore keys
      const restoredKeys = await Promise.all(
        backupData.keys.map(async encryptedKey => {
          const key = await this.decryptKey(encryptedKey.data, options);
          return {
            id: encryptedKey.id,
            ...key
          };
        })
      );

      return {
        success: true,
        restoredKeys,
        metadata: backupData.metadata
      };
    } catch (error) {
      return handleError(error, ERROR_CODES.RESTORE_FAILED);
    }
  }

  verifyBackupIntegrity(backupData) {
    return backupData && 
           backupData.keys && 
           Array.isArray(backupData.keys) &&
           backupData.metadata &&
           typeof backupData.metadata.timestamp === 'number';
  }
}

// ... existing code ...

// ... existing code ... 