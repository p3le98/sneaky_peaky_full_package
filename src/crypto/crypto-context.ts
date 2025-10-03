import { SecurityLevel } from '../types/message-types';

export interface CryptoContext {
  /**
   * Encrypt a message
   */
  encryptMessage(
    content: string | Uint8Array,
    recipientId: string,
    securityLevel: SecurityLevel
  ): Promise<Uint8Array>;

  /**
   * Decrypt a message
   */
  decryptMessage(
    encryptedData: Uint8Array,
    senderId: string,
    securityLevel: SecurityLevel
  ): Promise<any>;

  /**
   * Initialize the crypto context
   */
  initialize(options?: {
    requireQuantumResistance?: boolean;
    useHardwareSecurity?: boolean;
  }): Promise<void>;

  /**
   * Check if quantum resistance is supported
   */
  isQuantumResistanceSupported(): boolean;
}

/**
 * Type guard to validate that a CryptoContext implementation has all required methods.
 * This ensures runtime safety when using the crypto context.
 */
export function isValidCryptoContext(obj: any): obj is CryptoContext & { 
  encryptMessage: Function, 
  decryptMessage: Function 
} {
  return (
    obj &&
    typeof obj.encryptMessage === 'function' &&
    typeof obj.decryptMessage === 'function'
  );
} 