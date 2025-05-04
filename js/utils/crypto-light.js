/**
 * Crypto-Light
 * 
 * A lightweight crypto implementation that only includes the algorithms 
 * needed for the app's core functionality. This significantly reduces the 
 * bundle size compared to using the full crypto-js library.
 */

// Import only the specific algorithms we need from crypto-js
import AES from 'crypto-js/aes';
import SHA256 from 'crypto-js/sha256';
import PBKDF2 from 'crypto-js/pbkdf2';
import enc from 'crypto-js/enc-utf8';
import hex from 'crypto-js/enc-hex';
import Base64 from 'crypto-js/enc-base64';

// Simple random ID generator (replacement for UUID when full UUID not needed)
function generateId(length = 16) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  const randomValues = new Uint8Array(length);
  
  // Use browser's crypto if available for better randomness
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(randomValues);
    for (let i = 0; i < length; i++) {
      result += chars.charAt(randomValues[i] % chars.length);
    }
  } else {
    // Fallback for older browsers
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
  }
  
  return result;
}

// Hash a string using SHA-256
function hash(input) {
  return SHA256(input).toString(hex);
}

// Generate a secure key from a password and salt using PBKDF2
function deriveKey(password, salt, iterations = 10000, keySize = 256) {
  return PBKDF2(password, salt, {
    keySize: keySize / 32,
    iterations
  }).toString(hex);
}

// Encrypt data using AES
function encrypt(data, key) {
  if (!data) return null;
  
  const stringData = typeof data === 'object' ? JSON.stringify(data) : String(data);
  return AES.encrypt(stringData, key).toString();
}

// Decrypt data using AES
function decrypt(encryptedData, key) {
  if (!encryptedData) return null;
  
  try {
    const decryptedBytes = AES.decrypt(encryptedData, key);
    const decryptedText = decryptedBytes.toString(enc);
    
    if (!decryptedText) {
      return null;
    }
    
    // Try to parse as JSON if possible
    try {
      return JSON.parse(decryptedText);
    } catch (e) {
      // Not JSON, return as string
      return decryptedText;
    }
  } catch (error) {
    console.error('Decryption failed:', error);
    return null;
  }
}

// Convert to/from Base64
function toBase64(str) {
  return Base64.stringify(enc.parse(str));
}

function fromBase64(b64Str) {
  return enc.stringify(Base64.parse(b64Str));
}

// Generate a random salt
function generateSalt(length = 16) {
  return generateId(length);
}

// Verify if a message digest matches expected hash
function verifyHash(input, expectedHash) {
  const calculatedHash = hash(input);
  return calculatedHash === expectedHash;
}

// Export the crypto utilities
export default {
  encrypt,
  decrypt,
  hash,
  deriveKey,
  generateId,
  generateSalt,
  verifyHash,
  toBase64,
  fromBase64
}; 