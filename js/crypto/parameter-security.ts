/**
 * Parameter Security Module
 * 
 * Handles encryption and security tier management for parameters
 */

import { randomBytes } from './random.js';
import { ParameterType } from './parameter-generator';

/**
 * Security tier enumeration
 */
export enum SecurityTier {
  BASIC = 'basic',
  ADVANCED = 'advanced',
  MAXIMUM = 'maximum'
}

/**
 * Encrypted metadata interface
 */
export interface EncryptedMetadata {
  encrypted: string;    // Encrypted metadata blob
  iv: string;          // Initialization vector
  tag: string;         // Authentication tag
}

/**
 * Security options interface
 */
export interface SecurityOptions {
  tier: SecurityTier;
  metadata?: Record<string, any>;
}

/**
 * Encrypt metadata using AES-GCM
 * 
 * @param metadata - The metadata to encrypt
 * @param tier - Security tier to use
 * @returns Encrypted metadata object
 */
export async function encryptMetadata(
  metadata: Record<string, any>,
  tier: SecurityTier
): Promise<EncryptedMetadata> {
  // Convert metadata to string
  const metadataString = JSON.stringify(metadata);
  
  // Generate encryption key based on tier
  const key = await generateEncryptionKey(tier);
  
  // Generate random IV
  const iv = randomBytes(12);
  
  // Encrypt using Web Crypto API
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );
  
  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv
    },
    cryptoKey,
    new TextEncoder().encode(metadataString)
  );
  
  // Extract authentication tag (last 16 bytes)
  const tag = new Uint8Array(encrypted.slice(-16));
  const ciphertext = new Uint8Array(encrypted.slice(0, -16));
  
  return {
    encrypted: arrayBufferToBase64URL(ciphertext),
    iv: arrayBufferToBase64URL(iv),
    tag: arrayBufferToBase64URL(tag)
  };
}

/**
 * Decrypt metadata
 * 
 * @param encryptedMetadata - The encrypted metadata object
 * @param tier - Security tier to use
 * @returns Decrypted metadata
 */
export async function decryptMetadata(
  encryptedMetadata: EncryptedMetadata,
  tier: SecurityTier
): Promise<Record<string, any>> {
  // Generate encryption key based on tier
  const key = await generateEncryptionKey(tier);
  
  // Convert from Base64URL
  const iv = base64URLToArrayBuffer(encryptedMetadata.iv);
  const ciphertext = base64URLToArrayBuffer(encryptedMetadata.encrypted);
  const tag = base64URLToArrayBuffer(encryptedMetadata.tag);
  
  // Combine ciphertext and tag
  const encrypted = new Uint8Array(ciphertext.length + tag.length);
  encrypted.set(ciphertext);
  encrypted.set(tag, ciphertext.length);
  
  // Decrypt using Web Crypto API
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );
  
  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv
    },
    cryptoKey,
    encrypted
  );
  
  // Parse decrypted metadata
  return JSON.parse(new TextDecoder().decode(decrypted));
}

/**
 * Generate encryption key based on security tier
 * 
 * @param tier - Security tier to use
 * @returns Encryption key
 */
async function generateEncryptionKey(tier: SecurityTier): Promise<Uint8Array> {
  // Generate master key
  const masterKey = randomBytes(32);
  
  // Derive tier-specific key using PBKDF2
  const salt = new TextEncoder().encode(tier);
  const iterations = getIterationsForTier(tier);
  
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: iterations,
      hash: 'SHA-256'
    },
    await crypto.subtle.importKey(
      'raw',
      masterKey,
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    ),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  
  return new Uint8Array(await crypto.subtle.exportKey('raw', key));
}

/**
 * Get number of iterations for PBKDF2 based on tier
 */
function getIterationsForTier(tier: SecurityTier): number {
  switch (tier) {
    case SecurityTier.BASIC:
      return 10000;
    case SecurityTier.ADVANCED:
      return 100000;
    case SecurityTier.MAXIMUM:
      return 1000000;
    default:
      return 10000;
  }
}

/**
 * Convert ArrayBuffer to Base64URL string
 */
function arrayBufferToBase64URL(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);
  return base64
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/**
 * Convert Base64URL string to ArrayBuffer
 */
function base64URLToArrayBuffer(base64url: string): Uint8Array {
  let base64 = base64url
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
} 