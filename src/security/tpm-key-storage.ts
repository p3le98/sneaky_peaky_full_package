/**
 * Interface for TPM key storage operations
 */

export interface TPMKeyStorage {
  /**
   * Store a cryptographic key in the TPM
   * @param keyId Unique identifier for the key
   * @param key The key data to store
   */
  storeKey(keyId: string, key: Uint8Array): Promise<void>;
  
  /**
   * Retrieve a key from the TPM
   * @param keyId Unique identifier for the key
   * @returns The key data
   */
  retrieveKey(keyId: string): Promise<Uint8Array>;
  
  /**
   * Delete a key from the TPM
   * @param keyId Unique identifier for the key
   */
  deleteKey(keyId: string): Promise<void>;
}

/**
 * Basic implementation of TPM key storage
 */
export class BasicTPMKeyStorage implements TPMKeyStorage {
  private keyStore = new Map<string, Uint8Array>();
  
  async storeKey(keyId: string, key: Uint8Array): Promise<void> {
    this.keyStore.set(keyId, key);
    return Promise.resolve();
  }
  
  async retrieveKey(keyId: string): Promise<Uint8Array> {
    const key = this.keyStore.get(keyId);
    if (!key) {
      throw new Error(`Key not found: ${keyId}`);
    }
    return Promise.resolve(key);
  }
  
  async deleteKey(keyId: string): Promise<void> {
    this.keyStore.delete(keyId);
    return Promise.resolve();
  }
} 