/**
 * HMAC implementation for message authentication
 */
export class HMAC {
  /**
   * Create an HMAC for a message
   */
  async create(key: Uint8Array, message: Uint8Array): Promise<Uint8Array> {
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      key,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    
    const signature = await crypto.subtle.sign(
      'HMAC',
      cryptoKey,
      message
    );
    
    return new Uint8Array(signature);
  }

  /**
   * Verify an HMAC for a message
   */
  async verify(key: Uint8Array, message: Uint8Array, signature: Uint8Array): Promise<boolean> {
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      key,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    
    return crypto.subtle.verify(
      'HMAC',
      cryptoKey,
      signature,
      message
    );
  }
} 