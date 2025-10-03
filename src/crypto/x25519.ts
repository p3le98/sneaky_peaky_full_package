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
  async generateKeyPair(): Promise<{ publicKey: Uint8Array; privateKey: Uint8Array }> {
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
      publicKey: new Uint8Array(publicKey),
      privateKey: new Uint8Array(privateKey)
    };
  }

  /**
   * Compute shared secret using private key and peer's public key
   * @param privateKey - Our private key
   * @param peerPublicKey - Peer's public key
   * @returns Shared secret as Uint8Array
   */
  async getSharedSecret(
    privateKey: Uint8Array,
    peerPublicKey: Uint8Array
  ): Promise<Uint8Array> {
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

    return new Uint8Array(sharedSecret);
  }
} 