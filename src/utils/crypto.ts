/**
 * Cryptography Utilities
 * 
 * This module provides cryptographic utilities including password-based
 * key derivation, encryption, and memory safety functions.
 */

import { randomBytes } from 'crypto';
import { wipeMemory } from './memory';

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
  try {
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
        salt,
        iterations,
        hash: 'SHA-256'
      },
      baseKey,
      256 // 256 bits = 32 bytes
    );
    
    return derivedBits;
  } catch (error) {
    console.error('Error deriving key from password:', error);
    throw new Error('Failed to derive key from password');
  }
}

/**
 * Encrypts data using a password-derived key
 * 
 * @param data - Data to encrypt
 * @param password - Password to use for encryption
 * @returns A promise resolving to an ArrayBuffer containing the encrypted data
 */
export async function encryptWithPassword(
  data: ArrayBuffer | Uint8Array, 
  password: string
): Promise<ArrayBuffer> {
  try {
    // Generate a random salt
    const salt = crypto.getRandomValues(new Uint8Array(16));
    
    // Generate a random IV for AES-GCM
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    // Derive the encryption key from the password
    const keyData = await deriveKeyFromPassword(password, salt);
    
    // Import the derived key for encryption
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt']
    );
    
    // Encrypt the data
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      data
    );
    
    // Combine salt, IV, and ciphertext into a single buffer
    const result = new Uint8Array(salt.length + iv.length + ciphertext.byteLength);
    result.set(salt, 0);
    result.set(iv, salt.length);
    result.set(new Uint8Array(ciphertext), salt.length + iv.length);
    
    return result.buffer;
  } catch (error) {
    console.error('Error encrypting with password:', error);
    throw new Error('Failed to encrypt data');
  }
}

/**
 * Decrypts data encrypted with encryptWithPassword
 * 
 * @param encryptedData - The encrypted data to decrypt
 * @param password - Password to use for decryption
 * @returns A promise resolving to an ArrayBuffer containing the decrypted data
 */
export async function decryptWithPassword(
  encryptedData: ArrayBuffer | Uint8Array, 
  password: string
): Promise<ArrayBuffer> {
  try {
    // Convert to Uint8Array for easier manipulation
    const data = new Uint8Array(encryptedData);
    
    // Extract salt, IV, and ciphertext
    const salt = data.slice(0, 16);
    const iv = data.slice(16, 28);
    const ciphertext = data.slice(28);
    
    // Derive the decryption key from the password
    const keyData = await deriveKeyFromPassword(password, salt);
    
    // Import the derived key for decryption
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    
    // Decrypt the data
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );
    
    return plaintext;
  } catch (error) {
    console.error('Error decrypting with password:', error);
    throw new Error('Failed to decrypt data (possibly wrong password)');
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
  callback: (key: CryptoKey | ArrayBuffer) => Promise<T>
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
  }
}

export async function generateKeyPair(): Promise<KeyPair> {
  try {
    const keyPair = await crypto.subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256'
      },
      true,
      ['encrypt', 'decrypt']
    );

    return {
      publicKey: keyPair.publicKey,
      privateKey: keyPair.privateKey
    };
  } catch (error) {
    console.error('Error generating key pair:', error);
    throw new Error('Failed to generate key pair');
  }
}

export async function encryptData(data: Uint8Array, publicKey: CryptoKey): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'RSA-OAEP',
    },
    publicKey,
    data
  );

  const result = new Uint8Array(iv.length + encrypted.byteLength);
  result.set(iv);
  result.set(new Uint8Array(encrypted), iv.length);

  return result;
}

export async function decryptData(encryptedData: Uint8Array, privateKey: CryptoKey): Promise<Uint8Array> {
  const iv = encryptedData.slice(0, 12);
  const data = encryptedData.slice(12);

  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'RSA-OAEP',
    },
    privateKey,
    data
  );

  return new Uint8Array(decrypted);
}

export async function generateBackupKey(): Promise<BackupKey> {
  try {
    // Generate a random IV
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    // Generate a random key
    const key = await crypto.subtle.generateKey(
      {
        name: 'AES-GCM',
        length: 256
      },
      true,
      ['encrypt', 'decrypt']
    );

    return {
      key,
      iv
    };
  } catch (error) {
    console.error('Error generating backup key:', error);
    throw new Error('Failed to generate backup key');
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
      
    // Generate commitment
    const commitment = await crypto.subtle.digest('SHA-256', secretBytes);
    
    // Create response by combining secret and challenge
    const combined = new Uint8Array(secretBytes.length + challenge.length);
    combined.set(secretBytes);
    combined.set(challenge, secretBytes.length);
    
    const response = await crypto.subtle.digest('SHA-256', combined);
    
    return {
      commitment: new Uint8Array(commitment),
      challenge,
      response: new Uint8Array(response)
    };
  } catch (error) {
    console.error('Error creating zero-knowledge proof:', error);
    throw new Error('Failed to create zero-knowledge proof');
  }
} 