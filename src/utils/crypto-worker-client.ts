/**
 * Crypto Worker Client
 * 
 * A utility module that provides a clean interface for interacting with 
 * the key worker to perform cryptographic operations off the main thread.
 */

/**
 * Security tier levels for the application
 */
export enum SecurityTier {
  ESSENTIAL = 'essential',
  ENHANCED = 'enhanced',
  MAXIMUM = 'maximum'
}

/**
 * CryptoWorkerClient class for interacting with the key worker
 */
export class CryptoWorkerClient {
  private worker: Worker;
  private messageHandlers: Map<string, (data: any) => void>;
  private messageCounter: number;
  
  /**
   * Creates a new CryptoWorkerClient instance
   * @param workerPath Path to the worker script (defaults to key-worker.js)
   */
  constructor(workerPath: string = 'workers/key-worker.js') {
    this.worker = new Worker(workerPath);
    this.messageHandlers = new Map();
    this.messageCounter = 0;
    
    this.worker.onmessage = (event) => {
      const { messageId, ...data } = event.data;
      if (messageId && this.messageHandlers.has(messageId)) {
        const handler = this.messageHandlers.get(messageId);
        if (handler) {
          handler(data);
          this.messageHandlers.delete(messageId);
        }
      }
    };
  }
  
  /**
   * Sends a message to the worker and returns a promise that resolves with the response
   * @param action Action to perform
   * @param data Data to send
   * @returns Promise that resolves with the response
   */
  private sendMessage<T>(action: string, data: any): Promise<T> {
    return new Promise((resolve, reject) => {
      const messageId = `msg_${Date.now()}_${this.messageCounter++}`;
      
      this.messageHandlers.set(messageId, (response) => {
        if (response.success) {
          resolve(response as unknown as T);
        } else {
          reject(new Error(response.error || 'Unknown error'));
        }
      });
      
      this.worker.postMessage({
        messageId,
        action,
        data
      });
    });
  }
  
  /**
   * Derives a cryptographic key from a password using PBKDF2
   * This operation runs in the worker to avoid blocking the main thread
   * 
   * @param password Password to derive key from
   * @param salt Salt for key derivation (must be at least 16 bytes)
   * @param options Optional parameters including security tier
   * @returns Promise resolving to the derived key as Base64
   */
  async deriveKeyFromPassword(
    password: string,
    salt: Uint8Array,
    options: {
      tier?: SecurityTier;
      iterations?: number;
    } = {}
  ): Promise<{
    keyBase64: string;
    benchmarkData: number;
  }> {
    return this.sendMessage('deriveKeyFromPassword', {
      password,
      salt,
      tier: options.tier || SecurityTier.ENHANCED,
      iterations: options.iterations
    });
  }
  
  /**
   * Encrypts data using a password-derived key
   * This operation runs in the worker to avoid blocking the main thread
   * 
   * @param data Data to encrypt
   * @param password Password to use for encryption
   * @param options Optional parameters including security tier
   * @returns Promise resolving to the encrypted data as Base64
   */
  async encryptWithPassword(
    data: ArrayBuffer | Uint8Array,
    password: string,
    options: {
      tier?: SecurityTier;
    } = {}
  ): Promise<{
    encryptedBase64: string;
    benchmarkData: number;
  }> {
    return this.sendMessage('encryptWithPassword', {
      data,
      password,
      tier: options.tier || SecurityTier.ENHANCED
    });
  }
  
  /**
   * Decrypts data encrypted with encryptWithPassword
   * This operation runs in the worker to avoid blocking the main thread
   * 
   * @param encryptedBase64 Encrypted data as Base64
   * @param password Password to use for decryption
   * @param options Optional parameters including security tier
   * @returns Promise resolving to the decrypted data as Base64
   */
  async decryptWithPassword(
    encryptedBase64: string,
    password: string,
    options: {
      tier?: SecurityTier;
    } = {}
  ): Promise<{
    decryptedBase64: string;
    benchmarkData: number;
  }> {
    return this.sendMessage('decryptWithPassword', {
      encryptedBase64,
      password,
      tier: options.tier || SecurityTier.ENHANCED
    });
  }
  
  /**
   * Gets benchmark data for PBKDF operations
   * @returns Promise resolving to benchmark data
   */
  async getPBKDFBenchmarkData(): Promise<{
    operations: number;
    totalTime: number;
    lastOperationTime: number;
    averageTime: number;
  }> {
    return this.sendMessage('getPBKDFBenchmarkData', {});
  }
  
  /**
   * Converts a Base64 string to an ArrayBuffer
   * Utility function for working with worker responses
   * 
   * @param base64 Base64 string to convert
   * @returns ArrayBuffer containing the decoded data
   */
  static base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }
  
  /**
   * Converts an ArrayBuffer to a Base64 string
   * Utility function for working with worker payloads
   * 
   * @param buffer ArrayBuffer to convert
   * @returns Base64 string representation
   */
  static arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
  
  /**
   * Converts a Base64 string to text
   * Utility function for working with decrypted text data
   * 
   * @param base64 Base64 string to convert
   * @returns Decoded text
   */
  static base64ToText(base64: string): string {
    const buffer = this.base64ToArrayBuffer(base64);
    return new TextDecoder().decode(buffer);
  }
  
  /**
   * Converts text to a Base64 string
   * Utility function for preparing text data for encryption
   * 
   * @param text Text to convert
   * @returns Base64 string representation
   */
  static textToBase64(text: string): string {
    const buffer = new TextEncoder().encode(text);
    return this.arrayBufferToBase64(buffer);
  }
} 