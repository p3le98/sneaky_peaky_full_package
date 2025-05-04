import { Buffer } from 'buffer';

/**
 * X25519 Key Exchange Implementation
 * Provides secure key exchange functionality for the Enhanced security tier
 */
export class X25519 {
  private readonly KEY_LENGTH = 32;

  /**
   * Generate a new X25519 key pair
   * @returns Object containing public and private keys
   */
  async generateKeyPair(): Promise<{ publicKey: Buffer; privateKey: Buffer }> {
    const keyPair = await window.crypto.subtle.generateKey(
      {
        name: 'ECDH',
        namedCurve: 'X25519'
      },
      true,
      ['deriveKey', 'deriveBits']
    );

    const publicKey = await window.crypto.subtle.exportKey(
      'raw',
      keyPair.publicKey
    );
    const privateKey = await window.crypto.subtle.exportKey(
      'pkcs8',
      keyPair.privateKey
    );

    return {
      publicKey: Buffer.from(publicKey),
      privateKey: Buffer.from(privateKey)
    };
  }

  /**
   * Compute shared secret using private key and peer's public key
   * @param privateKey - Our private key
   * @param peerPublicKey - Peer's public key
   * @returns Shared secret as Buffer
   */
  async computeSharedSecret(
    privateKey: Buffer,
    peerPublicKey: Buffer
  ): Promise<Buffer> {
    // Import private key
    const privKey = await window.crypto.subtle.importKey(
      'pkcs8',
      privateKey,
      {
        name: 'ECDH',
        namedCurve: 'X25519'
      },
      false,
      ['deriveKey', 'deriveBits']
    );

    // Import peer's public key
    const pubKey = await window.crypto.subtle.importKey(
      'raw',
      peerPublicKey,
      {
        name: 'ECDH',
        namedCurve: 'X25519'
      },
      false,
      []
    );

    // Derive shared secret
    const sharedSecret = await window.crypto.subtle.deriveBits(
      {
        name: 'ECDH',
        public: pubKey
      },
      privKey,
      256
    );

    return Buffer.from(sharedSecret);
  }

  /**
   * Verify that a public key is valid
   * @param publicKey - Public key to verify
   * @returns True if valid, false otherwise
   */
  isValidPublicKey(publicKey: Buffer): boolean {
    return publicKey.length === this.KEY_LENGTH;
  }

  /**
   * Convert a public key to string format
   * @param publicKey - Public key to convert
   * @returns Base64 encoded public key
   */
  publicKeyToString(publicKey: Buffer): string {
    return publicKey.toString('base64');
  }

  /**
   * Parse a public key from string format
   * @param publicKeyStr - Base64 encoded public key
   * @returns Public key as Buffer
   */
  publicKeyFromString(publicKeyStr: string): Buffer {
    return Buffer.from(publicKeyStr, 'base64');
  }
} 