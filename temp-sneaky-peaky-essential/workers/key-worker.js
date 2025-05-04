/**
 * Secure Key Worker
 * 
 * This Web Worker handles all cryptographic operations in an isolated context,
 * protecting sensitive key material from the main thread and other scripts.
 * 
 * Security features:
 * - Uses window.crypto.getRandomValues for cryptographically secure random values
 * - Stores keys in ArrayBuffer with automatic zeroization after expiration
 * - Implements constant-time string comparison for fingerprint verification
 * - Uses Uint32Array for key material instead of strings
 * - Implements memory wipe functions using crypto.subtle.zeroFill
 */

// Key storage with automatic expiration
const keyStore = new Map();

// Benchmark data for memory wipe operations
const benchmarkData = {
  wipeOperations: 0,
  totalTime: 0,
  lastOperationTime: 0
};

/**
 * Generates a cryptographically secure random ID
 * @returns {string} A random ID string
 */
function generateRandomId() {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Converts a string to a Uint32Array for secure storage
 * @param {string} str - The string to convert
 * @returns {Uint32Array} The converted array
 */
function stringToUint32Array(str) {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(str);
  const uint32Array = new Uint32Array(Math.ceil(bytes.length / 4));
  
  for (let i = 0; i < bytes.length; i++) {
    const byteIndex = Math.floor(i / 4);
    const byteOffset = i % 4;
    uint32Array[byteIndex] |= bytes[i] << (byteOffset * 8);
  }
  
  return uint32Array;
}

/**
 * Converts a Uint32Array back to a string
 * @param {Uint32Array} array - The array to convert
 * @returns {string} The converted string
 */
function uint32ArrayToString(array) {
  const bytes = new Uint8Array(array.length * 4);
  
  for (let i = 0; i < array.length; i++) {
    bytes[i * 4] = array[i] & 0xFF;
    bytes[i * 4 + 1] = (array[i] >> 8) & 0xFF;
    bytes[i * 4 + 2] = (array[i] >> 16) & 0xFF;
    bytes[i * 4 + 3] = (array[i] >> 24) & 0xFF;
  }
  
  const decoder = new TextDecoder();
  return decoder.decode(bytes);
}

/**
 * Securely wipes a Uint32Array by filling it with zeros
 * @param {Uint32Array} array - The array to wipe
 */
function secureWipe(array) {
  const startTime = performance.now();
  
  // Fill with zeros
  array.fill(0);
  
  // Use crypto.subtle.zeroFill if available
  if (crypto.subtle && crypto.subtle.zeroFill) {
    crypto.subtle.zeroFill(array);
  }
  
  // Record benchmark data
  const endTime = performance.now();
  benchmarkData.wipeOperations++;
  benchmarkData.totalTime += (endTime - startTime);
  benchmarkData.lastOperationTime = endTime - startTime;
}

/**
 * Stores a key with automatic expiration
 * @param {string} id - The key ID
 * @param {string} key - The key material
 * @param {number} expirationMs - Expiration time in milliseconds
 * @returns {string} The key ID
 */
function storeKey(key, expirationMs = 5 * 60 * 1000) { // Default 5 minutes
  const id = generateRandomId();
  const keyArray = stringToUint32Array(key);
  
  keyStore.set(id, {
    keyArray,
    expiresAt: Date.now() + expirationMs
  });
  
  // Schedule automatic cleanup
  setTimeout(() => {
    const stored = keyStore.get(id);
    if (stored) {
      secureWipe(stored.keyArray);
      keyStore.delete(id);
    }
  }, expirationMs);
  
  return id;
}

/**
 * Retrieves a key by ID
 * @param {string} id - The key ID
 * @returns {string|null} The key material or null if not found/expired
 */
function getKey(id) {
  const stored = keyStore.get(id);
  
  if (!stored) {
    return null;
  }
  
  if (Date.now() > stored.expiresAt) {
    secureWipe(stored.keyArray);
    keyStore.delete(id);
    return null;
  }
  
  // Create a copy to avoid modifying the original
  const keyCopy = new Uint32Array(stored.keyArray);
  return uint32ArrayToString(keyCopy);
}

/**
 * Deletes a key by ID
 * @param {string} id - The key ID
 * @returns {boolean} True if the key was deleted, false if not found
 */
function deleteKey(id) {
  const stored = keyStore.get(id);
  
  if (!stored) {
    return false;
  }
  
  secureWipe(stored.keyArray);
  keyStore.delete(id);
  return true;
}

/**
 * Performs a constant-time string comparison
 * @param {string} a - First string
 * @param {string} b - Second string
 * @returns {boolean} True if strings are equal, false otherwise
 */
function constantTimeCompare(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  
  return result === 0;
}

/**
 * Verifies a key fingerprint
 * @param {string} id - The key ID
 * @param {string} fingerprint - The fingerprint to verify
 * @returns {boolean} True if the fingerprint matches, false otherwise
 */
function verifyFingerprint(id, fingerprint) {
  const key = getKey(id);
  if (!key) {
    return false;
  }
  
  // In a real implementation, you would compute the actual fingerprint
  // For this example, we'll use a simple hash
  const computedFingerprint = Array.from(new Uint8Array(
    crypto.subtle.digestSync('SHA-256', new TextEncoder().encode(key))
  )).map(b => b.toString(16).padStart(2, '0')).join('');
  
  return constantTimeCompare(computedFingerprint, fingerprint);
}

/**
 * Gets benchmark data for memory wipe operations
 * @returns {Object} Benchmark data
 */
function getBenchmarkData() {
  return {
    ...benchmarkData,
    averageTime: benchmarkData.wipeOperations > 0 
      ? benchmarkData.totalTime / benchmarkData.wipeOperations 
      : 0
  };
}

// Listen for messages from the main thread
self.addEventListener('message', (event) => {
  const { action, data } = event.data;
  
  switch (action) {
    case 'storeKey':
      try {
        const id = storeKey(data.key, data.expirationMs);
        self.postMessage({ success: true, id });
      } catch (error) {
        self.postMessage({ success: false, error: error.message });
      }
      break;
      
    case 'getKey':
      try {
        const key = getKey(data.id);
        if (key) {
          self.postMessage({ success: true, key });
        } else {
          self.postMessage({ success: false, error: 'Key not found or expired' });
        }
      } catch (error) {
        self.postMessage({ success: false, error: error.message });
      }
      break;
      
    case 'deleteKey':
      try {
        const success = deleteKey(data.id);
        self.postMessage({ success, error: success ? null : 'Key not found' });
      } catch (error) {
        self.postMessage({ success: false, error: error.message });
      }
      break;
      
    case 'verifyFingerprint':
      try {
        const isValid = verifyFingerprint(data.id, data.fingerprint);
        self.postMessage({ success: true, isValid });
      } catch (error) {
        self.postMessage({ success: false, error: error.message });
      }
      break;
      
    case 'getBenchmarkData':
      try {
        const benchmark = getBenchmarkData();
        self.postMessage({ success: true, benchmark });
      } catch (error) {
        self.postMessage({ success: false, error: error.message });
      }
      break;
      
    default:
      self.postMessage({ success: false, error: 'Unknown action' });
  }
}); 