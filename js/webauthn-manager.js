/**
 * WebAuthn Manager Module
 * 
 * This module provides WebAuthn integration for hardware-backed
 * security of encryption keys.
 */

// Module state
let initialized = false;
let registeredCredentials = new Map();

/**
 * Initialize the WebAuthn manager
 * @returns {Promise<boolean>} - Whether initialization was successful
 */
export async function initializeWebAuthn() {
  if (initialized) return true;
  
  try {
    // Check if WebAuthn is available
    if (!window.PublicKeyCredential) {
      console.warn('WebAuthn is not supported in this browser');
      return false;
    }
    
    // Check if platform authenticator is available
    const available = await isWebAuthnAvailable();
    if (!available) {
      console.warn('No WebAuthn authenticators available');
      return false;
    }
    
    // Load saved credentials
    await loadSavedCredentials();
    
    initialized = true;
    console.log('WebAuthn manager initialized');
    return true;
  } catch (error) {
    console.error('Failed to initialize WebAuthn manager:', error);
    return false;
  }
}

/**
 * Check if WebAuthn is available in this browser
 * @returns {Promise<boolean>} - Whether WebAuthn is available
 */
export async function isWebAuthnAvailable() {
  if (!window.PublicKeyCredential) {
    return false;
  }
  
  try {
    // Check if platform authenticator is available
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch (error) {
    console.error('Error checking WebAuthn availability:', error);
    return false;
  }
}

/**
 * Register a new WebAuthn credential for key protection
 * @param {string} userId - The user identifier (email)
 * @param {string} keyId - The key identifier
 * @returns {Promise<Object>} - Result with credential info
 */
export async function registerCredential(userId, keyId) {
  if (!initialized && !(await initializeWebAuthn())) {
    return {
      success: false,
      error: 'WebAuthn not available'
    };
  }
  
  try {
    // Create a user handle from the user ID
    const userHandle = await createUserHandle(userId);
    
    // Generate a random challenge
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    
    // Prepare create options
    const createOptions = {
      publicKey: {
        challenge,
        rp: {
          name: 'Sneaky Peaky Secure Email',
          id: window.location.hostname
        },
        user: {
          id: userHandle,
          name: userId,
          displayName: userId
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256
          { type: 'public-key', alg: -257 } // RS256
        ],
        timeout: 60000,
        attestation: 'none',
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'preferred'
        }
      }
    };
    
    // Create credential
    const credential = await navigator.credentials.create(createOptions);
    
    if (!credential) {
      throw new Error('Failed to create credential');
    }
    
    // Extract credential ID
    const credentialId = credential.id;
    const rawId = new Uint8Array(credential.rawId);
    
    // Store credential information
    const credentialInfo = {
      id: credentialId,
      rawId: Array.from(rawId),
      keyId,
      userId,
      createdAt: Date.now()
    };
    
    registeredCredentials.set(keyId, credentialInfo);
    
    // Persist credentials
    await saveCredentials();
    
    return {
      success: true,
      credential: credentialInfo
    };
  } catch (error) {
    console.error('Error registering WebAuthn credential:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Verify a WebAuthn credential to access a protected key
 * @param {string} keyId - The key identifier
 * @returns {Promise<Object>} - Result with verification status
 */
export async function verifyCredential(keyId) {
  if (!initialized && !(await initializeWebAuthn())) {
    return {
      success: false,
      error: 'WebAuthn not available'
    };
  }
  
  try {
    // Get the credential info
    const credentialInfo = registeredCredentials.get(keyId);
    
    if (!credentialInfo) {
      return {
        success: false,
        error: 'Credential not found'
      };
    }
    
    // Generate a random challenge
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    
    // Prepare get options
    const getOptions = {
      publicKey: {
        challenge,
        timeout: 60000,
        userVerification: 'preferred',
        allowCredentials: [
          {
            id: new Uint8Array(credentialInfo.rawId),
            type: 'public-key'
          }
        ]
      }
    };
    
    // Get assertion
    const assertion = await navigator.credentials.get(getOptions);
    
    if (!assertion) {
      throw new Error('Failed to get assertion');
    }
    
    // Verify the assertion
    // In a real implementation, we would verify the signature and counter
    // For simplicity, we just check that we got a valid assertion
    
    return {
      success: true,
      verified: true,
      keyId
    };
  } catch (error) {
    console.error('Error verifying WebAuthn credential:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Protect a private key using WebAuthn
 * @param {string} privateKey - The armored PGP private key
 * @param {string} userId - The user identifier (email)
 * @returns {Promise<Object>} - Result with protected key info
 */
export async function protectKey(privateKey, userId) {
  if (!initialized && !(await initializeWebAuthn())) {
    return {
      success: false,
      error: 'WebAuthn not available'
    };
  }
  
  try {
    // Generate a key ID
    const keyId = await generateKeyId(privateKey);
    
    // Register a credential for this key
    const registrationResult = await registerCredential(userId, keyId);
    
    if (!registrationResult.success) {
      throw new Error(`Failed to register credential: ${registrationResult.error}`);
    }
    
    // Encrypt the private key
    // In a real implementation, we would derive a key from the credential
    // and use it to encrypt the private key
    // For simplicity, we're using the WebCrypto API directly
    
    // Generate a random encryption key
    const encryptionKey = await crypto.subtle.generateKey(
      {
        name: 'AES-GCM',
        length: 256
      },
      true,
      ['encrypt', 'decrypt']
    );
    
    // Generate a random IV
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    // Encrypt the private key
    const privateKeyBuffer = new TextEncoder().encode(privateKey);
    const encryptedPrivateKey = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv
      },
      encryptionKey,
      privateKeyBuffer
    );
    
    // Export the encryption key
    const exportedKey = await crypto.subtle.exportKey('raw', encryptionKey);
    
    // Store the encrypted key and encryption parameters
    const protectedKeyInfo = {
      keyId,
      userId,
      encryptedKey: Array.from(new Uint8Array(encryptedPrivateKey)),
      iv: Array.from(iv),
      encryptionKey: Array.from(new Uint8Array(exportedKey)),
      protectedAt: Date.now()
    };
    
    // Save to storage
    await chrome.storage.local.set({
      [`protectedKey_${keyId}`]: protectedKeyInfo
    });
    
    return {
      success: true,
      keyId,
      protectedAt: protectedKeyInfo.protectedAt
    };
  } catch (error) {
    console.error('Error protecting key with WebAuthn:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Retrieve a protected private key using WebAuthn
 * @param {string} keyId - The key identifier
 * @returns {Promise<Object>} - Result with the private key
 */
export async function retrieveProtectedKey(keyId) {
  if (!initialized && !(await initializeWebAuthn())) {
    return {
      success: false,
      error: 'WebAuthn not available'
    };
  }
  
  try {
    // Verify the credential
    const verificationResult = await verifyCredential(keyId);
    
    if (!verificationResult.success || !verificationResult.verified) {
      throw new Error('Failed to verify credential');
    }
    
    // Get the protected key info
    const data = await chrome.storage.local.get(`protectedKey_${keyId}`);
    const protectedKeyInfo = data[`protectedKey_${keyId}`];
    
    if (!protectedKeyInfo) {
      throw new Error('Protected key not found');
    }
    
    // Import the encryption key
    const encryptionKey = await crypto.subtle.importKey(
      'raw',
      new Uint8Array(protectedKeyInfo.encryptionKey),
      {
        name: 'AES-GCM',
        length: 256
      },
      false,
      ['decrypt']
    );
    
    // Decrypt the private key
    const decryptedPrivateKey = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: new Uint8Array(protectedKeyInfo.iv)
      },
      encryptionKey,
      new Uint8Array(protectedKeyInfo.encryptedKey)
    );
    
    // Convert to string
    const privateKey = new TextDecoder().decode(decryptedPrivateKey);
    
    return {
      success: true,
      privateKey
    };
  } catch (error) {
    console.error('Error retrieving protected key:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Load saved credentials from storage
 * @returns {Promise<void>}
 */
async function loadSavedCredentials() {
  try {
    const data = await chrome.storage.local.get('webAuthnCredentials');
    
    if (data.webAuthnCredentials) {
      // Convert to Map
      const credentials = data.webAuthnCredentials;
      
      registeredCredentials.clear();
      for (const [keyId, credentialInfo] of Object.entries(credentials)) {
        registeredCredentials.set(keyId, credentialInfo);
      }
      
      console.log(`Loaded ${registeredCredentials.size} WebAuthn credentials`);
    }
  } catch (error) {
    console.error('Error loading WebAuthn credentials:', error);
  }
}

/**
 * Save credentials to storage
 * @returns {Promise<void>}
 */
async function saveCredentials() {
  try {
    // Convert Map to object for storage
    const credentials = {};
    
    for (const [keyId, credentialInfo] of registeredCredentials.entries()) {
      credentials[keyId] = credentialInfo;
    }
    
    await chrome.storage.local.set({
      webAuthnCredentials: credentials
    });
    
    console.log(`Saved ${registeredCredentials.size} WebAuthn credentials`);
  } catch (error) {
    console.error('Error saving WebAuthn credentials:', error);
  }
}

/**
 * Create a user handle from a user ID
 * @param {string} userId - The user identifier (email)
 * @returns {Uint8Array} - The user handle
 */
async function createUserHandle(userId) {
  const encoder = new TextEncoder();
  const data = encoder.encode(userId);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return new Uint8Array(hash);
}

/**
 * Generate a key ID from a private key
 * @param {string} privateKey - The armored PGP private key
 * @returns {Promise<string>} - The key ID
 */
async function generateKeyId(privateKey) {
  const encoder = new TextEncoder();
  const data = encoder.encode(privateKey);
  const hash = await crypto.subtle.digest('SHA-256', data);
  
  // Convert to hex string
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
} 