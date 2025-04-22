/**
 * Feature Detection and Polyfill Management
 * 
 * This module provides utilities for detecting browser feature support
 * and applying appropriate polyfills when needed.
 */

import { BrowserDetector } from './browser-detection';

/**
 * Feature detection result
 */
export interface FeatureSupport {
  webLocks: boolean;
  webCrypto: boolean;
  webCryptoCipher: boolean;
  webCryptoSign: boolean;
  webCryptoDerive: boolean;
  indexedDB: boolean;
  serviceWorker: boolean;
  webAssembly: boolean;
  secureContext: boolean;
}

/**
 * Feature detector for browser capabilities
 */
export class FeatureDetector {
  private browserDetector: BrowserDetector;
  
  constructor() {
    this.browserDetector = new BrowserDetector();
  }
  
  /**
   * Checks for required browser features
   * 
   * @returns Feature support information
   */
  detectFeatures(): FeatureSupport {
    return {
      // Web Locks API for concurrency control
      webLocks: 'locks' in navigator,
      
      // Web Crypto API and specific capabilities
      webCrypto: 'crypto' in window && 'subtle' in window.crypto,
      webCryptoCipher: this.detectCryptoCapability('encrypt', 'AES-GCM'),
      webCryptoSign: this.detectCryptoCapability('sign', 'RSASSA-PKCS1-v1_5'),
      webCryptoDerive: this.detectCryptoCapability('deriveBits', 'PBKDF2'),
      
      // Storage API
      indexedDB: 'indexedDB' in window,
      
      // Service Worker support
      serviceWorker: 'serviceWorker' in navigator,
      
      // WebAssembly support
      webAssembly: typeof WebAssembly === 'object',
      
      // Secure context (required for some crypto operations)
      secureContext: window.isSecureContext === true
    };
  }
  
  /**
   * Checks if a specific Web Crypto algorithm and operation is supported
   * 
   * @param operation - Crypto operation to check
   * @param algorithm - Algorithm to check
   * @returns True if supported
   */
  private detectCryptoCapability(operation: string, algorithm: string): boolean {
    try {
      return operation in window.crypto.subtle &&
             typeof (window.crypto.subtle as any)[operation] === 'function';
    } catch (error) {
      return false;
    }
  }
  
  /**
   * Checks if all required features are supported
   * 
   * @returns True if all required features are available
   */
  hasRequiredFeatures(): boolean {
    const features = this.detectFeatures();
    
    // Define the minimum required feature set
    return (
      features.webCrypto &&
      features.webCryptoCipher &&
      features.webCryptoSign &&
      features.webCryptoDerive &&
      features.indexedDB &&
      features.webAssembly
    );
  }
  
  /**
   * Checks for missing features and applies polyfills when possible
   * 
   * @returns Promise resolving when polyfills are applied
   */
  async checkAndPolyfill(): Promise<void> {
    const features = this.detectFeatures();
    
    // Apply polyfills for missing features
    if (!features.webLocks) {
      await WebLocksPolyfill.apply();
    }
    
    // Note: Some features like WebCrypto can't be fully polyfilled,
    // so we don't attempt it here
  }
  
  /**
   * Gets recommendations for missing features
   * 
   * @returns Array of recommendations for improving compatibility
   */
  getRecommendations(): string[] {
    const features = this.detectFeatures();
    const recommendations: string[] = [];
    
    if (!features.webCrypto) {
      recommendations.push('Your browser lacks Web Crypto API support. Please use a modern browser like Chrome, Firefox, or Edge.');
    }
    
    if (!features.secureContext) {
      recommendations.push('This page is not running in a secure context (HTTPS). Some security features will be unavailable.');
    }
    
    if (!features.serviceWorker && this.browserDetector.detectBrowser().isSafari) {
      recommendations.push('Safari has limited Service Worker support. Some offline features may not work properly.');
    }
    
    return recommendations;
  }
}

/**
 * Polyfill for Web Locks API
 */
export class WebLocksPolyfill {
  private static isApplied: boolean = false;
  private static locks: Map<string, { mode: string, queue: Array<() => void> }> = new Map();
  
  /**
   * Applies the Web Locks polyfill
   * @returns Promise that resolves when the polyfill is applied
   */
  static async apply(): Promise<void> {
    if (this.isApplied || 'locks' in navigator) {
      return;
    }
    
    // Create polyfill implementation
    const polyfill = {
      request: async <T>(name: string, options: any = {}, callback?: (lock: { name: string, mode: string }) => Promise<T> | T): Promise<T> => {
        // Handle overloaded function signatures
        if (typeof options === 'function') {
          callback = options as (lock: { name: string, mode: string }) => Promise<T> | T;
          options = {};
        }
        
        // Default options
        const mode = options.mode || 'exclusive';
        
        // Get or create lock entry
        if (!this.locks.has(name)) {
          this.locks.set(name, { 
            mode: 'none', 
            queue: [] 
          });
        }
        
        const lock = this.locks.get(name)!;
        
        // Create a promise to return
        return new Promise<T>((resolve, reject) => {
          // Function to execute when lock is available
          const executeCallback = async (): Promise<void> => {
            try {
              lock.mode = mode;
              
              // Execute callback with a mock lock object
              const result = await callback?.({ name, mode });
              resolve(result as T);
            } catch (error) {
              reject(error);
            } finally {
              // Release the lock
              lock.mode = 'none';
              
              // Process next in queue if any
              if (lock.queue.length > 0) {
                const next = lock.queue.shift();
                next?.();
              }
            }
          };
          
          // Check if lock is available
          if (lock.mode === 'none') {
            // Lock is free, acquire it
            executeCallback();
          } else {
            // Lock is held, queue the request
            lock.queue.push(executeCallback);
          }
        });
      },
      
      query: async (): Promise<{ held: Array<{ name: string, mode: string, clientId: string }>, pending: any[] }> => {
        // Return information about current locks
        const held: Array<{ name: string, mode: string, clientId: string }> = [];
        
        for (const [name, lock] of this.locks.entries()) {
          if (lock.mode !== 'none') {
            held.push({ name, mode: lock.mode, clientId: 'polyfill' });
          }
        }
        
        return { held, pending: [] };
      }
    };
    
    // Apply polyfill
    (navigator as any).locks = polyfill;
    this.isApplied = true;
  }
} 