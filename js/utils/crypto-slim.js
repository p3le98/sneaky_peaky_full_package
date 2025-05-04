/**
 * Slim Crypto Module
 * 
 * A lightweight cryptography module that selectively imports only the
 * specific cryptographic functions needed by the application.
 */

import { AES, enc, mode, pad } from 'crypto-js/core';
import 'crypto-js/aes';
import 'crypto-js/sha256';
import 'crypto-js/hmac';

// Default configuration
const DEFAULT_CONFIG = {
  keySize: 256 / 32,
  iterations: 1000,
  mode: mode.CBC,
  padding: pad.Pkcs7
};

/**
 * Generate a secure key from a password
 * @param {string} password - The password to derive key from
 * @param {string} salt - Salt for key derivation
 * @param {Object} options - Optional parameters
 * @returns {Object} - Key and IV for encryption
 */
function deriveKey(password, salt, options = {}) {
  const config = { ...DEFAULT_CONFIG, ...options };
  
  // Use SHA-256 for key derivation
  const key = CryptoJS.PBKDF2(password, salt, {
    keySize: config.keySize,
    iterations: config.iterations
  });
  
  return key;
}

/**
 * Encrypt a message with AES
 * @param {string} message - The message to encrypt
 * @param {string} password - Password for encryption
 * @returns {string} - Encrypted message (Base64)
 */
function encrypt(message, password) {
  if (!message || !password) {
    throw new Error('Message and password are required');
  }

  // Generate a random salt
  const salt = CryptoJS.lib.WordArray.random(128/8);
  
  // Derive key using PBKDF2
  const key = deriveKey(password, salt);
  
  // Encrypt the message
  const encrypted = AES.encrypt(message, key, {
    iv: CryptoJS.lib.WordArray.random(128/8),
    mode: DEFAULT_CONFIG.mode,
    padding: DEFAULT_CONFIG.padding
  });
  
  // Combine the salt and encrypted message
  const combined = salt.toString() + encrypted.toString();
  
  return combined;
}

/**
 * Decrypt an AES encrypted message
 * @param {string} encryptedMessage - The encrypted message (Base64)
 * @param {string} password - Password for decryption
 * @returns {string} - Decrypted message
 */
function decrypt(encryptedMessage, password) {
  if (!encryptedMessage || !password) {
    throw new Error('Encrypted message and password are required');
  }
  
  try {
    // Extract salt (first 32 chars) and ciphertext
    const salt = enc.Hex.parse(encryptedMessage.substr(0, 32));
    const ciphertext = encryptedMessage.substring(32);
    
    // Derive key using the same approach as in encryption
    const key = deriveKey(password, salt);
    
    // Decrypt the message
    const decrypted = AES.decrypt(ciphertext, key, {
      mode: DEFAULT_CONFIG.mode,
      padding: DEFAULT_CONFIG.padding
    });
    
    return decrypted.toString(enc.Utf8);
  } catch (error) {
    throw new Error('Failed to decrypt message: ' + error.message);
  }
}

/**
 * Generate a message hash (SHA-256)
 * @param {string} message - Message to hash
 * @returns {string} - Hash as hex string
 */
function hash(message) {
  return CryptoJS.SHA256(message).toString();
}

/**
 * Generate an HMAC for message authentication
 * @param {string} message - Message to authenticate
 * @param {string} key - Secret key for HMAC
 * @returns {string} - HMAC as hex string
 */
function hmac(message, key) {
  return CryptoJS.HmacSHA256(message, key).toString();
}

/**
 * Generate a random string of specified length
 * @param {number} length - Length of random string
 * @returns {string} - Random hex string
 */
function randomString(length = 16) {
  return CryptoJS.lib.WordArray.random(length).toString();
}

export default {
  encrypt,
  decrypt,
  hash,
  hmac,
  randomString
}; 