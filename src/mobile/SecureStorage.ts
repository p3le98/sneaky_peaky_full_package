import { SecureStore } from '../mocks/expo-secure-store';
import { Platform } from 'react-native';

/**
 * BSI-TR-03111 compliant mobile key storage implementation
 * @warning Uses Android Keystore/iOS Secure Enclave
 */
export class MobileKeyManager {
  private static readonly KEYCHAIN_SERVICE = 'SneakyPeakyBSI';
  private static readonly KEY_PREFIX = 'pqc_key_';

  /**
   * Stores a cryptographic key securely using platform-specific secure storage
   * @param key - The key to store
   * @param keyId - Unique identifier for the key
   * @throws Error if key storage fails
   */
  static async storeKey(key: string, keyId: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(
        `${this.KEY_PREFIX}${keyId}`,
        key,
        {
          keychainService: this.KEYCHAIN_SERVICE,
          requireAuthentication: true, // Biometric authentication required
          authenticationPrompt: 'Authenticate to access secure storage',
          keychainAccessible: Platform.select({
            ios: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
            android: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
          }),
        }
      );
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      throw new Error(`Failed to store key: ${errorMessage}`);
    }
  }

  /**
   * Retrieves a stored key from secure storage
   * @param keyId - Unique identifier for the key
   * @returns The stored key
   * @throws Error if key retrieval fails
   */
  static async getKey(keyId: string): Promise<string> {
    try {
      const key = await SecureStore.getItemAsync(
        `${this.KEY_PREFIX}${keyId}`,
        {
          keychainService: this.KEYCHAIN_SERVICE,
          requireAuthentication: true,
          authenticationPrompt: 'Authenticate to access secure storage',
        }
      );
      
      if (!key) {
        throw new Error('Key not found');
      }
      
      return key;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      throw new Error(`Failed to retrieve key: ${errorMessage}`);
    }
  }

  /**
   * Deletes a stored key from secure storage
   * @param keyId - Unique identifier for the key
   * @throws Error if key deletion fails
   */
  static async deleteKey(keyId: string): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(
        `${this.KEY_PREFIX}${keyId}`,
        {
          keychainService: this.KEYCHAIN_SERVICE,
        }
      );
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      throw new Error(`Failed to delete key: ${errorMessage}`);
    }
  }
} 