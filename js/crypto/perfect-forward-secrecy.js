/**
 * Perfect Forward Secrecy Implementation
 * 
 * Implements perfect forward secrecy using the X25519 key exchange algorithm
 * and ChaCha20-Poly1305 for symmetric encryption.
 */

import { subtle } from 'crypto';

// Constants
const KEY_SIZE = 32; // 256 bits
const NONCE_SIZE = 12; // 96 bits
const TAG_SIZE = 16; // 128 bits

/**
 * Generate an ephemeral key pair for perfect forward secrecy
 * @returns {Promise<{publicKey: Uint8Array, privateKey: Uint8Array}>}
 */
export async function generateEphemeralKeyPair() {
  try {
    // Generate X25519 key pair
    const keyPair = await subtle.generateKey(
      {
        name: 'ECDH',
        namedCurve: 'X25519'
      },
      true,
      ['deriveKey', 'deriveBits']
    );

    // Export keys
    const publicKey = new Uint8Array(
      await subtle.exportKey('raw', keyPair.publicKey)
    );
    const privateKey = new Uint8Array(
      await subtle.exportKey('raw', keyPair.privateKey)
    );

    return { publicKey, privateKey };
  } catch (error) {
    console.error('Error generating ephemeral key pair:', error);
    throw error;
  }
}

/**
 * Derive a shared secret from two key pairs
 * @param {Uint8Array} privateKey - The local private key
 * @param {Uint8Array} publicKey - The remote public key
 * @returns {Promise<Uint8Array>} - The derived shared secret
 */
export async function deriveSharedSecret(privateKey, publicKey) {
  try {
    // Import keys
    const privateKeyObj = await subtle.importKey(
      'raw',
      privateKey,
      {
        name: 'ECDH',
        namedCurve: 'X25519'
      },
      false,
      ['deriveKey', 'deriveBits']
    );

    const publicKeyObj = await subtle.importKey(
      'raw',
      publicKey,
      {
        name: 'ECDH',
        namedCurve: 'X25519'
      },
      false,
      []
    );

    // Derive bits
    const sharedSecret = await subtle.deriveBits(
      {
        name: 'ECDH',
        public: publicKeyObj
      },
      privateKeyObj,
      256
    );

    return new Uint8Array(sharedSecret);
  } catch (error) {
    console.error('Error deriving shared secret:', error);
    throw error;
  }
}

/**
 * Encrypt data using a shared secret
 * @param {Uint8Array} sharedSecret - The shared secret
 * @param {Uint8Array} data - The data to encrypt
 * @returns {Promise<{ciphertext: Uint8Array, nonce: Uint8Array, tag: Uint8Array}>}
 */
export async function encryptWithSharedSecret(sharedSecret, data) {
  try {
    // Generate a random nonce
    const nonce = crypto.getRandomValues(new Uint8Array(NONCE_SIZE));

    // Import the shared secret as a key
    const key = await subtle.importKey(
      'raw',
      sharedSecret,
      {
        name: 'ChaCha20-Poly1305'
      },
      false,
      ['encrypt']
    );

    // Encrypt the data
    const encrypted = await subtle.encrypt(
      {
        name: 'ChaCha20-Poly1305',
        nonce
      },
      key,
      data
    );

    // Split the result into ciphertext and tag
    const ciphertext = new Uint8Array(encrypted.slice(0, -TAG_SIZE));
    const tag = new Uint8Array(encrypted.slice(-TAG_SIZE));

    return {
      ciphertext,
      nonce,
      tag
    };
  } catch (error) {
    console.error('Error encrypting with shared secret:', error);
    throw error;
  }
}

/**
 * Decrypt data using a shared secret
 * @param {Uint8Array} sharedSecret - The shared secret
 * @param {Uint8Array} ciphertext - The encrypted data
 * @param {Uint8Array} nonce - The nonce used for encryption
 * @param {Uint8Array} tag - The authentication tag
 * @returns {Promise<Uint8Array>} - The decrypted data
 */
export async function decryptWithSharedSecret(sharedSecret, ciphertext, nonce, tag) {
  try {
    // Import the shared secret as a key
    const key = await subtle.importKey(
      'raw',
      sharedSecret,
      {
        name: 'ChaCha20-Poly1305'
      },
      false,
      ['decrypt']
    );

    // Combine ciphertext and tag
    const encrypted = new Uint8Array(ciphertext.length + tag.length);
    encrypted.set(ciphertext);
    encrypted.set(tag, ciphertext.length);

    // Decrypt the data
    const decrypted = await subtle.decrypt(
      {
        name: 'ChaCha20-Poly1305',
        nonce
      },
      key,
      encrypted
    );

    return new Uint8Array(decrypted);
  } catch (error) {
    console.error('Error decrypting with shared secret:', error);
    throw error;
  }
}

/**
 * Generate a new shared secret for key rotation
 * @param {Uint8Array} oldSharedSecret - The previous shared secret
 * @returns {Promise<Uint8Array>} - The new shared secret
 */
export async function rotateSharedSecret(oldSharedSecret) {
  try {
    // Generate a new ephemeral key pair
    const { publicKey, privateKey } = await generateEphemeralKeyPair();

    // Derive a new shared secret
    const newSharedSecret = await deriveSharedSecret(privateKey, publicKey);

    // Zeroize the old shared secret
    oldSharedSecret.fill(0);

    return newSharedSecret;
  } catch (error) {
    console.error('Error rotating shared secret:', error);
    throw error;
  }
}

/**
 * Zeroize sensitive data
 * @param {Uint8Array} data - The data to zeroize
 */
export function zeroize(data) {
  if (data instanceof Uint8Array) {
    data.fill(0);
  }
} 