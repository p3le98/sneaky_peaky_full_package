/**
 * Parameter Generator Module
 * 
 * Generates cryptographically secure random parameters for anonymous key exchange
 * without requiring email addresses as identifiers.
 */

import { randomBytes } from './random.js';
import { SecurityTier, SecurityOptions, encryptMetadata } from './parameter-security';

/**
 * Parameter type enumeration
 */
export enum ParameterType {
  KEY_EXCHANGE = 'key_exchange',
  TEMPORARY_SHARE = 'temporary_share',
  GROUP_ACCESS = 'group_access'
}

/**
 * Random parameter interface
 */
export interface RandomParameter {
  id: string;             // Base64URL-encoded random bytes
  version: number;        // For future compatibility
  created: number;        // Timestamp
  expiresAt?: number;     // Optional expiration
  type: ParameterType;    // Purpose identifier
  tier: SecurityTier;     // Security tier level
  metadata?: {
    encrypted: string;    // Encrypted metadata blob
    iv: string;          // Initialization vector
    tag: string;         // Authentication tag
  };
}

/**
 * Parameter generation options
 */
export interface ParameterOptions {
  type?: ParameterType;
  expirationDays?: number;
  metadata?: Record<string, any>;
  tier?: SecurityTier;
}

/**
 * Generate a cryptographically secure random parameter
 * 
 * @param options - Parameter generation options
 * @returns Random parameter object
 */
export async function generateParameter(options: ParameterOptions = {}): Promise<RandomParameter> {
  // Default options
  const type = options.type || ParameterType.KEY_EXCHANGE;
  const tier = options.tier || SecurityTier.BASIC;
  
  // Generate 16 random bytes (128 bits of entropy)
  const randomBuffer = randomBytes(16);
  
  // Convert to Base64URL for easy sharing
  const id = arrayBufferToBase64URL(randomBuffer);
  
  // Create parameter object
  const parameter: RandomParameter = {
    id,
    version: 1,
    created: Date.now(),
    type,
    tier
  };
  
  // Add expiration if specified
  if (options.expirationDays) {
    const expirationMs = options.expirationDays * 24 * 60 * 60 * 1000;
    parameter.expiresAt = parameter.created + expirationMs;
  }
  
  // Add metadata if specified
  if (options.metadata) {
    // Encrypt metadata based on security tier
    parameter.metadata = await encryptMetadata(options.metadata, tier);
  }
  
  return parameter;
}

/**
 * Check if a parameter is expired
 * 
 * @param parameter - The parameter to check
 * @returns True if the parameter is expired
 */
export function isParameterExpired(parameter: RandomParameter): boolean {
  if (!parameter.expiresAt) {
    return false;
  }
  
  return Date.now() > parameter.expiresAt;
}

/**
 * Validate a parameter object
 * 
 * @param parameter - The parameter to validate
 * @returns True if the parameter is valid
 */
export function validateParameter(parameter: any): boolean {
  // Check required fields
  if (!parameter ||
      typeof parameter !== 'object' ||
      typeof parameter.id !== 'string' ||
      typeof parameter.version !== 'number' ||
      typeof parameter.created !== 'number' ||
      !Object.values(ParameterType).includes(parameter.type) ||
      !Object.values(SecurityTier).includes(parameter.tier)) {
    return false;
  }
  
  // Check id format (Base64URL)
  const base64Regex = /^[A-Za-z0-9_-]+$/;
  if (!base64Regex.test(parameter.id)) {
    return false;
  }
  
  // Validate expiration if present
  if (parameter.expiresAt !== undefined && 
      (typeof parameter.expiresAt !== 'number' || parameter.expiresAt < parameter.created)) {
    return false;
  }
  
  // Validate metadata if present
  if (parameter.metadata) {
    if (typeof parameter.metadata !== 'object' ||
        typeof parameter.metadata.encrypted !== 'string' ||
        typeof parameter.metadata.iv !== 'string' ||
        typeof parameter.metadata.tag !== 'string') {
      return false;
    }
  }
  
  return true;
}

/**
 * Convert ArrayBuffer to Base64URL string
 * 
 * @param buffer - The array buffer to convert
 * @returns Base64URL encoded string
 */
function arrayBufferToBase64URL(buffer: ArrayBuffer | Uint8Array): string {
  // Convert buffer to base64
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);
  
  // Convert to base64url by replacing characters
  return base64
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/**
 * Convert Base64URL string to ArrayBuffer
 * 
 * @param base64url - Base64URL encoded string
 * @returns Decoded array buffer
 */
export function base64URLToArrayBuffer(base64url: string): Uint8Array {
  // Add padding if needed
  let base64 = base64url
    .replace(/-/g, '+')
    .replace(/_/g, '/');
    
  // Add padding
  while (base64.length % 4) {
    base64 += '=';
  }
  
  // Decode base64
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  
  return bytes;
} 