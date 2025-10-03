/**
 * HMAC implementation for message authentication
 */
export class HMAC {
  /**
   * Create an HMAC for a message
   */
  async create(key, message) {
    try {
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
    } catch (error) {
      console.error('Error creating HMAC:', error);
      throw error;
    }
  }

  /**
   * Verify an HMAC for a message
   */
  async verify(key, message, signature) {
    try {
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
    } catch (error) {
      console.error('Error verifying HMAC:', error);
      throw error;
    }
  }
} 