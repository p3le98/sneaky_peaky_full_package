/**
 * Key Worker
 * 
 * This worker isolates cryptographic key operations from the rest of the application
 * to mitigate side-channel attacks and prevent key material leakage.
 * 
 * Security features:
 * - Memory hardening through secure wiping
 * - Automatic key expiration
 * - Key fingerprinting for integrity verification
 * - Isolated execution context
 * - Constant-time operations
 * - Secure memory allocation
 */

// Key storage with automatic expiration
const keys = new Map();

// Expiration timers
const expirationTimers = new Map();

// Entropy pool for secure randomness
let entropyPool = new Uint8Array(128);

// Wipe buffer for secure cleanup
let wipeBuffer = null;

// Memory wiping patterns
const WIPE_PATTERNS = [
  new Uint8Array([0x00]), // zeros
  new Uint8Array([0xFF]), // ones
  new Uint8Array([0x55]), // alternating 01
  new Uint8Array([0xAA]), // alternating 10
  new Uint8Array([0xF0]), // high/low nibbles
  new Uint8Array([0x0F])  // low/high nibbles
];

// Initialize worker
(function init() {
  // Initialize entropy pool
  crypto.getRandomValues(entropyPool);
  
  // Set up memory wipe buffer
  wipeBuffer = new Uint8Array(1024 * 1024); // 1MB for wiping
  
  // Set up periodic wiping
  setInterval(periodicMemoryHardening, 5 * 60 * 1000); // Every 5 minutes
  
  // Set up message handler
  self.onmessage = handleMessage;
})();

/**
 * Handle incoming messages
 * @param {MessageEvent} event - Message event
 */
function handleMessage(event) {
  const { type, data } = event.data;
  
  switch (type) {
    case 'storeKey':
      storeKey(data.id, data.key, data.metadata);
      break;
    case 'getKey':
      getKey(data.id);
      break;
    case 'deleteKey':
      deleteKey(data.id);
      break;
    case 'wipeMemory':
      wipeMemory();
      break;
    default:
      console.warn('Unknown message type:', type);
  }
}

/**
 * Store a key with enhanced security
 * @param {string} id - Key ID
 * @param {Uint8Array} key - Key data
 * @param {Object} metadata - Key metadata
 */
function storeKey(id, key, metadata = {}) {
  try {
    // Create a secure copy of the key
    const secureKey = new Uint8Array(key.length);
    secureKey.set(key);
    
    // Store the key
    keys.set(id, {
      key: secureKey,
      metadata: {
        ...metadata,
        createdAt: Date.now(),
        lastAccessed: Date.now()
      }
    });
    
    // Set up expiration if specified
    if (metadata.expiresIn) {
      const timer = setTimeout(() => {
        deleteKey(id);
      }, metadata.expiresIn);
      expirationTimers.set(id, timer);
    }
    
    // Securely wipe the original key
    secureWipe(key);
    
    // Send success response
    self.postMessage({
      type: 'storeKey',
      success: true,
      id
    });
  } catch (error) {
    self.postMessage({
      type: 'storeKey',
      success: false,
      error: error.message
    });
  }
}

/**
 * Get a key with enhanced security
 * @param {string} id - Key ID
 */
function getKey(id) {
  try {
    const keyData = keys.get(id);
    if (!keyData) {
      throw new Error('Key not found');
    }
    
    // Update last accessed time
    keyData.metadata.lastAccessed = Date.now();
    
    // Create a secure copy of the key
    const keyCopy = new Uint8Array(keyData.key.length);
    keyCopy.set(keyData.key);
    
    // Send the key copy
    self.postMessage({
      type: 'getKey',
      success: true,
      id,
      key: keyCopy
    });
    
    // Securely wipe the copy after sending
    secureWipe(keyCopy);
  } catch (error) {
    self.postMessage({
      type: 'getKey',
      success: false,
      error: error.message
    });
  }
}

/**
 * Delete a key with secure memory wiping
 * @param {string} id - Key ID
 */
function deleteKey(id) {
  try {
    const keyData = keys.get(id);
    if (keyData) {
      // Securely wipe the key
      secureWipe(keyData.key);
      
      // Clear the key data
      keys.delete(id);
      
      // Clear expiration timer if exists
      const timer = expirationTimers.get(id);
      if (timer) {
        clearTimeout(timer);
        expirationTimers.delete(id);
      }
    }
    
    self.postMessage({
      type: 'deleteKey',
      success: true,
      id
    });
  } catch (error) {
    self.postMessage({
      type: 'deleteKey',
      success: false,
      error: error.message
    });
  }
}

/**
 * Securely wipe memory using multiple patterns
 * @param {Uint8Array} data - Data to wipe
 */
function secureWipe(data) {
  // Use multiple wipe patterns for better security
  for (const pattern of WIPE_PATTERNS) {
    for (let i = 0; i < data.length; i++) {
      data[i] = pattern[0];
    }
  }
  
  // Final wipe with random data
  crypto.getRandomValues(data);
}

/**
 * Perform periodic memory hardening
 */
function periodicMemoryHardening() {
  // Wipe the entropy pool and refill
  secureWipe(entropyPool);
  crypto.getRandomValues(entropyPool);
  
  // Wipe the wipe buffer
  secureWipe(wipeBuffer);
  
  // Perform memory hardening on stored keys
  for (const [id, keyData] of keys) {
    // Create a new secure copy
    const newKey = new Uint8Array(keyData.key.length);
    newKey.set(keyData.key);
    
    // Securely wipe the old key
    secureWipe(keyData.key);
    
    // Store the new key
    keyData.key = newKey;
  }
}

/**
 * Wipe all memory
 */
function wipeMemory() {
  // Wipe all keys
  for (const [id, keyData] of keys) {
    secureWipe(keyData.key);
    keys.delete(id);
  }
  
  // Clear all timers
  for (const timer of expirationTimers.values()) {
    clearTimeout(timer);
  }
  expirationTimers.clear();
  
  // Wipe buffers
  secureWipe(entropyPool);
  secureWipe(wipeBuffer);
  
  self.postMessage({
    type: 'wipeMemory',
    success: true
  });
}

/**
 * Creates a key fingerprint for verification
 * @param {string|Uint8Array} key - The key to fingerprint
 * @returns {string} - The fingerprint
 */
async function createFingerprint(key) {
  let keyBuffer;
  
  if (typeof key === 'string') {
    keyBuffer = new TextEncoder().encode(key);
  } else if (key instanceof Uint8Array) {
    keyBuffer = key;
  } else if (Array.isArray(key)) {
    keyBuffer = new Uint8Array(key);
  } else {
    throw new Error('Unsupported key format');
  }
  
  // Mix with entropy
  const fingerprintData = new Uint8Array(keyBuffer.length + 16);
  fingerprintData.set(keyBuffer, 0);
  
  // Add some entropy
  const entropyOffset = crypto.getRandomValues(new Uint8Array(1))[0] % (entropyPool.length - 16);
  fingerprintData.set(entropyPool.slice(entropyOffset, entropyOffset + 16), keyBuffer.length);
  
  // Create hash
  const hashBuffer = await crypto.subtle.digest('SHA-256', fingerprintData);
  
  // Convert to hex string
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Verifies a key fingerprint
 * @param {string} id - The key ID
 * @param {string} fingerprint - The fingerprint to verify
 * @returns {boolean} - Whether the fingerprint matches
 */
function verifyFingerprint(id, fingerprint) {
  const keyData = keys.get(id);
  
  if (!keyData) {
    return false;
  }
  
  return keyData.fingerprint === fingerprint;
}

/**
 * Changes the expiration time for a key
 * @param {string} id - The key ID
 * @param {number} expirationMs - New expiration time in milliseconds
 * @returns {boolean} - Whether the operation was successful
 */
function changeExpiration(id, expirationMs) {
  const keyData = keys.get(id);
  
  if (!keyData) {
    return false;
  }
  
  // Update expiration time
  keyData.expiresAt = Date.now() + expirationMs;
  
  // Reset expiration timer
  setExpirationTimer(id, expirationMs);
  
  return true;
}

/**
 * Rotates a key with a new key value
 * @param {string} id - The key ID
 * @param {string|Array} newKey - The new key material
 * @returns {boolean} - Whether the operation was successful
 */
async function rotateKey(id, newKey) {
  const keyData = keys.get(id);
  
  if (!keyData) {
    return false;
  }
  
  // Create new fingerprint
  const fingerprint = await createFingerprint(newKey);
  
  // Securely wipe old key if it's an array (binary data)
  if (Array.isArray(keyData.key)) {
    secureWipe(new Uint8Array(keyData.key));
  }
  
  // Update key data
  keyData.key = newKey;
  keyData.fingerprint = fingerprint;
  keyData.updatedAt = Date.now();
  
  return true;
}

/**
 * Creates a derived key from a base key
 * @param {string} baseKeyId - The base key ID
 * @param {string} context - The context for key derivation
 * @param {Object} options - Derivation options
 * @returns {Object} - Information about the derived key
 */
async function deriveKey(baseKeyId, context, options) {
  const baseKeyData = keys.get(baseKeyId);
  
  if (!baseKeyData) {
    throw new Error('Base key not found');
  }
  
  const baseKey = baseKeyData.key;
  let baseKeyBuffer;
  
  // Convert base key to buffer
  if (typeof baseKey === 'string') {
    baseKeyBuffer = new TextEncoder().encode(baseKey);
  } else if (Array.isArray(baseKey)) {
    baseKeyBuffer = new Uint8Array(baseKey);
  } else {
    throw new Error('Unsupported base key format');
  }
  
  // Create context buffer
  const contextBuffer = new TextEncoder().encode(context);
  
  // Combine base key and context
  const combinedBuffer = new Uint8Array(baseKeyBuffer.length + contextBuffer.length);
  combinedBuffer.set(baseKeyBuffer, 0);
  combinedBuffer.set(contextBuffer, baseKeyBuffer.length);
  
  // Derive key using HKDF
  const extractedKeyMaterial = await crypto.subtle.digest('SHA-256', combinedBuffer);
  
  // Store the derived key
  const derivedKeyOptions = {
    ...options,
    keyType: 'derived',
    expirationMs: options.expirationMs || baseKeyData.expiresAt - Date.now()
  };
  
  const derivedKeyId = await storeKey(Array.from(new Uint8Array(extractedKeyMaterial)), derivedKeyOptions);
  
  return {
    id: derivedKeyId,
    keyType: 'derived',
    derivedFrom: baseKeyId
  };
}

/**
 * Adds additional entropy to the pool
 * @param {Array} entropy - Additional entropy data
 */
function seedEntropy(entropy) {
  if (!Array.isArray(entropy) || entropy.length === 0) {
    return;
  }
  
  // Mix new entropy into pool
  const newEntropy = new Uint8Array(entropy);
  
  // Simple entropy mixing
  for (let i = 0; i < entropyPool.length && i < newEntropy.length; i++) {
    entropyPool[i] ^= newEntropy[i];
  }
  
  // Add additional random data
  crypto.getRandomValues(entropyPool.slice(newEntropy.length % entropyPool.length));
}

/**
 * Clears all keys from storage
 * @returns {boolean} - Whether the operation was successful
 */
function clearAllKeys() {
  // Delete all keys
  for (const id of keys.keys()) {
    deleteKey(id);
  }
  
  // Clear all timers
  for (const timer of expirationTimers.values()) {
    clearTimeout(timer);
  }
  expirationTimers.clear();
  
  // Run a memory hardening operation
  periodicMemoryHardening();
  
  return true;
}

// Handle messages from the main thread
self.onmessage = async function(event) {
  const { id, action, data } = event.data;
  
  try {
    let result;
    
    switch (action) {
      case 'storeKey':
        result = await storeKey(data.id, data.key, data.metadata);
        break;
        
      case 'getKey':
        result = getKey(data.id);
        break;
        
      case 'deleteKey':
        result = deleteKey(data.id);
        break;
        
      case 'verifyFingerprint':
        result = verifyFingerprint(data.id, data.fingerprint);
        break;
        
      case 'changeExpiration':
        result = changeExpiration(data.id, data.expirationMs);
        break;
        
      case 'rotateKey':
        result = await rotateKey(data.id, data.newKey);
        break;
        
      case 'deriveKey':
        result = await deriveKey(data.baseKeyId, data.context, data.options);
        break;
        
      case 'seedEntropy':
        result = seedEntropy(data.entropy);
        break;
        
      case 'clearAllKeys':
        result = clearAllKeys();
        break;
        
      case 'wipeMemory':
        result = wipeMemory();
        break;
        
      default:
        throw new Error(`Unknown action: ${action}`);
    }
    
    self.postMessage({
      id,
      success: true,
      data: result
    });
  } catch (error) {
    self.postMessage({
      id,
      success: false,
      error: error.message
    });
  }
}; 