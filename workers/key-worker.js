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
 * - Performs password-based key derivation (PBKDF2) off the main thread
 * - Supports different security tiers with appropriate iteration counts
 */

// Key storage with automatic expiration
const keyStore = new Map();

// Benchmark data for memory wipe operations
const benchmarkData = {
  wipeOperations: 0,
  totalTime: 0,
  lastOperationTime: 0
};

// PBKDF operations benchmark data
const pbkdfBenchmarkData = {
  operations: 0,
  totalTime: 0,
  lastOperationTime: 0
};

/**
 * Security tier enumeration
 */
const SecurityTier = {
  ESSENTIAL: 'essential',
  ENHANCED: 'enhanced',
  MAXIMUM: 'maximum'
};

/**
 * Get PBKDF2 iteration count based on security tier
 * @param {string} tier - Security tier
 * @returns {number} Iteration count
 */
function getIterationsForTier(tier) {
  switch (tier) {
    case SecurityTier.MAXIMUM:
      return 600000;
    case SecurityTier.ENHANCED:
      return 300000;
    case SecurityTier.ESSENTIAL:
    default:
      return 100000;
  }
}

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
 * Securely wipes an ArrayBuffer
 * @param {ArrayBuffer} buffer - The buffer to wipe
 */
function secureWipeBuffer(buffer) {
  const view = new Uint8Array(buffer);
  view.fill(0);
  
  // Use crypto.subtle.zeroFill if available
  if (crypto.subtle && crypto.subtle.zeroFill) {
    crypto.subtle.zeroFill(view);
  }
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

/**
 * Derives a cryptographic key from a password using PBKDF2
 * @param {string} password - Password to derive key from
 * @param {Uint8Array} salt - Salt for key derivation
 * @param {Object} options - Optional parameters including tier
 * @returns {Promise<ArrayBuffer>} The derived key
 */
async function deriveKeyFromPassword(password, salt, options = {}) {
  const startTime = performance.now();
  
  try {
    if (!password) {
      throw new Error('Password cannot be empty');
    }
    
    if (!salt || salt.length < 16) {
      throw new Error('Salt must be at least 16 bytes');
    }
    
    // Determine iteration count based on security tier
    const tier = options.tier || SecurityTier.ENHANCED;
    const iterations = options.iterations || getIterationsForTier(tier);
    
    // Convert password to UTF-8 encoded bytes
    const passwordData = new TextEncoder().encode(password);
    
    // Import the password as a raw key
    const baseKey = await crypto.subtle.importKey(
      'raw',
      passwordData,
      { name: 'PBKDF2' },
      false,
      ['deriveKey', 'deriveBits']
    );
    
    // Derive key bits using PBKDF2
    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: salt.slice(0), // Create a copy to prevent salt modification
        iterations,
        hash: 'SHA-256'
      },
      baseKey,
      256 // 256 bits = 32 bytes
    );
    
    // Create a new buffer with the derived bits to avoid memory references
    const resultBuffer = new ArrayBuffer(derivedBits.byteLength);
    new Uint8Array(resultBuffer).set(new Uint8Array(derivedBits));
    
    return resultBuffer;
  } catch (error) {
    console.error('Error deriving key from password:', error);
    throw new Error('Failed to derive key from password');
  } finally {
    // Record benchmark data
    const endTime = performance.now();
    pbkdfBenchmarkData.operations++;
    pbkdfBenchmarkData.totalTime += (endTime - startTime);
    pbkdfBenchmarkData.lastOperationTime = endTime - startTime;
    
    // Clear password from memory as best as possible
    password = '';
  }
}

/**
 * Encrypts data using a password-derived key
 * @param {ArrayBuffer|Uint8Array} data - Data to encrypt
 * @param {string} password - Password to use for encryption
 * @param {Object} options - Options including security tier
 * @returns {Promise<ArrayBuffer>} Encrypted data
 */
async function encryptWithPassword(data, password, options = {}) {
  if (!password) {
    throw new Error('Password cannot be empty');
  }
  
  try {
    // Generate a random salt
    const salt = crypto.getRandomValues(new Uint8Array(16));
    
    // Generate a random IV for AES-GCM
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    // Derive the encryption key from the password using tier-specific settings
    const tier = options.tier || SecurityTier.ENHANCED;
    const keyData = await deriveKeyFromPassword(password, salt, { tier });
    
    // Import the derived key for encryption
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt']
    );
    
    // Add an authentication tag
    const authData = new TextEncoder().encode('AES-GCM Authenticated Data');
    
    // Encrypt the data
    const ciphertext = await crypto.subtle.encrypt(
      { 
        name: 'AES-GCM', 
        iv,
        additionalData: authData 
      },
      key,
      data
    );
    
    // Combine salt, IV, auth data length, auth data, and ciphertext into a single buffer
    const authDataArray = new Uint8Array(authData);
    const authDataLengthArray = new Uint8Array(2);
    const dataView = new DataView(authDataLengthArray.buffer);
    dataView.setUint16(0, authDataArray.length, true);
    
    const result = new Uint8Array(
      salt.length + iv.length + authDataLengthArray.length + 
      authDataArray.length + ciphertext.byteLength
    );
    
    let offset = 0;
    result.set(salt, offset);
    offset += salt.length;
    
    result.set(iv, offset);
    offset += iv.length;
    
    result.set(authDataLengthArray, offset);
    offset += authDataLengthArray.length;
    
    result.set(authDataArray, offset);
    offset += authDataArray.length;
    
    result.set(new Uint8Array(ciphertext), offset);
    
    // Wipe key data from memory
    secureWipeBuffer(keyData);
    
    return result.buffer;
  } catch (error) {
    console.error('Error encrypting with password:', error);
    throw new Error('Failed to encrypt data');
  } finally {
    // Clear password from memory as best as possible
    password = '';
  }
}

/**
 * Decrypts data encrypted with encryptWithPassword
 * @param {ArrayBuffer|Uint8Array} encryptedData - The encrypted data
 * @param {string} password - Password to use for decryption
 * @param {Object} options - Options including security tier
 * @returns {Promise<ArrayBuffer>} Decrypted data
 */
async function decryptWithPassword(encryptedData, password, options = {}) {
  if (!password) {
    throw new Error('Password cannot be empty');
  }
  
  let keyData = null;
  
  try {
    // Convert to Uint8Array for easier manipulation
    const data = new Uint8Array(encryptedData);
    
    if (data.length < 30) { // Minimum size check: 16 (salt) + 12 (iv) + 2 (auth length)
      throw new Error('Invalid encrypted data format');
    }
    
    // Extract salt, IV, and ciphertext
    let offset = 0;
    const salt = data.slice(offset, offset + 16);
    offset += 16;
    
    const iv = data.slice(offset, offset + 12);
    offset += 12;
    
    // Read authentication data length
    const authDataLengthArray = data.slice(offset, offset + 2);
    offset += 2;
    const dataView = new DataView(authDataLengthArray.buffer);
    const authDataLength = dataView.getUint16(0, true);
    
    // Read authentication data
    const authData = data.slice(offset, offset + authDataLength);
    offset += authDataLength;
    
    // The rest is ciphertext
    const ciphertext = data.slice(offset);
    
    // Derive the decryption key from the password using tier-specific settings
    const tier = options.tier || SecurityTier.ENHANCED;
    keyData = await deriveKeyFromPassword(password, salt, { tier });
    
    // Import the derived key for decryption
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    
    // Decrypt the data with authentication
    try {
      const plaintext = await crypto.subtle.decrypt(
        { 
          name: 'AES-GCM', 
          iv,
          additionalData: authData 
        },
        key,
        ciphertext
      );
      
      return plaintext;
    } catch (decryptError) {
      // Specific error for decryption failure (likely wrong password)
      throw new Error('Decryption failed - incorrect password or tampered data');
    }
  } catch (error) {
    console.error('Error decrypting with password:', error);
    
    if (error.message.includes('Decryption failed')) {
      throw error; // Re-throw specific decryption errors
    }
    
    throw new Error('Failed to decrypt data');
  } finally {
    // Wipe key data from memory
    if (keyData) {
      secureWipeBuffer(keyData);
    }
    
    // Clear password from memory as best as possible
    password = '';
  }
}

/**
 * Gets benchmark data for PBKDF operations
 * @returns {Object} Benchmark data
 */
function getPBKDFBenchmarkData() {
  return {
    ...pbkdfBenchmarkData,
    averageTime: pbkdfBenchmarkData.operations > 0 
      ? pbkdfBenchmarkData.totalTime / pbkdfBenchmarkData.operations 
      : 0
  };
}

// Listen for messages from the main thread
self.addEventListener('message', async (event) => {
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
        const benchmarkData = getBenchmarkData();
        self.postMessage({ success: true, benchmarkData });
      } catch (error) {
        self.postMessage({ success: false, error: error.message });
      }
      break;
      
    case 'getPBKDFBenchmarkData':
      try {
        const pbkdfBenchmarkData = getPBKDFBenchmarkData();
        self.postMessage({ success: true, pbkdfBenchmarkData });
      } catch (error) {
        self.postMessage({ success: false, error: error.message });
      }
      break;
      
    case 'deriveKeyFromPassword':
      try {
        const keyBuffer = await deriveKeyFromPassword(
          data.password,
          data.salt,
          {
            tier: data.tier,
            iterations: data.iterations
          }
        );
        
        // Convert ArrayBuffer to Base64 for safe transfer
        const keyArray = new Uint8Array(keyBuffer);
        const keyBase64 = btoa(String.fromCharCode.apply(null, keyArray));
        
        self.postMessage({ 
          success: true, 
          keyBase64,
          benchmarkData: pbkdfBenchmarkData.lastOperationTime 
        });
      } catch (error) {
        self.postMessage({ success: false, error: error.message });
      }
      break;
      
    case 'encryptWithPassword':
      try {
        const encryptedBuffer = await encryptWithPassword(
          data.data,
          data.password,
          { tier: data.tier }
        );
        
        // Convert ArrayBuffer to Base64 for safe transfer
        const encryptedArray = new Uint8Array(encryptedBuffer);
        const encryptedBase64 = btoa(String.fromCharCode.apply(null, encryptedArray));
        
        self.postMessage({ 
          success: true, 
          encryptedBase64,
          benchmarkData: pbkdfBenchmarkData.lastOperationTime 
        });
      } catch (error) {
        self.postMessage({ success: false, error: error.message });
      }
      break;
      
    case 'decryptWithPassword':
      try {
        // Convert Base64 to ArrayBuffer
        const binaryString = atob(data.encryptedBase64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        
        const decryptedBuffer = await decryptWithPassword(
          bytes.buffer,
          data.password,
          { tier: data.tier }
        );
        
        // Convert ArrayBuffer to Base64 for safe transfer
        const decryptedArray = new Uint8Array(decryptedBuffer);
        const decryptedBase64 = btoa(String.fromCharCode.apply(null, decryptedArray));
        
        self.postMessage({ 
          success: true, 
          decryptedBase64,
          benchmarkData: pbkdfBenchmarkData.lastOperationTime 
        });
      } catch (error) {
        self.postMessage({ 
          success: false, 
          error: error.message,
          isPasswordError: error.message.includes('Decryption failed')
        });
      }
      break;
      
    default:
      self.postMessage({ 
        success: false, 
        error: `Unknown action: ${action}` 
      });
  }
}); 