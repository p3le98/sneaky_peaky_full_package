/**
 * Crypto No-Deps Module
 * 
 * A minimal cryptography module with zero dependencies, using only
 * the Web Crypto API for all cryptographic operations.
 * 
 * This module provides core cryptographic primitives while avoiding
 * any external dependencies to minimize bundle size and attack surface.
 */

/**
 * Default configuration for cryptographic operations
 */
const DEFAULT_CONFIG = {
  // AES-GCM is more secure than AES-CBC and is the recommended mode
  algorithm: { name: 'AES-GCM', length: 256 },
  hash: { name: 'SHA-256' },
  iterations: 100000,
  saltLength: 16,
  ivLength: 12 // 12 bytes is recommended for AES-GCM
};

/**
 * Convert a string to an ArrayBuffer
 * @param {string} str - The string to convert
 * @returns {ArrayBuffer} - The resulting ArrayBuffer
 */
function stringToArrayBuffer(str) {
  return new TextEncoder().encode(str);
}

/**
 * Convert an ArrayBuffer to a string
 * @param {ArrayBuffer} buffer - The buffer to convert
 * @returns {string} - The resulting string
 */
function arrayBufferToString(buffer) {
  return new TextDecoder().decode(buffer);
}

/**
 * Convert an ArrayBuffer to a Base64 string
 * @param {ArrayBuffer} buffer - The buffer to convert
 * @returns {string} - Base64 string
 */
function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Convert a Base64 string to an ArrayBuffer
 * @param {string} base64 - The Base64 string
 * @returns {ArrayBuffer} - The resulting ArrayBuffer
 */
function base64ToArrayBuffer(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Generate a cryptographically secure random array
 * @param {number} length - Length of random bytes to generate
 * @returns {Uint8Array} - Random bytes
 */
function getRandomBytes(length) {
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return array;
}

/**
 * Derive a key from a password using PBKDF2
 * @param {string} password - The password to derive key from
 * @param {Uint8Array} salt - Salt for key derivation
 * @param {Object} options - Optional parameters
 * @returns {Promise<CryptoKey>} - Derived key
 */
async function deriveKey(password, salt, options = {}) {
  const config = { ...DEFAULT_CONFIG, ...options };
  
  // Convert password to key material
  const passwordBuffer = stringToArrayBuffer(password);
  const importedKey = await crypto.subtle.importKey(
    'raw',
    passwordBuffer,
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  
  // Derive a key using PBKDF2
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: config.iterations,
      hash: config.hash.name
    },
    importedKey,
    config.algorithm,
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt a message with AES-GCM
 * @param {string} message - The message to encrypt
 * @param {string} password - Password for encryption
 * @returns {Promise<string>} - Encrypted message (Base64)
 */
async function encrypt(message, password) {
  if (!message || !password) {
    throw new Error('Message and password are required');
  }

  // Generate a random salt and IV
  const salt = getRandomBytes(DEFAULT_CONFIG.saltLength);
  const iv = getRandomBytes(DEFAULT_CONFIG.ivLength);
  
  // Derive key using PBKDF2
  const key = await deriveKey(password, salt);
  
  // Encrypt the message
  const messageBuffer = stringToArrayBuffer(message);
  const encryptedBuffer = await crypto.subtle.encrypt(
    {
      name: DEFAULT_CONFIG.algorithm.name,
      iv: iv
    },
    key,
    messageBuffer
  );
  
  // Combine the salt, IV and encrypted message
  const result = new Uint8Array(salt.length + iv.length + encryptedBuffer.byteLength);
  result.set(salt, 0);
  result.set(iv, salt.length);
  result.set(new Uint8Array(encryptedBuffer), salt.length + iv.length);
  
  // Convert to Base64 for storage or transmission
  return arrayBufferToBase64(result.buffer);
}

/**
 * Decrypt an AES-GCM encrypted message
 * @param {string} encryptedMessage - The encrypted message (Base64)
 * @param {string} password - Password for decryption
 * @returns {Promise<string>} - Decrypted message
 */
async function decrypt(encryptedMessage, password) {
  if (!encryptedMessage || !password) {
    throw new Error('Encrypted message and password are required');
  }
  
  try {
    // Convert Base64 to ArrayBuffer
    const encryptedBuffer = base64ToArrayBuffer(encryptedMessage);
    const encryptedBytes = new Uint8Array(encryptedBuffer);
    
    // Extract salt and IV
    const salt = encryptedBytes.slice(0, DEFAULT_CONFIG.saltLength);
    const iv = encryptedBytes.slice(
      DEFAULT_CONFIG.saltLength, 
      DEFAULT_CONFIG.saltLength + DEFAULT_CONFIG.ivLength
    );
    const data = encryptedBytes.slice(DEFAULT_CONFIG.saltLength + DEFAULT_CONFIG.ivLength);
    
    // Derive key using the same approach as in encryption
    const key = await deriveKey(password, salt);
    
    // Decrypt the message
    const decryptedBuffer = await crypto.subtle.decrypt(
      {
        name: DEFAULT_CONFIG.algorithm.name,
        iv: iv
      },
      key,
      data
    );
    
    return arrayBufferToString(decryptedBuffer);
  } catch (error) {
    throw new Error('Failed to decrypt message: ' + error.message);
  }
}

/**
 * Generate a message hash (SHA-256)
 * @param {string} message - Message to hash
 * @returns {Promise<string>} - Hash as hex string
 */
async function hash(message) {
  const msgBuffer = stringToArrayBuffer(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  
  // Convert to hex string
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generate an HMAC for message authentication
 * @param {string} message - Message to authenticate
 * @param {string} key - Secret key for HMAC
 * @returns {Promise<string>} - HMAC as hex string
 */
async function hmac(message, key) {
  const keyBuffer = stringToArrayBuffer(key);
  const msgBuffer = stringToArrayBuffer(message);
  
  // Import key for HMAC
  const cryptoKey = await crypto.subtle.importKey(
    'raw', 
    keyBuffer,
    { name: 'HMAC', hash: { name: 'SHA-256' } },
    false,
    ['sign']
  );
  
  // Generate HMAC
  const signature = await crypto.subtle.sign(
    'HMAC',
    cryptoKey,
    msgBuffer
  );
  
  // Convert to hex string
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generate a random string of specified length
 * @param {number} length - Length of random string
 * @returns {string} - Random string
 */
function randomString(length = 16) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const randomValues = getRandomBytes(length);
  let result = '';
  
  for (let i = 0; i < length; i++) {
    result += chars.charAt(randomValues[i] % chars.length);
  }
  
  return result;
}

export default {
  encrypt,
  decrypt,
  hash,
  hmac,
  randomString,
  
  // Utility functions that might be needed elsewhere
  arrayBufferToBase64,
  base64ToArrayBuffer,
  getRandomBytes
}; 