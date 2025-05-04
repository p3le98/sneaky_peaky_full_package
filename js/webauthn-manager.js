/**
 * WebAuthn Manager
 * 
 * This module handles WebAuthn authentication for the chat application.
 */

// Module state
let initialized = false;
let registeredCredentials = new Map();

/**
 * Initialize WebAuthn authentication
 * @param {string} userId - The user identifier (username)
 * @returns {Promise<Object>} - Authentication result
 */
export async function initializeWebAuthn(userId) {
  try {
    const publicKeyCredentialCreationOptions = {
      challenge: new Uint8Array(32),
      rp: {
        name: 'Sneaky Peaky Chat',
        id: window.location.hostname
      },
      user: {
        id: new TextEncoder().encode(userId),
        name: userId,
        displayName: userId
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },  // ES256
        { type: 'public-key', alg: -257 } // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        requireResidentKey: false
      },
      timeout: 60000,
      attestation: 'none'
    };

    const credential = await navigator.credentials.create({
      publicKey: publicKeyCredentialCreationOptions
    });

    return {
      success: true,
      credential
    };
  } catch (error) {
    console.error('WebAuthn initialization failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Verify WebAuthn authentication
 * @param {string} userId - The user identifier (username)
 * @param {Object} credential - The credential to verify
 * @returns {Promise<Object>} - Verification result
 */
export async function verifyWebAuthn(userId, credential) {
  try {
    const publicKeyCredentialRequestOptions = {
      challenge: new Uint8Array(32),
      rpId: window.location.hostname,
      allowCredentials: [{
        type: 'public-key',
        id: credential.rawId,
        transports: ['internal']
      }],
      userVerification: 'required',
      timeout: 60000
    };

    const assertion = await navigator.credentials.get({
      publicKey: publicKeyCredentialRequestOptions
    });

    return {
      success: true,
      assertion
    };
  } catch (error) {
    console.error('WebAuthn verification failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Protect a private key using WebAuthn
 * @param {string} privateKey - The armored PGP private key
 * @param {string} userId - The user identifier (username)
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
    
    // Generate a secure encryption key from a CSPRNG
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
        iv,
        // Add credential info to the additional authenticated data
        additionalData: new TextEncoder().encode(JSON.stringify({
          keyId,
          userId,
          webauthnCredentialId: registrationResult.credential.id,
          timestamp: Date.now()
        }))
      },
      encryptionKey,
      privateKeyBuffer
    );
    
    // Export the encryption key
    const exportedKey = await crypto.subtle.exportKey('raw', encryptionKey);
    
    // Generate a unique salt for this key
    const salt = crypto.getRandomValues(new Uint8Array(16));
    
    // Create PBKDF2 key from credential id to protect encryption key
    const credentialIdBuffer = new Uint8Array(registrationResult.credential.rawId);
    const kdKey = await crypto.subtle.importKey(
      'raw',
      credentialIdBuffer,
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    
    // Derive a key encryption key using PBKDF2
    const keyEncryptionKeyBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt,
        iterations: 100000,
        hash: 'SHA-256'
      },
      kdKey,
      256
    );
    
    // Import derived bits as an AES-GCM key
    const keyEncryptionKey = await crypto.subtle.importKey(
      'raw',
      keyEncryptionKeyBits,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt']
    );
    
    // Encrypt the encryption key with the key encryption key
    const keyEncryptionIv = crypto.getRandomValues(new Uint8Array(12));
    const encryptedEncryptionKey = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: keyEncryptionIv
      },
      keyEncryptionKey,
      exportedKey
    );
    
    // Create authentication tag for additional security
    const authTagData = new Uint8Array([
      ...new Uint8Array(encryptedPrivateKey),
      ...salt,
      ...keyEncryptionIv,
      ...new Uint8Array(encryptedEncryptionKey)
    ]);
    
    const authTag = await crypto.subtle.digest('SHA-256', authTagData);
    
    // Store the protected key info
    const protectedKeyInfo = {
      keyId,
      userId,
      encryptedKey: Array.from(new Uint8Array(encryptedPrivateKey)),
      iv: Array.from(iv),
      salt: Array.from(salt),
      keyEncryptionIv: Array.from(keyEncryptionIv),
      encryptedEncryptionKey: Array.from(new Uint8Array(encryptedEncryptionKey)),
      authTag: Array.from(new Uint8Array(authTag)),
      webauthnCredentialId: registrationResult.credential.id,
      protectedAt: Date.now(),
      expiresAt: Date.now() + (90 * 24 * 60 * 60 * 1000) // 90 days
    };
    
    // Store the protected key
    await chrome.storage.local.set({
      [`protectedKey_${keyId}`]: protectedKeyInfo
    });
    
    return {
      success: true,
      keyId,
      expiresAt: protectedKeyInfo.expiresAt
    };
  } catch (error) {
    console.error('Error protecting key:', error);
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
    
    // Check if the key has expired
    if (protectedKeyInfo.expiresAt && protectedKeyInfo.expiresAt < Date.now()) {
      throw new Error('Protected key has expired');
    }
    
    // Verify authentication tag
    const authTagData = new Uint8Array([
      ...new Uint8Array(protectedKeyInfo.encryptedKey),
      ...new Uint8Array(protectedKeyInfo.salt),
      ...new Uint8Array(protectedKeyInfo.keyEncryptionIv),
      ...new Uint8Array(protectedKeyInfo.encryptedEncryptionKey)
    ]);
    
    const computedAuthTag = await crypto.subtle.digest('SHA-256', authTagData);
    const computedAuthTagArray = Array.from(new Uint8Array(computedAuthTag));
    
    // Compare auth tags
    if (!compareArrays(computedAuthTagArray, protectedKeyInfo.authTag)) {
      throw new Error('Tampered key data detected');
    }
    
    // Get credential info
    const credentialInfo = registeredCredentials.get(keyId);
    
    if (!credentialInfo) {
      throw new Error('Credential not found');
    }
    
    // Create PBKDF2 key from credential id
    const credentialIdBuffer = new Uint8Array(credentialInfo.rawId);
    const kdKey = await crypto.subtle.importKey(
      'raw',
      credentialIdBuffer,
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    
    // Derive key encryption key
    const keyEncryptionKeyBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: new Uint8Array(protectedKeyInfo.salt),
        iterations: 100000,
        hash: 'SHA-256'
      },
      kdKey,
      256
    );
    
    // Import derived bits as an AES-GCM key
    const keyEncryptionKey = await crypto.subtle.importKey(
      'raw',
      keyEncryptionKeyBits,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    
    // Decrypt the encryption key
    const decryptedEncryptionKey = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: new Uint8Array(protectedKeyInfo.keyEncryptionIv)
      },
      keyEncryptionKey,
      new Uint8Array(protectedKeyInfo.encryptedEncryptionKey)
    );
    
    // Import the decrypted encryption key
    const encryptionKey = await crypto.subtle.importKey(
      'raw',
      decryptedEncryptionKey,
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
        iv: new Uint8Array(protectedKeyInfo.iv),
        additionalData: new TextEncoder().encode(JSON.stringify({
          keyId,
          userId: protectedKeyInfo.userId,
          webauthnCredentialId: protectedKeyInfo.webauthnCredentialId,
          timestamp: protectedKeyInfo.protectedAt
        }))
      },
      encryptionKey,
      new Uint8Array(protectedKeyInfo.encryptedKey)
    );
    
    // Convert to string
    const privateKey = new TextDecoder().decode(decryptedPrivateKey);
    
    // Update the expiration time
    protectedKeyInfo.expiresAt = Date.now() + (90 * 24 * 60 * 60 * 1000); // 90 days
    await chrome.storage.local.set({
      [`protectedKey_${keyId}`]: protectedKeyInfo
    });
    
    return {
      success: true,
      privateKey,
      expiresAt: protectedKeyInfo.expiresAt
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
 */
async function loadSavedCredentials() {
  try {
    const data = await chrome.storage.local.get('webauthn_credentials');
    const savedCredentials = data.webauthn_credentials || {};
    
    for (const keyId in savedCredentials) {
      registeredCredentials.set(keyId, savedCredentials[keyId]);
    }
    
    console.log(`Loaded ${registeredCredentials.size} WebAuthn credentials`);
  } catch (error) {
    console.error('Error loading WebAuthn credentials:', error);
  }
}

/**
 * Save credentials to storage
 */
async function saveCredentials() {
  try {
    const savedCredentials = {};
    
    for (const [keyId, credential] of registeredCredentials.entries()) {
      savedCredentials[keyId] = credential;
    }
    
    await chrome.storage.local.set({
      webauthn_credentials: savedCredentials
    });
    
    console.log(`Saved ${registeredCredentials.size} WebAuthn credentials`);
    return true;
  } catch (error) {
    console.error('Error saving WebAuthn credentials:', error);
    return false;
  }
}

/**
 * Create a user handle from a user ID
 * @param {string} userId - The user identifier
 * @returns {Uint8Array} - User handle buffer
 */
async function createUserHandle(userId) {
  // Create a hash of the user ID to use as the user handle
  const userIdBuffer = new TextEncoder().encode(userId);
  const hashBuffer = await crypto.subtle.digest('SHA-256', userIdBuffer);
  return new Uint8Array(hashBuffer);
}

/**
 * Generate a unique key ID for a private key
 * @param {string} privateKey - The private key material
 * @returns {string} - Key ID
 */
async function generateKeyId(privateKey) {
  // Create a hash of the private key to use as the key ID
  const keyBuffer = new TextEncoder().encode(privateKey);
  const hashBuffer = await crypto.subtle.digest('SHA-256', keyBuffer);
  
  // Convert to hex string
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
    .substring(0, 16); // Use first 16 chars of hash as ID
}

/**
 * Compare two arrays for equality
 * @param {Array} a - First array
 * @param {Array} b - Second array
 * @returns {boolean} - Whether arrays are equal
 */
function compareArrays(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  
  return true;
}

/**
 * Delete a protected key and its credential
 * @param {string} keyId - The key identifier
 * @returns {Promise<boolean>} - Whether deletion was successful
 */
export async function deleteProtectedKey(keyId) {
  try {
    // Remove from registered credentials
    registeredCredentials.delete(keyId);
    
    // Remove from storage
    await chrome.storage.local.remove(`protectedKey_${keyId}`);
    
    // Save updated credentials
    await saveCredentials();
    
    return true;
  } catch (error) {
    console.error('Error deleting protected key:', error);
    return false;
  }
}

/**
 * Get information about all protected keys
 * @returns {Promise<Array>} - Array of key info objects
 */
export async function getProtectedKeysInfo() {
  try {
    const allKeys = await chrome.storage.local.get(null);
    const keyInfoList = [];
    
    for (const key in allKeys) {
      if (key.startsWith('protectedKey_')) {
        const keyInfo = allKeys[key];
        keyInfoList.push({
          keyId: keyInfo.keyId,
          userId: keyInfo.userId,
          protectedAt: keyInfo.protectedAt,
          expiresAt: keyInfo.expiresAt
        });
      }
    }
    
    return keyInfoList;
  } catch (error) {
    console.error('Error getting protected keys info:', error);
    return [];
  }
} 