import { describe, it, expect } from 'vitest';
import { ChaCha20Poly1305 } from '@stablelib/chacha20poly1305';
import { randomBytes } from '@stablelib/random';
import { SHA512 } from '@stablelib/sha512';
import * as x25519 from '@stablelib/x25519';

describe('Advanced Cryptography Dependencies Test', () => {
  it('should properly import and use @stablelib/chacha20poly1305', () => {
    const key = randomBytes(32);
    const nonce = randomBytes(12);
    const plaintext = new TextEncoder().encode('secret message');
    
    const cipher = new ChaCha20Poly1305(key);
    const ciphertext = cipher.seal(nonce, plaintext);
    expect(ciphertext.length).toBe(plaintext.length + 16); // Message + 16-byte auth tag
    
    const decrypted = cipher.open(nonce, ciphertext);
    expect(decrypted).not.toBeNull();
    expect(new TextDecoder().decode(decrypted!)).toBe('secret message');
  });

  it('should properly import and use @stablelib/random', () => {
    const bytes = randomBytes(32);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBe(32);
    
    // Check that we're getting random data (this is a very basic test)
    const bytes2 = randomBytes(32);
    expect(Buffer.from(bytes).toString('hex')).not.toBe(Buffer.from(bytes2).toString('hex'));
  });

  it('should properly import and use @stablelib/sha512', () => {
    const data = new TextEncoder().encode('test data');
    const hash = new SHA512().update(data).digest();
    
    expect(hash).toBeInstanceOf(Uint8Array);
    expect(hash.length).toBe(64); // SHA-512 produces a 64-byte hash
  });

  it('should properly import and use @stablelib/x25519', () => {
    const aliceKeyPair = x25519.generateKeyPair();
    const bobKeyPair = x25519.generateKeyPair();
    
    expect(aliceKeyPair.publicKey).toBeInstanceOf(Uint8Array);
    expect(aliceKeyPair.secretKey).toBeInstanceOf(Uint8Array);
    expect(aliceKeyPair.publicKey.length).toBe(32);
    expect(aliceKeyPair.secretKey.length).toBe(32);
    
    // X25519 key exchange should work in both directions
    const aliceSharedKey = x25519.sharedKey(aliceKeyPair.secretKey, bobKeyPair.publicKey);
    const bobSharedKey = x25519.sharedKey(bobKeyPair.secretKey, aliceKeyPair.publicKey);
    
    expect(Buffer.from(aliceSharedKey).toString('hex')).toBe(Buffer.from(bobSharedKey).toString('hex'));
  });
}); 