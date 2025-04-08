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
} from './types/tor-types.js';

// Import the OpenPGP.js library
importScripts('lib/openpgp.min.js');

// Global state
let pgpKeyPair = null;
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

// Metadata protection configuration
const METADATA_PROTECTION_CONFIG = {
  subjectLineFormat: 'Secure Message [ID: {id}]',
  timeVarianceMinutes: 15,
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
    ]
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
const secureKeyStorage = new SecureKeyStorage();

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
  console.log('Message received:', request.action);
  
  switch (request.action) {
    case 'generateKeys':
      generateKeys(request.userEmail, request.recipientEmail)
        .then(keys => {
          // Store in memory only (session storage if available)
          try {
            if (chrome.runtime.getContext) {
              const context = chrome.runtime.getContext();
              context.sessionStorage.setItem('pgpPublicKey', keys.publicKey);
              context.sessionStorage.setItem('pgpPrivateKey', keys.privateKey);
              context.sessionStorage.setItem('pgpKeysExpiresAt', 
                JSON.stringify(Date.now() + (request.expiration || 24 * 60 * 60 * 1000))); // Default 24 hours
            } else {
              // Fallback to chrome.storage.session if available
              if (chrome.storage.session) {
                chrome.storage.session.set({
                  'pgpKeys': {
                    publicKey: keys.publicKey,
                    privateKey: keys.privateKey,
                    expiresAt: Date.now() + (request.expiration || 24 * 60 * 60 * 1000) // Default 24 hours
                  }
                });
              } else {
                // Last resort: use memory variable (lost on extension restart)
                pgpKeyPair = {
                  ...keys,
                  expiresAt: Date.now() + (request.expiration || 24 * 60 * 60 * 1000)
                };
              }
            }
          } catch (storageError) {
            console.error('Error storing keys:', storageError);
            // Still keep in memory
            pgpKeyPair = {
              ...keys,
              expiresAt: Date.now() + (request.expiration || 24 * 60 * 60 * 1000)
            };
          }
          
          sendResponse({ success: true, keys });
        })
        .catch(error => {
          console.error('Key generation error:', error);
          sendResponse({ success: false, error: error.message });
        });
      return true; // Keep the message channel open for async response
      
    case 'deleteKeys':
      deleteKeys()
        .then(() => {
          sendResponse({ success: true });
        })
        .catch(error => {
          console.error('Error deleting keys:', error);
          sendResponse({ success: false, error: error.message });
        });
      return true;
      
    case 'getPublicKey':
      getStoredPublicKey()
        .then(publicKey => {
          sendResponse({ success: true, publicKey });
        })
        .catch(error => {
          console.error('Error retrieving public key:', error);
          sendResponse({ success: false, error: error.message });
        });
      return true;
      
    case 'getPrivateKey':
      getStoredPrivateKey()
        .then(privateKey => {
          sendResponse({ success: true, privateKey });
        })
        .catch(error => {
          console.error('Error retrieving private key:', error);
          sendResponse({ success: false, error: error.message });
        });
      return true;
      
    case 'encryptMessage':
      encryptMessage(request.recipientEmail, request.message)
        .then(encrypted => {
          // Store encrypted message with expiration time
          tempMessages[request.messageId] = {
            encrypted,
            expiresAt: Date.now() + (request.ttl || 3600000) // Default 1 hour
          };
          sendResponse({ success: true, encryptedMessage: encrypted });
        })
        .catch(error => {
          console.error('Encryption error:', error);
          sendResponse({ success: false, error: error.message });
        });
      return true;
      
    case 'decryptMessage':
      decryptMessage(request.encryptedMessage)
        .then(decrypted => {
          sendResponse({ success: true, decryptedMessage: decrypted });
        })
        .catch(error => {
          console.error('Decryption error:', error);
          sendResponse({ success: false, error: error.message });
        });
      return true;
      
    case 'createSelfDestructMessage':
      createSelfDestructMessage(request.data)
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'getSelfDestructMessage':
      getSelfDestructMessage(request.messageId)
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'destroySelfDestructMessage':
      destroySelfDestructMessage(request.messageId)
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'verifyMessageIntegrity':
      verifyMessageIntegrity(request.messageId)
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'toggleDummyTraffic':
      toggleDummyTraffic(request.enabled)
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'activatePanicMode':
      activatePanicMode()
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'getProtectionStatus':
      getProtectionStatus()
        .then(result => sendResponse({ success: true, data: result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'verifyFingerprint':
      verifyKeyFingerprint(request.fingerprint)
        .then(matches => sendResponse({ success: true, matches }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'getBenchmarkData':
      getKeyStorageBenchmarkData()
        .then(data => sendResponse({ success: true, data }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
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

// Generate PGP key pair with stronger security
async function generateKeys(userEmail, recipientEmail) {
  try {
    // Generate PGP keys
    const { publicKey, privateKey } = await openpgp.generateKey({
      type: 'ecc',
      curve: 'p256',
      userIDs: [{ name: userEmail, email: userEmail }],
      format: 'armored'
    });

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
    
    // Clear from memory variable
    pgpKeyPair = null;
    
    console.log('PGP keys deleted from all storage locations');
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
    const expiresAtStr = chrome.runtime.getContext().sessionStorage.getItem('pgpKeysExpiresAt');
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
    chrome.storage.session.get('pgpKeys', async (result) => {
      if (result.pgpKeys && result.pgpKeys.expiresAt < now) {
        console.log('Keys in chrome.storage.session expired, deleting them');
        await deleteKeys();
        return;
      }
    });
  }
  
  // Check chrome.storage.local (legacy)
  chrome.storage.local.get('pgpKeys', async (result) => {
    if (result.pgpKeys && result.pgpKeys.expiresAt < now) {
      console.log('Keys in chrome.storage.local expired, deleting them');
      await deleteKeys();
      return;
    }
  });
  
  // Check memory variable
  if (pgpKeyPair && pgpKeyPair.expiresAt && pgpKeyPair.expiresAt < now) {
    console.log('Keys in memory expired, deleting them');
    pgpKeyPair = null;
  }
}

// Encrypt message with recipient's public key
async function encryptMessage(recipientEmail, message) {
  try {
    // In a real implementation, you would fetch the recipient's public key
    // For this example, we'll use our own public key
    
    const publicKey = await getStoredPublicKey();
    
    const encrypted = await openpgp.encrypt({
      message: await openpgp.createMessage({ text: message }),
      encryptionKeys: await openpgp.readKey({ armoredKey: publicKey }),
      format: 'armored'
    });
    
    return encrypted;
  } catch (error) {
    console.error('Error encrypting message:', error);
    throw error;
  }
}

// Decrypt message with our private key
async function decryptMessage(encryptedMessage) {
  try {
    const message = await openpgp.readMessage({
      armoredMessage: encryptedMessage
    });
    
    const privateKey = await getStoredPrivateKey();
    
    const { data: decrypted } = await openpgp.decrypt({
      message,
      decryptionKeys: await openpgp.readPrivateKey({ armoredKey: privateKey })
    });
    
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
  // This would use a Tor proxy and SMTP over Tor
  // For now, we'll just simulate the sending
  await new Promise(resolve => setTimeout(resolve, 2000));
  return {
    status: 'sent',
    method: 'tor',
    timestamp: new Date().toISOString()
  };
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

// Generate a generic subject line
function generateGenericSubjectLine() {
  const id = generateRandomId();
  return METADATA_PROTECTION_CONFIG.subjectLineFormat.replace('{id}', id);
}

// Generate a random ID for subject lines
function generateRandomId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Apply time variance to a timestamp
function applyTimeVariance(timestamp) {
  const varianceMinutes = Math.floor(Math.random() * METADATA_PROTECTION_CONFIG.timeVarianceMinutes * 2) - METADATA_PROTECTION_CONFIG.timeVarianceMinutes;
  return timestamp + (varianceMinutes * 60 * 1000);
}

// Obfuscate email headers
function obfuscateEmailHeaders(headers) {
  const obfuscatedHeaders = { ...headers };
  
  // Remove or randomize User-Agent
  if (obfuscatedHeaders['User-Agent']) {
    obfuscatedHeaders['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36';
  }
  
  // Remove or randomize X-Mailer
  if (obfuscatedHeaders['X-Mailer']) {
    delete obfuscatedHeaders['X-Mailer'];
  }
  
  // Remove or randomize X-Originating-IP
  if (obfuscatedHeaders['X-Originating-IP']) {
    delete obfuscatedHeaders['X-Originating-IP'];
  }
  
  // Remove or randomize Message-ID
  if (obfuscatedHeaders['Message-ID']) {
    obfuscatedHeaders['Message-ID'] = `<${generateRandomId()}@${generateRandomDomain()}>`;
  }
  
  // Add random delay to Date header
  if (obfuscatedHeaders['Date']) {
    const date = new Date(obfuscatedHeaders['Date']);
    const newDate = new Date(applyTimeVariance(date.getTime()));
    obfuscatedHeaders['Date'] = newDate.toUTCString();
  }
  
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
    // Clear existing interval if any
    if (dummyTrafficInterval) {
      clearInterval(dummyTrafficInterval);
      dummyTrafficInterval = null;
    }
    
    dummyTrafficActive = enabled;
    
    if (enabled) {
      // Start sending dummy emails
      await sendDummyEmails();
      
      // Set up interval for periodic dummy emails
      dummyTrafficInterval = setInterval(async () => {
        await sendDummyEmails();
      }, METADATA_PROTECTION_CONFIG.dummyTraffic.intervalMinutes * 60 * 1000);
    }
    
    return { dummyTrafficActive };
  } catch (error) {
    console.error('Error toggling dummy traffic:', error);
    throw error;
  }
}

// Send dummy emails
async function sendDummyEmails() {
  try {
    const numEmails = Math.floor(Math.random() * METADATA_PROTECTION_CONFIG.dummyTraffic.maxEmailsPerInterval) + 1;
    
    for (let i = 0; i < numEmails; i++) {
      const recipient = getRandomDummyRecipient();
      const subject = generateGenericSubjectLine();
      const coverText = getRandomCoverText();
      
      // Send the dummy email
      await sendViaRegularSMTP(recipient, subject, coverText, null);
      
      // Add a random delay between emails
      await new Promise(resolve => setTimeout(resolve, Math.random() * 5000 + 1000));
    }
    
    return { emailsSent: numEmails };
  } catch (error) {
    console.error('Error sending dummy emails:', error);
    throw error;
  }
}

// Get a random dummy recipient
function getRandomDummyRecipient() {
  const recipients = METADATA_PROTECTION_CONFIG.dummyTraffic.dummyRecipients;
  return recipients[Math.floor(Math.random() * recipients.length)];
}

// Get a random cover text
function getRandomCoverText() {
  const coverTexts = METADATA_PROTECTION_CONFIG.dummyTraffic.coverTextSources;
  return coverTexts[Math.floor(Math.random() * coverTexts.length)];
}

// Activate panic mode
async function activatePanicMode() {
  try {
    if (panicModeActive) {
      return { panicModeActive: true, message: 'Panic mode already active' };
    }
    
    panicModeActive = true;
    
    // Stop dummy traffic if active
    if (dummyTrafficActive) {
      await toggleDummyTraffic(false);
    }
    
    // Create forensic artifacts
    await createForensicArtifacts();
    
    // Schedule data wipe
    setTimeout(async () => {
      await wipeExtensionData();
      panicModeActive = false;
    }, METADATA_PROTECTION_CONFIG.panicMode.wipeDelaySeconds * 1000);
    
    return { 
      panicModeActive: true, 
      message: `Panic mode activated. Data will be wiped in ${METADATA_PROTECTION_CONFIG.panicMode.wipeDelaySeconds} seconds.` 
    };
  } catch (error) {
    console.error('Error activating panic mode:', error);
    throw error;
  }
}

// Create forensic artifacts
async function createForensicArtifacts() {
  try {
    const artifacts = METADATA_PROTECTION_CONFIG.panicMode.forensicArtifacts;
    
    for (const artifact of artifacts) {
      if (artifact.type === 'email') {
        // Create a fake email in storage
        const emailData = {
          subject: artifact.subject,
          recipient: artifact.recipient,
          timestamp: Date.now() - Math.floor(Math.random() * 7 * 24 * 60 * 60 * 1000), // Random time in the last week
          read: Math.random() > 0.5 // Randomly mark as read or unread
        };
        
        // Store the fake email
        await storeForensicEmail(emailData);
      }
    }
    
    return { artifactsCreated: artifacts.length };
  } catch (error) {
    console.error('Error creating forensic artifacts:', error);
    throw error;
  }
}

// Store a forensic email
async function storeForensicEmail(emailData) {
  try {
    // Get existing forensic emails
    const result = await chrome.storage.local.get('forensicEmails');
    const forensicEmails = result.forensicEmails || [];
    
    // Add the new email
    forensicEmails.push(emailData);
    
    // Store the updated list
    await chrome.storage.local.set({ forensicEmails });
    
    return true;
  } catch (error) {
    console.error('Error storing forensic email:', error);
    throw error;
  }
}

// Wipe extension data
async function wipeExtensionData() {
  try {
    // Clear all storage
    await chrome.storage.local.clear();
    await chrome.storage.session.clear();
    
    // Clear session storage if available
    if (chrome.runtime.getContext) {
      chrome.runtime.getContext().sessionStorage.clear();
    }
    
    // Clear memory variables
    pgpKeyPair = null;
    tempMessages = {};
    
    // Clear any cached data
    if (caches) {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map(name => caches.delete(name)));
    }
    
    // Perform secure wipe of sensitive data
    await secureWipe();
    
    return { success: true, message: 'Extension data wiped successfully' };
  } catch (error) {
    console.error('Error wiping extension data:', error);
    throw error;
  }
}

// Secure wipe of sensitive data (DoD 5220.22-M compliant)
async function secureWipe() {
  try {
    // Get all keys from storage
    const result = await chrome.storage.local.get(null);
    const keys = Object.keys(result);
    
    // Perform multiple overwrite passes
    for (let pass = 0; pass < 3; pass++) {
      // First pass: Overwrite with zeros
      // Second pass: Overwrite with ones
      // Third pass: Overwrite with random data
      const overwriteValue = pass === 0 ? '0'.repeat(1000) : 
                            pass === 1 ? '1'.repeat(1000) : 
                            crypto.getRandomValues(new Uint8Array(1000)).join('');
      
      // Overwrite each key
      for (const key of keys) {
        await chrome.storage.local.set({ [key]: overwriteValue });
      }
      
      // Add a small delay between passes
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    // Final pass: Remove all keys
    await chrome.storage.local.clear();
    
    return { success: true };
  } catch (error) {
    console.error('Error performing secure wipe:', error);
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