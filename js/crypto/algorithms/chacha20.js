/**
 * ChaCha20 Implementation
 * 
 * Provides ChaCha20 encryption for the Essential level.
 * ChaCha20 is more efficient on mobile devices and resistant to timing attacks.
 */

/**
 * ChaCha20 cipher implementation
 * Based on RFC 8439 specification
 */
class ChaCha20 {
  constructor() {
    this.BLOCK_SIZE = 64;
    this.KEY_SIZE = 32;
    this.NONCE_SIZE = 12;
    this.COUNTER_SIZE = 4;
  }

  /**
   * Encrypt data with ChaCha20
   * @param {string|ArrayBuffer} data - Data to encrypt
   * @param {string|CryptoKey} key - Encryption key
   * @param {ArrayBuffer} nonce - 12-byte nonce
   * @returns {Promise<ArrayBuffer>} Encrypted data
   */
  async encrypt(data, key, nonce) {
    try {
      // Convert input to proper format
      const plaintext = typeof data === 'string' ? 
        new TextEncoder().encode(data) : new Uint8Array(data);
      
      // Handle key format
      let cryptoKey;
      if (typeof key === 'string') {
        // Derive key from string using PBKDF2
        cryptoKey = await this.deriveKeyFromString(key);
      } else if (key instanceof CryptoKey) {
        cryptoKey = key;
      } else {
        throw new Error('Invalid key format');
      }

      // Generate nonce if not provided
      if (!nonce) {
        nonce = crypto.getRandomValues(new Uint8Array(this.NONCE_SIZE));
      }

      // Use browser's native ChaCha20-Poly1305 if available, fallback to pure implementation
      if (this.isNativeChaCha20Available()) {
        return await this.encryptNative(plaintext, cryptoKey, nonce);
      } else {
        return await this.encryptPure(plaintext, cryptoKey, nonce);
      }
    } catch (error) {
      throw new Error(`ChaCha20 encryption failed: ${error.message}`);
    }
  }

  /**
   * Decrypt data with ChaCha20
   * @param {ArrayBuffer} ciphertext - Data to decrypt
   * @param {string|CryptoKey} key - Decryption key
   * @param {ArrayBuffer} nonce - 12-byte nonce
   * @returns {Promise<string>} Decrypted plaintext
   */
  async decrypt(ciphertext, key, nonce) {
    try {
      // Handle key format
      let cryptoKey;
      if (typeof key === 'string') {
        cryptoKey = await this.deriveKeyFromString(key);
      } else if (key instanceof CryptoKey) {
        cryptoKey = key;
      } else {
        throw new Error('Invalid key format');
      }

      let decryptedBytes;
      if (this.isNativeChaCha20Available()) {
        decryptedBytes = await this.decryptNative(ciphertext, cryptoKey, nonce);
      } else {
        decryptedBytes = await this.decryptPure(ciphertext, cryptoKey, nonce);
      }

      return new TextDecoder().decode(decryptedBytes);
    } catch (error) {
      throw new Error(`ChaCha20 decryption failed: ${error.message}`);
    }
  }

  /**
   * Check if native ChaCha20-Poly1305 is available
   */
  isNativeChaCha20Available() {
    try {
      return 'subtle' in crypto && 
             'encrypt' in crypto.subtle &&
             window.crypto.subtle.encrypt.toString().includes('ChaCha20-Poly1305');
    } catch {
      return false;
    }
  }

  /**
   * Native ChaCha20-Poly1305 encryption
   */
  async encryptNative(plaintext, key, nonce) {
    // Extend nonce to 12 bytes for ChaCha20-Poly1305
    const extendedNonce = new Uint8Array(12);
    extendedNonce.set(nonce.slice(0, 12));

    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'ChaCha20-Poly1305',
        iv: extendedNonce
      },
      key,
      plaintext
    );

    // Prepend nonce to ciphertext
    const result = new Uint8Array(nonce.length + encrypted.byteLength);
    result.set(nonce);
    result.set(new Uint8Array(encrypted), nonce.length);
    
    return result.buffer;
  }

  /**
   * Native ChaCha20-Poly1305 decryption
   */
  async decryptNative(ciphertext, key, providedNonce) {
    const data = new Uint8Array(ciphertext);
    
    // Extract nonce and ciphertext
    const nonce = providedNonce || data.slice(0, this.NONCE_SIZE);
    const encrypted = providedNonce ? data : data.slice(this.NONCE_SIZE);

    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'ChaCha20-Poly1305',
        iv: nonce
      },
      key,
      encrypted
    );

    return new Uint8Array(decrypted);
  }

  /**
   * Pure JavaScript ChaCha20 implementation (fallback)
   */
  async encryptPure(plaintext, key, nonce) {
    // Export key for pure implementation
    const keyBytes = new Uint8Array(await crypto.subtle.exportKey('raw', key));
    const nonceBytes = new Uint8Array(nonce);
    
    // ChaCha20 core implementation
    const keystream = this.generateKeystream(keyBytes, nonceBytes, Math.ceil(plaintext.length / 64));
    const ciphertext = new Uint8Array(plaintext.length);
    
    for (let i = 0; i < plaintext.length; i++) {
      ciphertext[i] = plaintext[i] ^ keystream[i];
    }

    // Prepend nonce
    const result = new Uint8Array(nonce.length + ciphertext.length);
    result.set(nonceBytes);
    result.set(ciphertext, nonce.length);
    
    return result.buffer;
  }

  /**
   * Pure JavaScript ChaCha20 decryption
   */
  async decryptPure(ciphertext, key, providedNonce) {
    const data = new Uint8Array(ciphertext);
    
    // Extract nonce and ciphertext
    const nonce = providedNonce ? new Uint8Array(providedNonce) : data.slice(0, this.NONCE_SIZE);
    const encrypted = providedNonce ? data : data.slice(this.NONCE_SIZE);

    // Export key for pure implementation
    const keyBytes = new Uint8Array(await crypto.subtle.exportKey('raw', key));
    
    // Generate keystream and decrypt
    const keystream = this.generateKeystream(keyBytes, nonce, Math.ceil(encrypted.length / 64));
    const plaintext = new Uint8Array(encrypted.length);
    
    for (let i = 0; i < encrypted.length; i++) {
      plaintext[i] = encrypted[i] ^ keystream[i];
    }
    
    return plaintext;
  }

  /**
   * Generate ChaCha20 keystream
   */
  generateKeystream(key, nonce, blocks) {
    const keystream = new Uint8Array(blocks * 64);
    
    for (let i = 0; i < blocks; i++) {
      const block = this.chachaBlock(key, nonce, i);
      keystream.set(block, i * 64);
    }
    
    return keystream;
  }

  /**
   * ChaCha20 block function
   */
  chachaBlock(key, nonce, counter) {
    // ChaCha20 constants
    const constants = new Uint32Array([0x61707865, 0x3320646e, 0x79622d32, 0x6b206574]);
    
    // Initialize state
    const state = new Uint32Array(16);
    
    // Constants
    state.set(constants, 0);
    
    // Key (8 words)
    const keyWords = new Uint32Array(key.buffer, key.byteOffset, 8);
    state.set(keyWords, 4);
    
    // Counter (1 word)
    state[12] = counter;
    
    // Nonce (3 words)
    const nonceWords = new Uint32Array(3);
    for (let i = 0; i < 3; i++) {
      nonceWords[i] = 
        (nonce[i * 4] << 0) |
        (nonce[i * 4 + 1] << 8) |
        (nonce[i * 4 + 2] << 16) |
        (nonce[i * 4 + 3] << 24);
    }
    state.set(nonceWords, 13);
    
    // Copy for working state
    const workingState = new Uint32Array(state);
    
    // 20 rounds (10 double rounds)
    for (let i = 0; i < 10; i++) {
      // Column rounds
      this.quarterRound(workingState, 0, 4, 8, 12);
      this.quarterRound(workingState, 1, 5, 9, 13);
      this.quarterRound(workingState, 2, 6, 10, 14);
      this.quarterRound(workingState, 3, 7, 11, 15);
      
      // Diagonal rounds
      this.quarterRound(workingState, 0, 5, 10, 15);
      this.quarterRound(workingState, 1, 6, 11, 12);
      this.quarterRound(workingState, 2, 7, 8, 13);
      this.quarterRound(workingState, 3, 4, 9, 14);
    }
    
    // Add original state
    for (let i = 0; i < 16; i++) {
      workingState[i] = (workingState[i] + state[i]) >>> 0;
    }
    
    // Convert to bytes
    const output = new Uint8Array(64);
    for (let i = 0; i < 16; i++) {
      const word = workingState[i];
      output[i * 4] = word & 0xff;
      output[i * 4 + 1] = (word >>> 8) & 0xff;
      output[i * 4 + 2] = (word >>> 16) & 0xff;
      output[i * 4 + 3] = (word >>> 24) & 0xff;
    }
    
    return output;
  }

  /**
   * ChaCha20 quarter round
   */
  quarterRound(state, a, b, c, d) {
    state[a] = (state[a] + state[b]) >>> 0;
    state[d] ^= state[a];
    state[d] = ((state[d] << 16) | (state[d] >>> 16)) >>> 0;
    
    state[c] = (state[c] + state[d]) >>> 0;
    state[b] ^= state[c];
    state[b] = ((state[b] << 12) | (state[b] >>> 20)) >>> 0;
    
    state[a] = (state[a] + state[b]) >>> 0;
    state[d] ^= state[a];
    state[d] = ((state[d] << 8) | (state[d] >>> 24)) >>> 0;
    
    state[c] = (state[c] + state[d]) >>> 0;
    state[b] ^= state[c];
    state[b] = ((state[b] << 7) | (state[b] >>> 25)) >>> 0;
  }

  /**
   * Derive key from string using PBKDF2
   */
  async deriveKeyFromString(password, salt) {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits', 'deriveKey']
    );

    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt || encoder.encode('chacha20-salt'),
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'ChaCha20-Poly1305', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  /**
   * Generate a random key for ChaCha20
   */
  async generateKey() {
    return crypto.subtle.generateKey(
      { name: 'ChaCha20-Poly1305', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  }
}

// Export using CommonJS for compatibility with the Essential tier
module.exports = { ChaCha20 }; 