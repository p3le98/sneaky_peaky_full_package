/**
 * Key Discovery Module
 * 
 * This module handles discovery of public keys for recipients
 * through various methods, prioritizing decentralized approaches.
 */

// Loaded as part of the Enhanced tier
let initialized = false;

// Cache for discovered keys
const keyCache = new Map();

// Directory service URLs
const DIRECTORY_SERVICE_URL = 'https://directory.sneakypeaky.com/lookup';
const WKD_BASE_URL = 'https://openpgpkey.';

/**
 * Initialize the key discovery module
 * @returns {Promise<boolean>} - Whether initialization was successful
 */
export async function initializeKeyDiscovery() {
  if (initialized) return true;
  
  try {
    // Clear key cache on initialization
    keyCache.clear();
    
    // Register periodic cache cleanup
    setInterval(cleanupCache, 3600000); // Clean up every hour
    
    initialized = true;
    console.log('Key discovery module initialized');
    return true;
  } catch (error) {
    console.error('Failed to initialize key discovery:', error);
    return false;
  }
}

/**
 * Discover a public key for a recipient through multiple methods
 * @param {string} email - Recipient email address
 * @returns {Promise<Object>} - Result object with public key if found
 */
export async function discoverKey(email) {
  if (!initialized) await initializeKeyDiscovery();
  
  // Check cache first
  const cachedKey = keyCache.get(email);
  if (cachedKey && !isKeyExpired(cachedKey)) {
    return {
      success: true,
      publicKey: cachedKey.publicKey,
      source: cachedKey.source,
      fromCache: true
    };
  }
  
  try {
    // Try DNS-based discovery first (OPENPGPKEY record)
    const dnsResult = await lookupDNSKey(email);
    
    if (dnsResult.success) {
      // Cache the result
      keyCache.set(email, {
        publicKey: dnsResult.publicKey,
        source: 'dns',
        timestamp: Date.now()
      });
      
      return dnsResult;
    }
    
    // Try Web Key Directory (WKD) as fallback
    const wkdResult = await lookupWKD(email);
    
    if (wkdResult.success) {
      // Cache the result
      keyCache.set(email, {
        publicKey: wkdResult.publicKey,
        source: 'wkd',
        timestamp: Date.now()
      });
      
      return wkdResult;
    }
    
    // Fall back to directory service as last resort
    const directoryResult = await lookupDirectory(email);
    
    if (directoryResult.success) {
      // Cache the result
      keyCache.set(email, {
        publicKey: directoryResult.publicKey,
        source: 'directory',
        timestamp: Date.now()
      });
      
      return directoryResult;
    }
    
    // No key found
    return {
      success: false,
      error: 'No public key found for recipient'
    };
  } catch (error) {
    console.error('Error discovering key:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Look up a public key using DNS (OPENPGPKEY record)
 * @param {string} email - Recipient email address
 * @returns {Promise<Object>} - Result object with public key if found
 */
async function lookupDNSKey(email) {
  try {
    const [localPart, domain] = email.split('@');
    if (!localPart || !domain) {
      throw new Error('Invalid email format');
    }
    
    // Hash the local part according to RFC 7929
    const hashedLocal = await hashLocalPart(localPart);
    
    // Construct the DNS query for OPENPGPKEY record
    const dnsName = `${hashedLocal}._openpgpkey.${domain}`;
    
    // In a real implementation, we would use DNS-over-HTTPS here
    // Since we can't directly query DNS from a browser extension,
    // we'll use a proxy service that performs the DNS lookup for us
    const response = await fetch(`https://dns-proxy.sneakypeaky.com/lookup?type=OPENPGPKEY&name=${dnsName}`);
    
    if (!response.ok) {
      return {
        success: false,
        error: `DNS lookup failed: ${response.statusText}`
      };
    }
    
    const data = await response.json();
    
    if (!data.found || !data.record) {
      return {
        success: false,
        error: 'OPENPGPKEY record not found'
      };
    }
    
    // Process and validate the key
    const publicKey = decodeAndValidateKey(data.record);
    
    return {
      success: true,
      publicKey,
      source: 'dns'
    };
  } catch (error) {
    console.error('DNS key lookup error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Look up a public key using Web Key Directory (WKD)
 * @param {string} email - Recipient email address
 * @returns {Promise<Object>} - Result object with public key if found
 */
async function lookupWKD(email) {
  try {
    const [localPart, domain] = email.split('@');
    if (!localPart || !domain) {
      throw new Error('Invalid email format');
    }
    
    // Hash the local part for WKD
    const hashedLocal = await hashLocalPart(localPart);
    
    // Try direct method first
    const directUrl = `https://openpgpkey.${domain}/.well-known/openpgpkey/${domain}/hu/${hashedLocal}`;
    
    try {
      const directResponse = await fetch(directUrl);
      
      if (directResponse.ok) {
        const keyData = await directResponse.arrayBuffer();
        const publicKey = decodeAndValidateKey(new Uint8Array(keyData));
        
        return {
          success: true,
          publicKey,
          source: 'wkd-direct'
        };
      }
    } catch (directError) {
      console.log('Direct WKD lookup failed, trying advanced method');
    }
    
    // Try advanced method as fallback
    const advancedUrl = `https://${domain}/.well-known/openpgpkey/hu/${hashedLocal}`;
    
    const advancedResponse = await fetch(advancedUrl);
    
    if (!advancedResponse.ok) {
      return {
        success: false,
        error: 'WKD lookup failed'
      };
    }
    
    const keyData = await advancedResponse.arrayBuffer();
    const publicKey = decodeAndValidateKey(new Uint8Array(keyData));
    
    return {
      success: true,
      publicKey,
      source: 'wkd-advanced'
    };
  } catch (error) {
    console.error('WKD lookup error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Look up a public key using the Sneaky Peaky directory service
 * @param {string} email - Recipient email address
 * @returns {Promise<Object>} - Result object with public key if found
 */
async function lookupDirectory(email) {
  try {
    const response = await fetch(`${DIRECTORY_SERVICE_URL}?email=${encodeURIComponent(email)}`);
    
    if (!response.ok) {
      return {
        success: false,
        error: `Directory lookup failed: ${response.statusText}`
      };
    }
    
    const data = await response.json();
    
    if (!data.found || !data.publicKey) {
      return {
        success: false,
        error: 'Key not found in directory'
      };
    }
    
    return {
      success: true,
      publicKey: data.publicKey,
      source: 'directory'
    };
  } catch (error) {
    console.error('Directory lookup error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Hash the local part of an email for OPENPGPKEY/WKD lookup
 * @param {string} localPart - Local part of email address
 * @returns {Promise<string>} - Base32-encoded SHA-1 hash
 */
async function hashLocalPart(localPart) {
  // Normalize local part (lowercase)
  const normalized = localPart.toLowerCase();
  
  // Convert to ArrayBuffer
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  
  // Hash using SHA-1 (per RFC 7929 for OPENPGPKEY)
  const hashBuffer = await crypto.subtle.digest('SHA-1', data);
  
  // Convert to Uint8Array
  const hashArray = new Uint8Array(hashBuffer);
  
  // Base32 encode (according to RFC 4648)
  return base32Encode(hashArray);
}

/**
 * Base32 encode a Uint8Array (simplified)
 * @param {Uint8Array} data - Data to encode
 * @returns {string} - Base32-encoded string
 */
function base32Encode(data) {
  const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';
  let result = '';
  let bits = 0;
  let value = 0;
  
  for (let i = 0; i < data.length; i++) {
    value = (value << 8) | data[i];
    bits += 8;
    
    while (bits >= 5) {
      bits -= 5;
      result += ALPHABET[(value >>> bits) & 31];
    }
  }
  
  if (bits > 0) {
    result += ALPHABET[(value << (5 - bits)) & 31];
  }
  
  return result;
}

/**
 * Decode and validate a public key from binary data
 * @param {Uint8Array} keyData - Binary key data
 * @returns {string} - Armored PGP public key
 */
function decodeAndValidateKey(keyData) {
  // In a real implementation, we would validate the key here
  // For now, just convert to base64 and return as armored key
  
  // Convert to base64
  let base64 = '';
  const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  
  let i = 0;
  const len = keyData.length;
  
  while (i < len) {
    const b1 = keyData[i++] & 0xff;
    const b2 = i < len ? keyData[i++] & 0xff : 0;
    const b3 = i < len ? keyData[i++] & 0xff : 0;
    
    const c1 = b1 >> 2;
    const c2 = ((b1 & 0x3) << 4) | (b2 >> 4);
    const c3 = ((b2 & 0xf) << 2) | (b3 >> 6);
    const c4 = b3 & 0x3f;
    
    base64 += CHARS.charAt(c1) + CHARS.charAt(c2) +
              (i > len - 2 ? '=' : CHARS.charAt(c3)) +
              (i > len - 3 ? '=' : CHARS.charAt(c4));
  }
  
  // Format as armored key
  return `-----BEGIN PGP PUBLIC KEY BLOCK-----\n\n${base64}\n-----END PGP PUBLIC KEY BLOCK-----`;
}

/**
 * Check if a cached key is expired (older than 24 hours)
 * @param {Object} keyInfo - Cached key information
 * @returns {boolean} - Whether the key is expired
 */
function isKeyExpired(keyInfo) {
  const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours
  return Date.now() - keyInfo.timestamp > CACHE_TTL;
}

/**
 * Clean up expired entries from the key cache
 */
function cleanupCache() {
  const keysToRemove = [];
  
  for (const [email, keyInfo] of keyCache.entries()) {
    if (isKeyExpired(keyInfo)) {
      keysToRemove.push(email);
    }
  }
  
  for (const email of keysToRemove) {
    keyCache.delete(email);
  }
  
  console.log(`Cleaned up ${keysToRemove.length} expired keys from cache`);
} 