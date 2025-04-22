/**
 * Mock implementation of expo-secure-store
 */

export interface SecureStoreOptions {
  keychainService?: string;
  keychainAccessible?: number;
  requireAuthentication?: boolean;
  authenticationPrompt?: string;
}

// Mock storage using a Map
const secureStorage = new Map<string, string>();

export const SecureStore = {
  // Constants
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  ALWAYS_THIS_DEVICE_ONLY: 2,
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 3,
  
  /**
   * Store a key-value pair securely
   */
  async setItemAsync(
    key: string,
    value: string,
    options?: SecureStoreOptions
  ): Promise<void> {
    secureStorage.set(key, value);
    return Promise.resolve();
  },

  /**
   * Get a value for a stored key
   */
  async getItemAsync(
    key: string,
    options?: SecureStoreOptions
  ): Promise<string | null> {
    return Promise.resolve(secureStorage.get(key) || null);
  },

  /**
   * Delete a key-value pair
   */
  async deleteItemAsync(
    key: string,
    options?: SecureStoreOptions
  ): Promise<void> {
    secureStorage.delete(key);
    return Promise.resolve();
  },

  /**
   * Check if a key exists in the store
   */
  async isAvailableAsync(): Promise<boolean> {
    return Promise.resolve(true);
  }
};

export default {
  SecureStore
}; 