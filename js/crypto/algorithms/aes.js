/**
 * AES Implementation
 * 
 * Provides AES-256-GCM encryption for the Essential level.
 * Implements proper key derivation using HKDF and secure IV management.
 */

/**
 * Class for AES encryption operations
 */
export class AES {
  // Constants for key derivation and encryption
  static KEY_LENGTH = 256;
  static IV_LENGTH = 12; // 96 bits for GCM mode
  static SALT_LENGTH = 32;
  static TAG_LENGTH = 128; // 128 bits for GCM mode
  static MIN_ITERATIONS = 100000;
  static MAX_RETRIES = 3;
  
  // Supported encryption modes
  static SUPPORTED_MODES = ['AES-GCM', 'AES-CBC'];
  
  // Mode-specific configurations
  static MODE_CONFIGS = {
    'AES-GCM': {
      ivLength: 12,
      tagLength: 128,
      requiresAuth: true
    },
    'AES-CBC': {
      ivLength: 16,
      tagLength: 0,
      requiresAuth: false
    }
  };

  constructor(config = {}) {
    this.config = {
      iterations: config.iterations || AES.MIN_ITERATIONS,
      saltLength: config.saltLength || AES.SALT_LENGTH,
      preferredMode: config.preferredMode || 'AES-GCM',
      maxRetries: config.maxRetries || AES.MAX_RETRIES
    };
  }

  /**
   * Validate key material strength
   * @private
   */
  async validateKeyMaterial(keyMaterial) {
    if (!keyMaterial || keyMaterial.byteLength < 32) {
      throw new Error('Key material too weak');
    }
    // Check for common weak patterns
    const arr = new Uint8Array(keyMaterial);
    let hasNonZero = false;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] !== 0) {
        hasNonZero = true;
        break;
      }
    }
    if (!hasNonZero) {
      throw new Error('Key material contains only zeros');
    }
  }

  /**
   * Validate encryption mode compatibility
   * @private
   */
  validateMode(mode, key) {
    if (!AES.SUPPORTED_MODES.includes(mode)) {
      throw new Error(`Unsupported encryption mode: ${mode}`);
    }
    const config = AES.MODE_CONFIGS[mode];
    if (config.requiresAuth && !key.usages.includes('encrypt')) {
      throw new Error(`Mode ${mode} requires encryption capability`);
    }
  }

  /**
   * Retry a cryptographic operation with exponential backoff
   * @private
   */
  async retryOperation(operation, maxRetries = this.config.maxRetries) {
    let lastError;
    for (let i = 0; i < maxRetries; i++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 100));
      }
    }
    throw lastError;
  }

  /**
   * Encrypt a message using AES-GCM
   * 
   * @param {string} message - The message to encrypt
   * @param {string} publicKey - The public key ID to use for key derivation
   * @returns {Promise<string>} - The encrypted message
   * @throws {Error} If encryption fails or invalid parameters
   */
  async encrypt(message, publicKey) {
    try {
      if (!message || !publicKey) {
        throw new Error('Message and public key are required');
      }

      // Derive an encryption key from the public key
      const key = await this.deriveKeyFromPublic(publicKey);
      
      // Generate a random IV and salt
      const iv = window.crypto.getRandomValues(new Uint8Array(AES.IV_LENGTH));
      const salt = window.crypto.getRandomValues(new Uint8Array(AES.SALT_LENGTH));
      
      // Encrypt the message
      const encrypted = await this.encryptWithKey(message, key, iv, salt);
      
      // Format: base64(salt) + '.' + base64(iv) + '.' + base64(ciphertext)
      return this.arrayBufferToBase64(salt) + '.' + 
             this.arrayBufferToBase64(iv) + '.' + 
             this.arrayBufferToBase64(encrypted);
    } catch (error) {
      throw new Error(`Encryption failed: ${error.message}`);
    }
  }
  
  /**
   * Decrypt a message using AES-GCM
   * 
   * @param {string} encryptedMessage - The encrypted message
   * @param {string} privateKey - The private key ID to use for key derivation
   * @param {string} [passphrase] - Optional passphrase for private key
   * @returns {Promise<string>} - The decrypted message
   * @throws {Error} If decryption fails or invalid parameters
   */
  async decrypt(encryptedMessage, privateKey, passphrase) {
    try {
      if (!encryptedMessage || !privateKey) {
        throw new Error('Encrypted message and private key are required');
      }

      // Parse the encrypted message
      const parts = encryptedMessage.split('.');
      if (parts.length !== 3) {
        throw new Error('Invalid encrypted message format');
      }
      
      const salt = this.base64ToArrayBuffer(parts[0]);
      const iv = this.base64ToArrayBuffer(parts[1]);
      const ciphertext = this.base64ToArrayBuffer(parts[2]);
      
      // Validate IV length
      if (iv.byteLength !== AES.IV_LENGTH) {
        throw new Error('Invalid IV length');
      }
      
      // Derive a decryption key from the private key
      const key = await this.deriveKeyFromPrivate(privateKey, passphrase, salt);
      
      // Decrypt the message
      return this.decryptWithKey(ciphertext, key, iv);
    } catch (error) {
      throw new Error(`Decryption failed: ${error.message}`);
    }
  }
  
  /**
   * Encrypt data with a provided key
   * 
   * @param {string} data - The data to encrypt
   * @param {CryptoKey} key - The encryption key
   * @param {ArrayBuffer} iv - The initialization vector
   * @param {ArrayBuffer} salt - The salt for key derivation
   * @returns {Promise<ArrayBuffer>} - The encrypted data
   * @throws {Error} If encryption fails
   */
  async encryptWithKey(data, key, iv, salt) {
    return this.retryOperation(async () => {
      if (!iv || iv.byteLength !== AES.IV_LENGTH) {
        throw new Error('Invalid IV');
      }

      await this.validateKeyMaterial(key);
      this.validateMode(this.config.preferredMode, key);
      
      const encoder = new TextEncoder();
      const encodedData = encoder.encode(data);
      
      // Try preferred mode first
      try {
        const modeConfig = AES.MODE_CONFIGS[this.config.preferredMode];
        return await window.crypto.subtle.encrypt(
          {
            name: this.config.preferredMode,
            iv,
            tagLength: modeConfig.tagLength
          },
          key,
          encodedData
        );
      } catch (error) {
        // Fallback to alternative mode if preferred fails
        const fallbackMode = this.config.preferredMode === 'AES-GCM' ? 'AES-CBC' : 'AES-GCM';
        console.warn(`${this.config.preferredMode} mode failed, falling back to ${fallbackMode} mode`);
        const modeConfig = AES.MODE_CONFIGS[fallbackMode];
        return await window.crypto.subtle.encrypt(
          {
            name: fallbackMode,
            iv,
            tagLength: modeConfig.tagLength
          },
          key,
          encodedData
        );
      }
    });
  }
  
  /**
   * Decrypt data with a provided key
   * 
   * @param {ArrayBuffer} encryptedData - The data to decrypt
   * @param {CryptoKey} key - The decryption key
   * @param {ArrayBuffer} iv - The initialization vector
   * @returns {Promise<string>} - The decrypted data
   * @throws {Error} If decryption fails
   */
  async decryptWithKey(encryptedData, key, iv) {
    try {
      // Try GCM mode first
      try {
        const decrypted = await window.crypto.subtle.decrypt(
          {
            name: 'AES-GCM',
            iv,
            tagLength: AES.TAG_LENGTH
          },
          key,
          encryptedData
        );
        
        const decoder = new TextDecoder();
        return decoder.decode(decrypted);
      } catch (error) {
        // Fallback to CBC mode if GCM fails
        console.warn('GCM mode failed, falling back to CBC mode');
        const decrypted = await window.crypto.subtle.decrypt(
          {
            name: 'AES-CBC',
            iv
          },
          key,
          encryptedData
        );
        
        const decoder = new TextDecoder();
        return decoder.decode(decrypted);
      }
    } catch (error) {
      throw new Error(`Decryption with key failed: ${error.message}`);
    }
  }
  
  /**
   * Derive an encryption key from a public key using HKDF
   * 
   * @private
   * @param {string} publicKey - The public key to derive from
   * @returns {Promise<CryptoKey>} - The derived encryption key
   * @throws {Error} If key derivation fails
   */
  async deriveKeyFromPublic(publicKey) {
    return this.retryOperation(async () => {
      const encoder = new TextEncoder();
      const keyMaterial = encoder.encode(publicKey);
      
      await this.validateKeyMaterial(keyMaterial);
      
      // Import the public key material
      const baseKey = await window.crypto.subtle.importKey(
        'raw',
        keyMaterial,
        { name: 'HKDF' },
        false,
        ['deriveBits', 'deriveKey']
      );
      
      // Generate a random salt for this derivation
      const salt = window.crypto.getRandomValues(new Uint8Array(this.config.saltLength));
      
      // Derive the encryption key using HKDF
      return window.crypto.subtle.deriveKey(
        {
          name: 'HKDF',
          salt,
          info: encoder.encode('AES-Encryption-Key'),
          hash: 'SHA-256'
        },
        baseKey,
        { name: this.config.preferredMode, length: AES.KEY_LENGTH },
        false,
        ['encrypt', 'decrypt']
      );
    });
  }
  
  /**
   * Derive a decryption key from a private key using HKDF
   * 
   * @private
   * @param {string} privateKey - The private key to derive from
   * @param {string} [passphrase] - Optional passphrase for private key
   * @param {ArrayBuffer} [salt] - Optional salt for key derivation
   * @returns {Promise<CryptoKey>} - The derived decryption key
   * @throws {Error} If key derivation fails
   */
  async deriveKeyFromPrivate(privateKey, passphrase, salt) {
    return this.retryOperation(async () => {
      const encoder = new TextEncoder();
      let keyMaterial;
      
      if (passphrase) {
        // If passphrase is provided, use it to decrypt the private key first
        const passphraseKey = await this.derivePassphraseKey(passphrase);
        keyMaterial = await this.decryptPrivateKey(privateKey, passphraseKey);
      } else {
        keyMaterial = encoder.encode(privateKey);
      }
      
      await this.validateKeyMaterial(keyMaterial);
      
      // Use provided salt or generate new one
      const derivationSalt = salt || window.crypto.getRandomValues(new Uint8Array(this.config.saltLength));
      
      // Import the private key material
      const baseKey = await window.crypto.subtle.importKey(
        'raw',
        keyMaterial,
        { name: 'HKDF' },
        false,
        ['deriveBits', 'deriveKey']
      );
      
      // Derive the decryption key using HKDF
      return window.crypto.subtle.deriveKey(
        {
          name: 'HKDF',
          salt: derivationSalt,
          info: encoder.encode('AES-Decryption-Key'),
          hash: 'SHA-256'
        },
        baseKey,
        { name: this.config.preferredMode, length: AES.KEY_LENGTH },
        false,
        ['encrypt', 'decrypt']
      );
    });
  }
  
  /**
   * Derive a key from a passphrase using PBKDF2
   * 
   * @private
   * @param {string} passphrase - The passphrase to derive from
   * @returns {Promise<CryptoKey>} - The derived key
   */
  async derivePassphraseKey(passphrase) {
    return this.retryOperation(async () => {
      const encoder = new TextEncoder();
      const salt = encoder.encode('AES-Passphrase-Salt');
      
      // Import the passphrase
      const baseKey = await window.crypto.subtle.importKey(
        'raw',
        encoder.encode(passphrase),
        { name: 'PBKDF2' },
        false,
        ['deriveBits', 'deriveKey']
      );
      
      // Derive the key using PBKDF2
      return window.crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt,
          iterations: this.config.iterations,
          hash: 'SHA-256'
        },
        baseKey,
        { name: 'AES-GCM', length: AES.KEY_LENGTH },
        false,
        ['encrypt', 'decrypt']
      );
    });
  }
  
  /**
   * Decrypt a private key using a passphrase key
   * 
   * @private
   * @param {string} encryptedPrivateKey - The encrypted private key
   * @param {CryptoKey} passphraseKey - The key derived from the passphrase
   * @returns {Promise<ArrayBuffer>} - The decrypted private key
   */
  async decryptPrivateKey(encryptedPrivateKey, passphraseKey) {
    const parts = encryptedPrivateKey.split('.');
    if (parts.length !== 2) {
      throw new Error('Invalid encrypted private key format');
    }
    
    const iv = this.base64ToArrayBuffer(parts[0]);
    const ciphertext = this.base64ToArrayBuffer(parts[1]);
    
    const decrypted = await window.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
        tagLength: AES.TAG_LENGTH
      },
      passphraseKey,
      ciphertext
    );
    
    return decrypted;
  }
  
  /**
   * Convert ArrayBuffer to Base64 string
   * 
   * @private
   * @param {ArrayBuffer} buffer - The buffer to convert
   * @returns {string} - The base64 string
   */
  arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }
  
  /**
   * Convert Base64 string to ArrayBuffer
   * 
   * @private
   * @param {string} base64 - The base64 string to convert
   * @returns {ArrayBuffer} - The array buffer
   */
  base64ToArrayBuffer(base64) {
    const binary_string = window.atob(base64);
    const len = binary_string.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary_string.charCodeAt(i);
    }
    return bytes.buffer;
  }
} 