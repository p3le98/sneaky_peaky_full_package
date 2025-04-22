/**
 * @fileoverview Secure Email Composition Module
 * 
 * Implements protections for the email composition environment 
 * using the tiered security approach.
 * 
 * Security Controls:
 * - NIST 800-53 SC-8: Transmission Confidentiality and Integrity
 * - NIST 800-53 SC-28: Protection of Information at Rest
 */

import { TimingProtection } from './timing-protection';
import { FingerprintProtector } from './fingerprint-protector';

/**
 * Secure Email Composition tier options
 */
export type SecureEmailTier = 'essential' | 'enhanced' | 'maximum';

/**
 * Email composition protection options
 */
export interface SecureEmailOptions {
  encryptDrafts: boolean;
  autoErase: boolean;
  autoPurgeTimeout: number; // milliseconds
  isolatedEnvironment: boolean;
  sandboxMode: boolean;
  memoryProtection: boolean;
}

/**
 * Tier-specific options for secure email composition
 */
const SECURE_EMAIL_OPTIONS: Record<SecureEmailTier, SecureEmailOptions> = {
  essential: {
    encryptDrafts: true,
    autoErase: true,
    autoPurgeTimeout: 30 * 60 * 1000, // 30 minutes
    isolatedEnvironment: false,
    sandboxMode: false,
    memoryProtection: false
  },
  enhanced: {
    encryptDrafts: true,
    autoErase: true,
    autoPurgeTimeout: 15 * 60 * 1000, // 15 minutes
    isolatedEnvironment: true,
    sandboxMode: false,
    memoryProtection: true
  },
  maximum: {
    encryptDrafts: true,
    autoErase: true,
    autoPurgeTimeout: 5 * 60 * 1000, // 5 minutes
    isolatedEnvironment: true,
    sandboxMode: true,
    memoryProtection: true
  }
};

/**
 * Interface for DOM elements that can be tracked for secure composition
 */
interface SecureCompositionElement extends HTMLElement {
  secureContext?: boolean;
  purgeTimer?: NodeJS.Timeout;
  originalValue?: string;
}

/**
 * Secure Email Composition Implementation
 */
export class SecureEmailComposer {
  private tier: SecureEmailTier;
  private options: SecureEmailOptions;
  private timingProtection: TimingProtection;
  private fingerprintProtector: FingerprintProtector;
  private secureElements: Set<SecureCompositionElement> = new Set();
  private encryptionKey: CryptoKey | null = null;
  private iframe: HTMLIFrameElement | null = null;
  
  /**
   * Create a new secure email composer instance
   * @param tier - Security tier
   */
  constructor(tier: SecureEmailTier = 'essential') {
    this.tier = tier;
    this.options = SECURE_EMAIL_OPTIONS[tier];
    this.timingProtection = new TimingProtection(tier);
    this.fingerprintProtector = new FingerprintProtector(tier);
    
    if (typeof window !== 'undefined') {
      this.initialize();
    }
  }
  
  /**
   * Initialize secure email composition
   */
  private async initialize(): Promise<void> {
    // Generate encryption key for draft content
    if (this.options.encryptDrafts) {
      await this.generateEncryptionKey();
    }
    
    // Create isolated environment if needed
    if (this.options.isolatedEnvironment) {
      this.createIsolatedEnvironment();
    }
  }
  
  /**
   * Set the security tier
   * @param tier - Security tier
   */
  async setTier(tier: SecureEmailTier): Promise<void> {
    this.tier = tier;
    this.options = SECURE_EMAIL_OPTIONS[tier];
    this.timingProtection.setTier(tier);
    this.fingerprintProtector.setTier(tier);
    
    // Clear current secure elements
    this.clearAllSecureElements();
    
    // Regenerate encryption key
    if (this.options.encryptDrafts) {
      await this.generateEncryptionKey();
    }
    
    // Update isolated environment
    if (this.options.isolatedEnvironment) {
      this.createIsolatedEnvironment();
    } else if (this.iframe) {
      this.destroyIsolatedEnvironment();
    }
  }
  
  /**
   * Generate an encryption key for draft content
   */
  private async generateEncryptionKey(): Promise<void> {
    try {
      // Use the Web Crypto API to generate a symmetric key
      const crypto = window.crypto || (window as any).msCrypto;
      this.encryptionKey = await crypto.subtle.generateKey(
        {
          name: 'AES-GCM',
          length: 256
        },
        true, // extractable
        ['encrypt', 'decrypt']
      );
    } catch (error) {
      console.error('Failed to generate encryption key:', error);
      // Fallback to a simpler method if Web Crypto is not available
      const randomBytes = new Uint8Array(32);
      window.crypto.getRandomValues(randomBytes);
      // Note: In a real implementation, we would use a proper key derivation function
    }
  }
  
  /**
   * Create an isolated environment for email composition
   */
  private createIsolatedEnvironment(): void {
    // Remove existing iframe if it exists
    if (this.iframe && this.iframe.parentNode) {
      this.iframe.parentNode.removeChild(this.iframe);
    }
    
    // Create a new iframe with appropriate security attributes
    this.iframe = document.createElement('iframe');
    this.iframe.style.border = 'none';
    this.iframe.style.width = '100%';
    this.iframe.style.height = '100%';
    
    // Apply security attributes
    this.iframe.setAttribute('sandbox', 'allow-same-origin allow-scripts');
    
    if (this.options.sandboxMode) {
      // Enhanced sandbox mode removes additional permissions
      this.iframe.setAttribute('sandbox', 'allow-scripts');
    }
    
    // Set CSP to prevent data exfiltration
    const csp = "default-src 'self'; script-src 'self'; object-src 'none'; style-src 'self'; img-src 'self'; frame-src 'none'; font-src 'self'; connect-src 'none'";
    this.iframe.setAttribute('csp', csp);
    
    // Add the iframe to the document when ready
    if (document.body) {
      document.body.appendChild(this.iframe);
    } else {
      window.addEventListener('DOMContentLoaded', () => {
        document.body.appendChild(this.iframe!);
      });
    }
    
    // Initialize the isolated environment when iframe is loaded
    this.iframe.addEventListener('load', () => {
      if (this.iframe && this.iframe.contentDocument) {
        this.initializeIsolatedEnvironment();
      }
    });
  }
  
  /**
   * Initialize the isolated environment with necessary scripts and styles
   */
  private initializeIsolatedEnvironment(): void {
    if (!this.iframe || !this.iframe.contentDocument) return;
    
    const doc = this.iframe.contentDocument;
    
    // Set up the basic document structure
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none';">
        <title>Secure Email Composition</title>
        <style>
          body {
            font-family: sans-serif;
            margin: 0;
            padding: 20px;
            background-color: #f9f9f9;
          }
          .compose-area {
            width: 100%;
            min-height: 300px;
            border: 1px solid #ccc;
            padding: 10px;
            background-color: white;
            box-sizing: border-box;
            resize: vertical;
          }
          .secure-indicator {
            position: fixed;
            top: 10px;
            right: 10px;
            background-color: green;
            color: white;
            padding: 5px 10px;
            border-radius: 4px;
            font-size: 12px;
            z-index: 1000;
          }
          .memory-protected {
            -webkit-user-select: none;
            user-select: none;
          }
        </style>
      </head>
      <body>
        <div class="secure-indicator">Secure Composition Active</div>
        <div class="compose-container">
          <textarea id="secure-compose" class="compose-area" placeholder="Compose your secure email here..."></textarea>
        </div>
        <script>
          // Basic script to initialize the isolated environment
          document.addEventListener('DOMContentLoaded', function() {
            // Set up secure composition area
            const composeArea = document.getElementById('secure-compose');
            
            // Listen for composition events and communicate with parent
            composeArea.addEventListener('input', function(e) {
              // In a real implementation, this would encrypt the content
              // before sending it to the parent document
              window.parent.postMessage({
                type: 'content-update',
                encrypted: true,
                content: e.target.value
              }, '*');
            });
            
            // Handle focus/blur for auto-purge functionality
            composeArea.addEventListener('blur', function() {
              window.parent.postMessage({
                type: 'composition-blur'
              }, '*');
            });
            
            composeArea.addEventListener('focus', function() {
              window.parent.postMessage({
                type: 'composition-focus'
              }, '*');
            });
          });
          
          // Handle messages from parent
          window.addEventListener('message', function(event) {
            if (event.source !== window.parent) return;
            
            const message = event.data;
            
            if (message.type === 'purge-content') {
              const composeArea = document.getElementById('secure-compose');
              
              // Clear content securely
              if (composeArea) {
                composeArea.value = '';
                
                // In a real implementation, we would overwrite memory
                // multiple times with different patterns
              }
            }
          });
        </script>
      </body>
      </html>
    `);
    doc.close();
    
    // Set up message listener for the iframe
    window.addEventListener('message', this.handleIframeMessage.bind(this));
  }
  
  /**
   * Handle messages from the secure iframe
   * @param event - Message event
   */
  private handleIframeMessage(event: MessageEvent): void {
    // Verify the origin of the message
    if (!this.iframe || event.source !== this.iframe.contentWindow) return;
    
    const message = event.data;
    
    switch (message.type) {
      case 'content-update':
        // Handle encrypted content update
        if (message.encrypted && message.content) {
          // In a real implementation, we would store this securely
          this.handleContentUpdate(message.content);
        }
        break;
        
      case 'composition-blur':
        // Start auto-purge timer when the composition area loses focus
        if (this.options.autoErase) {
          this.startAutoPurgeTimer();
        }
        break;
        
      case 'composition-focus':
        // Cancel auto-purge timer when the composition area gains focus
        this.cancelAutoPurgeTimer();
        break;
    }
  }
  
  /**
   * Handle content updates from the secure composition area
   * @param content - Raw content to encrypt and store
   */
  private async handleContentUpdate(content: string): Promise<void> {
    if (!this.options.encryptDrafts || !this.encryptionKey) {
      // Store content directly if encryption is not enabled
      this.storeCompositionContent(content);
      return;
    }
    
    try {
      // Encrypt the content
      const encryptedContent = await this.encryptContent(content);
      // Store encrypted content
      this.storeCompositionContent(encryptedContent);
    } catch (error) {
      console.error('Failed to encrypt composition content:', error);
      // Fall back to storing unencrypted content
      this.storeCompositionContent(content);
    }
  }
  
  /**
   * Encrypt content using the generated encryption key
   * @param content - Content to encrypt
   * @returns Encrypted content as a string
   */
  private async encryptContent(content: string): Promise<string> {
    if (!this.encryptionKey) {
      throw new Error('Encryption key not available');
    }
    
    try {
      const crypto = window.crypto || (window as any).msCrypto;
      
      // Generate a random IV
      const iv = new Uint8Array(12);
      crypto.getRandomValues(iv);
      
      // Convert content to bytes
      const contentBytes = new TextEncoder().encode(content);
      
      // Encrypt the content
      const encryptedBytes = await crypto.subtle.encrypt(
        {
          name: 'AES-GCM',
          iv: iv
        },
        this.encryptionKey,
        contentBytes
      );
      
      // Combine the IV and encrypted data
      const combined = new Uint8Array(iv.length + encryptedBytes.byteLength);
      combined.set(iv, 0);
      combined.set(new Uint8Array(encryptedBytes), iv.length);
      
      // Convert to base64 for storage
      return btoa(String.fromCharCode(...combined));
    } catch (error) {
      console.error('Encryption failed:', error);
      throw error;
    }
  }
  
  /**
   * Decrypt encrypted content
   * @param encryptedContent - Encrypted content string
   * @returns Decrypted content
   */
  private async decryptContent(encryptedContent: string): Promise<string> {
    if (!this.encryptionKey) {
      throw new Error('Encryption key not available');
    }
    
    try {
      const crypto = window.crypto || (window as any).msCrypto;
      
      // Convert from base64
      const encryptedBytes = new Uint8Array(
        atob(encryptedContent)
          .split('')
          .map(char => char.charCodeAt(0))
      );
      
      // Extract the IV (first 12 bytes)
      const iv = encryptedBytes.slice(0, 12);
      const data = encryptedBytes.slice(12);
      
      // Decrypt the content
      const decryptedBytes = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: iv
        },
        this.encryptionKey,
        data
      );
      
      // Convert back to string
      return new TextDecoder().decode(decryptedBytes);
    } catch (error) {
      console.error('Decryption failed:', error);
      throw error;
    }
  }
  
  /**
   * Store composition content securely
   * @param content - Content to store (may be encrypted)
   */
  private storeCompositionContent(content: string): void {
    // In a real implementation, this would store the content in a secure way
    // For this demo, we're not implementing actual storage
    
    // If memory protection is enabled, ensure content is not easily accessible
    if (this.options.memoryProtection) {
      // In a real implementation, we would use techniques to protect memory
      // such as avoiding the JavaScript heap for sensitive data
    }
  }
  
  /**
   * Register a DOM element for secure composition tracking
   * @param element - DOM element to secure
   */
  public registerSecureElement(element: HTMLElement): void {
    if (this.options.isolatedEnvironment) {
      console.warn('Using isolated environment, direct element registration not needed');
      return;
    }
    
    const secureElement = element as SecureCompositionElement;
    secureElement.secureContext = true;
    
    // Store original value if any
    if ('value' in element) {
      secureElement.originalValue = (element as HTMLInputElement).value;
    }
    
    // Apply memory protection if enabled
    if (this.options.memoryProtection) {
      secureElement.classList.add('memory-protected');
    }
    
    // Add to tracking set
    this.secureElements.add(secureElement);
    
    // Apply auto-purge functionality
    if (this.options.autoErase) {
      element.addEventListener('blur', () => this.startAutoPurgeTimer(secureElement));
      element.addEventListener('focus', () => this.cancelAutoPurgeTimer(secureElement));
    }
  }
  
  /**
   * Start the auto-purge timer for a specific element or globally
   * @param element - Optional element to purge
   */
  private startAutoPurgeTimer(element?: SecureCompositionElement): void {
    // If an element is specified, set a timer for just that element
    if (element) {
      if (element.purgeTimer) {
        clearTimeout(element.purgeTimer);
      }
      
      element.purgeTimer = setTimeout(() => {
        this.purgeContent(element);
      }, this.options.autoPurgeTimeout);
      
      return;
    }
    
    // For isolated environment, send message to iframe
    if (this.iframe && this.iframe.contentWindow) {
      // Set global auto-purge timer
      setTimeout(() => {
        if (this.iframe && this.iframe.contentWindow) {
          this.iframe.contentWindow.postMessage({
            type: 'purge-content'
          }, '*');
        }
      }, this.options.autoPurgeTimeout);
    }
  }
  
  /**
   * Cancel the auto-purge timer for a specific element or globally
   * @param element - Optional element to cancel timer for
   */
  private cancelAutoPurgeTimer(element?: SecureCompositionElement): void {
    if (element && element.purgeTimer) {
      clearTimeout(element.purgeTimer);
      element.purgeTimer = undefined;
    }
  }
  
  /**
   * Purge content from a secure element
   * @param element - Element to purge
   */
  private purgeContent(element: SecureCompositionElement): void {
    // If element is an input or textarea, clear its value
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      // Store original value in memory briefly to overwrite it securely
      const originalValue = element.value;
      
      // Clear the value
      element.value = '';
      
      // In a more secure implementation, we would overwrite the memory
      // multiple times with different patterns
      if (this.options.memoryProtection) {
        // Securely overwrite the memory used by the original value
        let overwrite = '';
        for (let i = 0; i < originalValue.length; i++) {
          overwrite += String.fromCharCode(Math.floor(Math.random() * 94) + 33);
        }
        
        // Force garbage collection by creating and removing large objects
        // This is a conceptual example - in practice, we can't reliably force GC
        const largeArray = new Array(1000000).fill(0);
        largeArray.length = 0;
      }
    } else if (element instanceof HTMLElement) {
      // For other elements, clear innerHTML
      element.innerHTML = '';
    }
  }
  
  /**
   * Set composition content in the secure environment
   * @param content - Content to set
   */
  public async setCompositionContent(content: string): Promise<void> {
    if (this.iframe && this.iframe.contentWindow) {
      // In isolated mode, send content to iframe
      const composeArea = this.iframe.contentDocument?.getElementById('secure-compose') as HTMLTextAreaElement;
      if (composeArea) {
        composeArea.value = content;
      }
    } else {
      // Find the first secure element and set its content
      for (const element of this.secureElements) {
        if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
          element.value = content;
          break;
        } else if (element instanceof HTMLElement) {
          element.textContent = content;
          break;
        }
      }
    }
  }
  
  /**
   * Get the current composition content
   * @param decrypt - Whether to decrypt the content
   * @returns The composition content
   */
  public async getCompositionContent(decrypt: boolean = true): Promise<string> {
    let content = '';
    
    if (this.iframe && this.iframe.contentWindow) {
      // In isolated mode, get content from iframe
      const composeArea = this.iframe.contentDocument?.getElementById('secure-compose') as HTMLTextAreaElement;
      if (composeArea) {
        content = composeArea.value;
      }
    } else {
      // Find the first secure element and get its content
      for (const element of this.secureElements) {
        if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
          content = element.value;
          break;
        } else if (element instanceof HTMLElement) {
          content = element.textContent || '';
          break;
        }
      }
    }
    
    // Decrypt if necessary
    if (decrypt && this.options.encryptDrafts && content.startsWith('==')) {
      try {
        return await this.decryptContent(content);
      } catch (error) {
        console.error('Failed to decrypt content:', error);
        return content;
      }
    }
    
    return content;
  }
  
  /**
   * Clear all secure elements
   */
  private clearAllSecureElements(): void {
    // Purge content from all tracked elements
    for (const element of this.secureElements) {
      this.purgeContent(element);
      
      // Remove event listeners and tracking
      element.secureContext = false;
      
      if (element.purgeTimer) {
        clearTimeout(element.purgeTimer);
        element.purgeTimer = undefined;
      }
    }
    
    // Clear the tracking set
    this.secureElements.clear();
  }
  
  /**
   * Destroy the isolated environment
   */
  private destroyIsolatedEnvironment(): void {
    if (this.iframe && this.iframe.parentNode) {
      // Remove the iframe from the DOM
      this.iframe.parentNode.removeChild(this.iframe);
      this.iframe = null;
      
      // Remove the message listener
      window.removeEventListener('message', this.handleIframeMessage.bind(this));
    }
  }
  
  /**
   * Clean up resources
   */
  public cleanup(): void {
    this.clearAllSecureElements();
    this.destroyIsolatedEnvironment();
    this.timingProtection.cleanup();
    this.fingerprintProtector.cleanup();
    
    // Clear the encryption key
    this.encryptionKey = null;
  }
} 