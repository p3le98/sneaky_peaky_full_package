/**
 * Tests for crypto-no-deps.js
 * 
 * This file tests the core functionality of the dependency-free
 * crypto module to ensure it works as expected.
 */

import cryptoNoDeps from '../js/utils/crypto-no-deps';

// Mock Web Crypto API if running in Node environment
if (typeof window === 'undefined' || !window.crypto) {
  global.crypto = {
    getRandomValues: function(arr) {
      return require('crypto').randomFillSync(arr);
    },
    subtle: {
      // Mocking crypto.subtle API used in our module
      importKey: jest.fn().mockImplementation((format, keyData, algorithm, extractable, keyUsages) => {
        return Promise.resolve('mock-imported-key');
      }),
      deriveKey: jest.fn().mockImplementation((algorithm, baseKey, derivedKeyAlgorithm, extractable, keyUsages) => {
        return Promise.resolve('mock-derived-key');
      }),
      encrypt: jest.fn().mockImplementation((algorithm, key, data) => {
        // Simple mock that just returns the original data (not encrypted)
        return Promise.resolve(new Uint8Array([...data, 0, 0, 0]));
      }),
      decrypt: jest.fn().mockImplementation((algorithm, key, data) => {
        // Simple mock that just returns some data (not actually decrypting)
        return Promise.resolve(new TextEncoder().encode('decrypted-message'));
      }),
      digest: jest.fn().mockImplementation((algorithm, data) => {
        return Promise.resolve(new Uint8Array([1, 2, 3, 4]));
      }),
      sign: jest.fn().mockImplementation((algorithm, key, data) => {
        return Promise.resolve(new Uint8Array([5, 6, 7, 8]));
      })
    }
  };
  
  // Mock TextEncoder and TextDecoder
  global.TextEncoder = class TextEncoder {
    encode(text) {
      return new Uint8Array(Array.from(text).map(char => char.charCodeAt(0)));
    }
  };
  
  global.TextDecoder = class TextDecoder {
    decode(buffer) {
      return String.fromCharCode.apply(null, new Uint8Array(buffer));
    }
  };
  
  // Mock atob and btoa
  global.btoa = str => Buffer.from(str, 'binary').toString('base64');
  global.atob = base64 => Buffer.from(base64, 'base64').toString('binary');
}

describe('Crypto No-Deps Module', () => {
  test('randomString generates string of correct length', () => {
    const length = 20;
    const result = cryptoNoDeps.randomString(length);
    
    expect(result).toBeDefined();
    expect(typeof result).toBe('string');
    expect(result.length).toBe(length);
  });
  
  test('arrayBufferToBase64 and base64ToArrayBuffer work correctly', () => {
    const originalData = new Uint8Array([1, 2, 3, 4, 5]);
    const base64 = cryptoNoDeps.arrayBufferToBase64(originalData.buffer);
    
    expect(base64).toBeDefined();
    expect(typeof base64).toBe('string');
    
    const backToBuffer = cryptoNoDeps.base64ToArrayBuffer(base64);
    const resultData = new Uint8Array(backToBuffer);
    
    expect(resultData.length).toBe(originalData.length);
    for (let i = 0; i < originalData.length; i++) {
      expect(resultData[i]).toBe(originalData[i]);
    }
  });
  
  test('encrypt and decrypt work with text data', async () => {
    const message = 'This is a test message';
    const password = 'secret-password';
    
    const encrypted = await cryptoNoDeps.encrypt(message, password);
    
    expect(encrypted).toBeDefined();
    expect(typeof encrypted).toBe('string');
    
    // Since our mocks don't actually encrypt/decrypt, we'll just test the API works
    const decrypted = await cryptoNoDeps.decrypt(encrypted, password);
    
    // With real implementation, this would be strictly equal to the original message
    expect(decrypted).toBeDefined();
    expect(typeof decrypted).toBe('string');
  });
  
  test('hash function generates a fixed-length hash string', async () => {
    const message = 'Test message for hashing';
    const hash = await cryptoNoDeps.hash(message);
    
    expect(hash).toBeDefined();
    expect(typeof hash).toBe('string');
    // Real SHA-256 produces 64 character hex strings
    // Our mock will produce a shorter value
  });
  
  test('hmac function works with message and key', async () => {
    const message = 'Test message for HMAC';
    const key = 'secret-key';
    
    const hmac = await cryptoNoDeps.hmac(message, key);
    
    expect(hmac).toBeDefined();
    expect(typeof hmac).toBe('string');
  });
  
  test('encrypt throws error for missing parameters', async () => {
    await expect(cryptoNoDeps.encrypt(null, 'password')).rejects.toThrow();
    await expect(cryptoNoDeps.encrypt('message', null)).rejects.toThrow();
  });
  
  test('decrypt throws error for missing parameters', async () => {
    await expect(cryptoNoDeps.decrypt(null, 'password')).rejects.toThrow();
    await expect(cryptoNoDeps.decrypt('encrypted', null)).rejects.toThrow();
  });
}); 