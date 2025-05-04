/**
 * Chat Encryption Module
 * 
 * This module provides encryption functionality for secure chat messages.
 */

/**
 * Generate a key pair for chat encryption
 * @param {Object} options - Key generation options
 * @param {string} options.username - User identifier for the key
 * @param {string} options.passphrase - Optional passphrase for key protection
 * @returns {Promise<Object>} - Generated key pair
 */
export async function generateKeyPair({ username, passphrase = '' }) {
  console.debug('Starting key pair generation for:', username);
  
  try {
    const keyPair = await window.crypto.subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength: 4096,
        publicExponent: new Uint8Array([0x01, 0x00, 0x01]),
        hash: 'SHA-512'
      },
      true,
      ['encrypt', 'decrypt']
    );

    const publicKey = await window.crypto.subtle.exportKey(
      'spki',
      keyPair.publicKey
    );

    const privateKey = await window.crypto.subtle.exportKey(
      'pkcs8',
      keyPair.privateKey
    );

    return {
      publicKey: arrayBufferToBase64(publicKey),
      privateKey: arrayBufferToBase64(privateKey),
      username,
      created: Date.now()
    };
  } catch (error) {
    console.error('Key generation failed:', error);
    throw error;
  }
}

/**
 * Encrypt a message
 * @param {Object} options - Encryption options
 * @param {string} options.message - Message to encrypt
 * @param {string} options.publicKey - Recipient's public key
 * @returns {Promise<string>} - Encrypted message
 */
export async function encryptMessage({ message, publicKey }) {
  try {
    const importedKey = await importPublicKey(publicKey);
    const encodedMessage = new TextEncoder().encode(message);
    
    const encrypted = await window.crypto.subtle.encrypt(
      {
        name: 'RSA-OAEP',
        hash: 'SHA-512'
      },
      importedKey,
      encodedMessage
    );

    return arrayBufferToBase64(encrypted);
  } catch (error) {
    console.error('Message encryption failed:', error);
    throw error;
  }
}

/**
 * Decrypt a message
 * @param {Object} options - Decryption options
 * @param {string} options.encryptedMessage - Encrypted message
 * @param {string} options.privateKey - Private key
 * @param {string} options.passphrase - Optional passphrase
 * @returns {Promise<string>} - Decrypted message
 */
export async function decryptMessage({ encryptedMessage, privateKey, passphrase = '' }) {
  try {
    const importedKey = await importPrivateKey(privateKey);
    const encryptedData = base64ToArrayBuffer(encryptedMessage);
    
    const decrypted = await window.crypto.subtle.decrypt(
      {
        name: 'RSA-OAEP',
        hash: 'SHA-512'
      },
      importedKey,
      encryptedData
    );

    return new TextDecoder().decode(decrypted);
  } catch (error) {
    console.error('Message decryption failed:', error);
    throw error;
  }
}

// Utility functions
function arrayBufferToBase64(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

function base64ToArrayBuffer(base64) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

async function importPublicKey(keyData) {
  const keyBuffer = base64ToArrayBuffer(keyData);
  return window.crypto.subtle.importKey(
    'spki',
    keyBuffer,
    {
      name: 'RSA-OAEP',
      hash: 'SHA-512'
    },
    false,
    ['encrypt']
  );
}

async function importPrivateKey(keyData) {
  const keyBuffer = base64ToArrayBuffer(keyData);
  return window.crypto.subtle.importKey(
    'pkcs8',
    keyBuffer,
    {
      name: 'RSA-OAEP',
      hash: 'SHA-512'
    },
    false,
    ['decrypt']
  );
}

/**
 * Generate a secure random ID
 * @param {number} length - Length of the ID
 * @returns {string} - Random ID
 */
export function generateRandomId(length = 16) {
  const bytes = new Uint8Array(length);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Hash a message using SHA-256
 * @param {string} message - Message to hash
 * @returns {Promise<string>} - Hex-encoded hash
 */
export async function hashMessage(message) {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Derive a key from a password
 * @param {Object} options - Key derivation options
 * @param {string} options.password - Password
 * @param {Uint8Array} options.salt - Salt
 * @param {number} options.iterations - Number of iterations
 * @param {number} options.length - Length of the derived key
 * @returns {Promise<ArrayBuffer>} - Derived key
 */
export async function deriveKey({ password, salt, iterations = 10000, length = 32 }) {
  const encoder = new TextEncoder();
  const passwordBuffer = encoder.encode(password);
  
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    passwordBuffer,
    'PBKDF2',
    false,
    ['deriveBits']
  );
  
  return window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: iterations,
      hash: 'SHA-256'
    },
    baseKey,
    length * 8
  );
} 