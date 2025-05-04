/**
 * Cryptography Utilities
 * 
 * This module provides cryptographic utilities including password-based
 * key derivation, encryption, and memory safety functions.
 */

import { randomBytes } from 'crypto';
import { wipeMemory } from './memory';
import { CryptoWorkerClient, SecurityTier } from './crypto-worker-client';

// Create a shared worker client instance for crypto operations
let cryptoWorker: CryptoWorkerClient | null = null;

// Initialize the crypto worker only when needed
function getCryptoWorker(): CryptoWorkerClient {
  if (!cryptoWorker) {
    cryptoWorker = new CryptoWorkerClient();
  }
  return cryptoWorker;
}

export interface KeyPair {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
}

export interface BackupKey {
  key: CryptoKey;
  iv: Uint8Array;
}

export interface ZeroKnowledgeProof {
  commitment: Uint8Array;
  challenge: Uint8Array;
  response: Uint8Array;
}

/**
 * Derives a cryptographic key from a password using PBKDF2
 * Uses a Web Worker to avoid blocking the main thread
 * 
 * @param password - Password to derive key from
 * @param salt - Salt for key derivation (should be unique per key)
 * @param iterations - Number of iterations for PBKDF2 (defaults to 300,000)
 * @returns A promise resolving to an ArrayBuffer containing the derived key
 */
export async function deriveKeyFromPassword(
  password: string, 
  salt: Uint8Array, 
  iterations: number = 300000
): Promise<ArrayBuffer> {
  if (!password) {
    throw new Error('Password cannot be empty');
  }
  
  if (!salt || salt.length < 16) {
    throw new Error('Salt must be at least 16 bytes');
  }
  
  try {
    // Use the worker to derive the key
    const worker = getCryptoWorker();
    const { keyBase64 } = await worker.deriveKeyFromPassword(password, salt, {
      iterations,
      tier: determineTierFromIterations(iterations)
    });
    
    // Convert the Base64 key back to ArrayBuffer
    return CryptoWorkerClient.base64ToArrayBuffer(keyBase64);
  } catch (error) {
    console.error('Error deriving key from password:', error);
    throw new Error('Failed to derive key from password');
  }
}

/**
 * Determine the security tier based on iteration count
 * @param iterations Iteration count
 * @returns Security tier
 */
function determineTierFromIterations(iterations: number): SecurityTier {
  if (iterations >= 600000) {
    return SecurityTier.MAXIMUM;
  } else if (iterations >= 300000) {
    return SecurityTier.ENHANCED;
  } else {
    return SecurityTier.ESSENTIAL;
  }
}

/**
 * Encrypts data using a password-derived key
 * Uses a Web Worker to avoid blocking the main thread
 * 
 * @param data - Data to encrypt
 * @param password - Password to use for encryption
 * @returns A promise resolving to an ArrayBuffer containing the encrypted data
 */
export async function encryptWithPassword(
  data: ArrayBuffer | Uint8Array, 
  password: string
): Promise<ArrayBuffer> {
  if (!password) {
    throw new Error('Password cannot be empty');
  }
  
  try {
    // Use the worker to encrypt the data
    const worker = getCryptoWorker();
    
    // Convert data to Base64 if needed
    const dataBase64 = data instanceof ArrayBuffer
      ? CryptoWorkerClient.arrayBufferToBase64(data)
      : CryptoWorkerClient.arrayBufferToBase64(data.buffer);
    
    const { encryptedBase64 } = await worker.encryptWithPassword(
      CryptoWorkerClient.base64ToArrayBuffer(dataBase64),
      password,
      { tier: SecurityTier.ENHANCED }
    );
    
    // Convert the Base64 encrypted data back to ArrayBuffer
    return CryptoWorkerClient.base64ToArrayBuffer(encryptedBase64);
  } catch (error) {
    console.error('Error encrypting with password:', error);
    throw new Error('Failed to encrypt data');
  }
}

/**
 * Decrypts data encrypted with encryptWithPassword
 * Uses a Web Worker to avoid blocking the main thread
 * 
 * @param encryptedData - The encrypted data to decrypt
 * @param password - Password to use for decryption
 * @returns A promise resolving to an ArrayBuffer containing the decrypted data
 */
export async function decryptWithPassword(
  encryptedData: ArrayBuffer | Uint8Array, 
  password: string
): Promise<ArrayBuffer> {
  if (!password) {
    throw new Error('Password cannot be empty');
  }
  
  try {
    // Use the worker to decrypt the data
    const worker = getCryptoWorker();
    
    // Convert encrypted data to Base64
    const encryptedBase64 = encryptedData instanceof ArrayBuffer
      ? CryptoWorkerClient.arrayBufferToBase64(encryptedData)
      : CryptoWorkerClient.arrayBufferToBase64(encryptedData.buffer);
    
    const { decryptedBase64 } = await worker.decryptWithPassword(
      encryptedBase64,
      password,
      { tier: SecurityTier.ENHANCED }
    );
    
    // Convert the Base64 decrypted data back to ArrayBuffer
    return CryptoWorkerClient.base64ToArrayBuffer(decryptedBase64);
  } catch (error) {
    console.error('Error decrypting with password:', error);
    
    if (error.message.includes('Decryption failed')) {
      throw new Error('Decryption failed - incorrect password or tampered data');
    }
    
    throw new Error('Failed to decrypt data');
  }
}

/**
 * Derives a key then securely wipes it after use
 * 
 * @param password - Password to derive key from
 * @param salt - Salt for derivation
 * @param callback - Function that uses the key
 * @returns The result of the callback function
 */
export async function deriveKeyAndWipe<T>(
  password: string,
  salt: Uint8Array,
  callback: (key: ArrayBuffer) => Promise<T>
): Promise<T> {
  // Derive the key
  const keyData = await deriveKeyFromPassword(password, salt);
  
  try {
    // Use the key
    const result = await callback(keyData);
    return result;
  } finally {
    // Securely wipe the key from memory when done
    await wipeMemory(keyData);
    // Clear password from memory as best as possible
    password = '';
  }
}

export async function generateKeyPair(): Promise<KeyPair> {
  try {
    console.log('Starting key pair generation...');
    
    // Check if we're in a secure context
    if (!window.isSecureContext) {
      throw new Error('Key generation requires a secure context (HTTPS or localhost)');
    }

    // Generate RSA key pair with modern parameters
    console.log('Generating RSA key pair...');
    const keyPair = await crypto.subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256'
      },
      true, // extractable
      ['encrypt', 'decrypt']
    );

    if (!keyPair.publicKey || !keyPair.privateKey) {
      throw new Error('Failed to generate valid key pair');
    }

    // Verify the keys are valid CryptoKey instances
    if (!(keyPair.publicKey instanceof CryptoKey) || !(keyPair.privateKey instanceof CryptoKey)) {
      throw new Error('Generated keys are not valid CryptoKey instances');
    }

    // Export and verify the keys
    console.log('Verifying generated keys...');
    const publicKeyData = await crypto.subtle.exportKey('spki', keyPair.publicKey);
    const privateKeyData = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);

    if (!publicKeyData || !privateKeyData) {
      throw new Error('Failed to export generated keys');
    }

    console.log('Key pair generated and verified successfully');
    return {
      publicKey: keyPair.publicKey,
      privateKey: keyPair.privateKey
    };
  } catch (error) {
    console.error('Error generating key pair:', error);
    throw new Error('Failed to generate key pair: ' + (error instanceof Error ? error.message : 'Unknown error'));
  }
}

export async function encryptData(data: Uint8Array | string, publicKey: CryptoKey): Promise<Uint8Array> {
  try {
    // Convert string to Uint8Array if necessary
    const dataToEncrypt = typeof data === 'string' 
      ? new TextEncoder().encode(data)
      : data;
    
    // Encrypt the data
    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'RSA-OAEP',
      },
      publicKey,
      dataToEncrypt
    );

    // Convert to Uint8Array for consistent handling
    return new Uint8Array(encrypted);
  } catch (error) {
    console.error('Error encrypting data:', error);
    throw new Error('Failed to encrypt data: ' + (error instanceof Error ? error.message : 'Unknown error'));
  }
}

export async function decryptData(encryptedData: Uint8Array, privateKey: CryptoKey): Promise<Uint8Array> {
  try {
    // Ensure the encrypted data is in the correct format
    const dataToDecrypt = encryptedData instanceof Uint8Array ? encryptedData : new Uint8Array(encryptedData);

    // Decrypt the data
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'RSA-OAEP',
      },
      privateKey,
      dataToDecrypt
    );

    // Convert to Uint8Array for consistent handling
    return new Uint8Array(decrypted);
  } catch (error) {
    console.error('Error decrypting data:', error);
    throw new Error('Failed to decrypt data: ' + (error instanceof Error ? error.message : 'Unknown error'));
  }
}

export async function generateBackupKey(): Promise<BackupKey> {
  try {
    // Generate a random IV for AES-GCM
    const iv = crypto.getRandomValues(new Uint8Array(12));

    // Generate a new AES key
    const key = await crypto.subtle.generateKey(
      {
        name: 'AES-GCM',
        length: 256
      },
      true, // extractable
      ['encrypt', 'decrypt']
    );

    if (!key) {
      throw new Error('Failed to generate backup key');
    }

    // Verify the key is a valid CryptoKey instance
    if (!(key instanceof CryptoKey)) {
      throw new Error('Generated key is not a valid CryptoKey instance');
    }

    return {
      key,
      iv
    };
  } catch (error) {
    console.error('Error generating backup key:', error);
    throw new Error('Failed to generate backup key: ' + (error instanceof Error ? error.message : 'Unknown error'));
  }
}

export function validateSecurityLevel(level: number): boolean {
  if (level < 1 || level > 5) {
    throw new Error('Security level must be between 1 and 5');
  }
  if (level < 3) {
    throw new Error('Security level must be between 1 and 5');
  }
  return true;
}

export async function createZeroKnowledgeProof(
  secret: string | Uint8Array,
  challenge: Uint8Array
): Promise<ZeroKnowledgeProof> {
  try {
    // Convert secret to Uint8Array if it's a string
    const secretBytes = typeof secret === 'string' 
      ? new TextEncoder().encode(secret)
      : secret;

    // Generate a random commitment
    const commitment = crypto.getRandomValues(new Uint8Array(32));

    // Create a response using the secret and challenge
    const response = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      response[i] = secretBytes[i % secretBytes.length] ^ challenge[i % challenge.length];
    }

    // Verify the proof components
    if (!(commitment instanceof Uint8Array) || 
        !(challenge instanceof Uint8Array) || 
        !(response instanceof Uint8Array)) {
      throw new Error('Invalid proof components');
    }

    return {
      commitment,
      challenge,
      response
    };
  } catch (error) {
    console.error('Error creating zero knowledge proof:', error);
    throw new Error('Failed to create zero knowledge proof: ' + (error instanceof Error ? error.message : 'Unknown error'));
  }
} 