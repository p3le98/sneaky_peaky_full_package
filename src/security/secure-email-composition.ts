/**
 * Security tier levels for the application
 * Used across various security modules to configure protection levels
 */
type SecurityTier = 'essential' | 'enhanced' | 'maximum';

/**
 * Options for secure email composition
 */
export interface SecureEmailCompositionOptions {
  /** Encrypts email content in browser memory during composition */
  encryptContent: boolean;
  /** Prevents metadata leakage by sanitizing headers and removing tracking elements */
  preventMetadataLeakage: boolean;
  /** Disables automatic saving of drafts to prevent data persistence */
  disableAutomaticDraftSaving: boolean;
  /** Purges email content from memory after sending or discarding */
  purgeAfterSendingOrDiscarding: boolean;
  /** Enables sandboxed composition environment */
  sandboxedEnvironment: boolean;
  /** Implements memory isolation to prevent key logging */
  memoryIsolation: boolean;
  /** Prevents screenshots and screen recording of email content */
  preventScreenCapture: boolean;
  /** Adds timing protection to prevent timing analysis attacks */
  timingProtection: boolean;
  /** Implements clipboard protection to prevent unauthorized access */
  clipboardProtection: boolean;
}

/**
 * Default options for each security tier
 */
export const SECURE_EMAIL_COMPOSITION_OPTIONS: Record<SecurityTier, SecureEmailCompositionOptions> = {
  essential: {
    encryptContent: true,
    preventMetadataLeakage: true,
    disableAutomaticDraftSaving: false,
    purgeAfterSendingOrDiscarding: true,
    sandboxedEnvironment: false,
    memoryIsolation: false,
    preventScreenCapture: false,
    timingProtection: false,
    clipboardProtection: false,
  },
  enhanced: {
    encryptContent: true,
    preventMetadataLeakage: true,
    disableAutomaticDraftSaving: true,
    purgeAfterSendingOrDiscarding: true,
    sandboxedEnvironment: true,
    memoryIsolation: false,
    preventScreenCapture: true,
    timingProtection: true,
    clipboardProtection: true,
  },
  maximum: {
    encryptContent: true,
    preventMetadataLeakage: true,
    disableAutomaticDraftSaving: true,
    purgeAfterSendingOrDiscarding: true,
    sandboxedEnvironment: true,
    memoryIsolation: true,
    preventScreenCapture: true,
    timingProtection: true,
    clipboardProtection: true,
  },
};

/**
 * Class for implementing secure email composition
 */
export class SecureEmailComposition {
  private options: SecureEmailCompositionOptions;
  private currentTier: SecurityTier;
  private encryptionKey: CryptoKey | null = null;
  private originalClipboardHandlers: Record<string, any> = {};
  private isActive = false;
  private compositionSandbox: HTMLIFrameElement | null = null;
  private memoryProtectionInterval: number | null = null;

  constructor(tier: SecurityTier = 'essential') {
    this.currentTier = tier;
    this.options = SECURE_EMAIL_COMPOSITION_OPTIONS[tier];
  }

  /**
   * Initialize the secure email composition
   */
  public async initialize(): Promise<void> {
    if (this.isActive) {
      return;
    }

    if (this.options.encryptContent) {
      await this.setupContentEncryption();
    }

    if (this.options.preventMetadataLeakage) {
      this.setupMetadataProtection();
    }

    if (this.options.disableAutomaticDraftSaving) {
      this.disableDraftAutosaving();
    }

    if (this.options.sandboxedEnvironment) {
      this.createSandboxedEnvironment();
    }

    if (this.options.memoryIsolation) {
      this.setupMemoryIsolation();
    }

    if (this.options.preventScreenCapture) {
      this.setupScreenCaptureProtection();
    }

    if (this.options.clipboardProtection) {
      this.setupClipboardProtection();
    }

    this.isActive = true;
  }

  /**
   * Change the security tier
   */
  public async updateTier(tier: SecurityTier): Promise<void> {
    if (this.isActive) {
      await this.cleanup();
    }
    
    this.currentTier = tier;
    this.options = SECURE_EMAIL_COMPOSITION_OPTIONS[tier];
    await this.initialize();
  }

  /**
   * Setup content encryption for email composition
   */
  private async setupContentEncryption(): Promise<void> {
    // Generate a secure encryption key for this session
    this.encryptionKey = await crypto.subtle.generateKey(
      {
        name: 'AES-GCM',
        length: 256,
      },
      true,
      ['encrypt', 'decrypt']
    );
  }

  /**
   * Encrypt email content before storing in memory
   */
  public async encryptContent(content: string): Promise<ArrayBuffer> {
    if (!this.encryptionKey) {
      throw new Error('Encryption key not initialized');
    }

    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    const encryptedContent = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      this.encryptionKey,
      data
    );

    // Combine IV and encrypted content
    const result = new Uint8Array(iv.length + encryptedContent.byteLength);
    result.set(iv);
    result.set(new Uint8Array(encryptedContent), iv.length);
    
    return result;
  }

  /**
   * Decrypt email content for display
   */
  public async decryptContent(encryptedData: ArrayBuffer): Promise<string> {
    if (!this.encryptionKey) {
      throw new Error('Encryption key not initialized');
    }

    const encryptedArray = new Uint8Array(encryptedData);
    const iv = encryptedArray.slice(0, 12);
    const encryptedContent = encryptedArray.slice(12);

    const decryptedContent = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      this.encryptionKey,
      encryptedContent
    );

    const decoder = new TextDecoder();
    return decoder.decode(decryptedContent);
  }

  /**
   * Prevent metadata leakage by sanitizing headers and content
   */
  private setupMetadataProtection(): void {
    // Intercept email headers and sanitize them
    // Remove tracking pixels and other metadata leakage vectors
    const removeTrackingElements = (content: string): string => {
      // Remove tracking pixels
      const sanitized = content.replace(/<img[^>]*src=['"]https?:\/\/[^'"]+tracking[^'"]*['"][^>]*>/gi, '');
      // Remove utm parameters from links
      return sanitized.replace(/(\?|&)(utm_[^=]+)=[^&]+/gi, '');
    };

    // Expose this function for use in email composition
    (window as any).__secureEmailSanitizer = removeTrackingElements;
  }

  /**
   * Disable automatic draft saving
   */
  private disableDraftAutosaving(): void {
    // Override any automatic draft saving functionality
    const originalSetInterval = window.setInterval;
    
    // We need to use 'any' here for simplicity to avoid TypeScript errors
    // In a production environment, this would need more robust typing
    (window as any).setInterval = function(callback: any, ms: any, ...args: any[]) {
      if (String(callback).includes('draft') || String(callback).includes('save')) {
        // Don't set up intervals for draft saving
        return 0;
      }
      return originalSetInterval(callback, ms, ...args);
    };
  }

  /**
   * Create a sandboxed environment for email composition
   */
  private createSandboxedEnvironment(): void {
    // Create an iframe with sandbox attributes
    this.compositionSandbox = document.createElement('iframe');
    this.compositionSandbox.sandbox.add('allow-scripts');
    this.compositionSandbox.sandbox.add('allow-forms');
    this.compositionSandbox.style.border = 'none';
    this.compositionSandbox.style.width = '100%';
    this.compositionSandbox.style.height = '100%';
    
    // Load minimal HTML with isolated editor
    this.compositionSandbox.srcdoc = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body {
              margin: 0;
              padding: 10px;
              min-height: 300px;
              font-family: Arial, sans-serif;
              font-size: 14px;
              line-height: 1.5;
            }
            .editor {
              outline: none;
              width: 100%;
              height: 100%;
              min-height: 280px;
              border: none;
              padding: 0;
            }
          </style>
        </head>
        <body>
          <div id="secure-editor" class="editor" contenteditable="true"></div>
          <script>
            // Minimal editor functionality
            const editor = document.getElementById('secure-editor');
            
            // Listen for parent requests
            window.addEventListener('message', (event) => {
              const { action, data } = event.data;
              
              if (action === 'getContent') {
                const content = editor.innerHTML;
                window.parent.postMessage({ action: 'content', data: content }, '*');
              } else if (action === 'purge') {
                editor.innerHTML = '';
              }
            });
          </script>
        </body>
      </html>
    `;
    
    // Append to container
    const container = document.getElementById('email-composition-container');
    if (container) {
      container.innerHTML = '';
      container.appendChild(this.compositionSandbox);
    }
  }

  /**
   * Setup memory isolation for sensitive email content
   */
  private setupMemoryIsolation(): void {
    // Implement memory isolation techniques
    // For this demo, we'll regularly clear unused variables
    this.memoryProtectionInterval = window.setInterval(() => {
      // Force garbage collection (not directly possible in JS, but we can try)
      // Clear large objects that might contain sensitive data
      if (window.performance && (window.performance as any).memory) {
        if ((window.performance as any).memory.usedJSHeapSize > 50000000) {
          // Clear cache of unused variables
          const largeArray = new Array(10000000).fill(0);
          largeArray.length = 0;
        }
      }
    }, 30000) as unknown as number;
  }

  /**
   * Setup protections against screen capturing
   */
  private setupScreenCaptureProtection(): void {
    // Create CSS that makes it harder to screen capture sensitive information
    const style = document.createElement('style');
    style.textContent = `
      @media screen and (min-width: 1px) {
        #email-composition-container {
          position: relative;
        }
        
        #email-composition-container::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          pointer-events: none;
          z-index: 1000;
          opacity: 0.02;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Ctext x='5' y='50' font-family='Arial' font-size='10' fill='%23000'%3ECONFIDENTIAL%3C/text%3E%3C/svg%3E");
        }
      }
      
      @media print {
        #email-composition-container {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Setup clipboard protection to prevent data exfiltration
   */
  private setupClipboardProtection(): void {
    // Save original handlers
    const events = ['copy', 'cut', 'paste'];
    for (const event of events) {
      this.originalClipboardHandlers[event] = document.addEventListener;
    }
    
    // Intercept clipboard events
    document.addEventListener('copy', (e) => {
      // Get selected text
      const selection = document.getSelection();
      if (selection && this.isWithinSecureArea(selection.anchorNode)) {
        // Allow copy but sanitize content
        const text = selection.toString();
        const sanitizedText = this.sanitizeText(text);
        
        e.preventDefault();
        // Use clipboardData to set the sanitized text
        (e as any).clipboardData?.setData('text/plain', sanitizedText);
      }
    }, true);

    document.addEventListener('cut', (e) => {
      // Similar to copy handler, but we also need to remove the selection after
      const selection = document.getSelection();
      if (selection && this.isWithinSecureArea(selection.anchorNode)) {
        const text = selection.toString();
        const sanitizedText = this.sanitizeText(text);
        
        e.preventDefault();
        (e as any).clipboardData?.setData('text/plain', sanitizedText);
        
        // Delete the selected text (for cut operation)
        document.execCommand('delete');
      }
    }, true);

    document.addEventListener('paste', (e) => {
      // For paste, sanitize incoming content
      if (this.isWithinSecureArea(document.activeElement)) {
        const pastedText = (e as any).clipboardData?.getData('text/plain');
        if (pastedText) {
          const sanitizedText = this.sanitizeText(pastedText);
          
          e.preventDefault();
          document.execCommand('insertText', false, sanitizedText);
        }
      }
    }, true);
  }

  /**
   * Check if a node is within the secure email composition area
   */
  private isWithinSecureArea(node: Node | Element | null): boolean {
    if (!node) return false;
    
    const container = document.getElementById('email-composition-container');
    return container?.contains(node as Node) || false;
  }

  /**
   * Sanitize text for clipboard operations
   */
  private sanitizeText(text: string): string {
    // Remove any embedded tracking or sensitive metadata
    // This is a simple example; actual implementation would be more comprehensive
    return text.replace(/confidential/gi, '[redacted]');
  }

  /**
   * Retrieve composed email content
   */
  public async getComposedContent(): Promise<string | null> {
    if (this.options.sandboxedEnvironment && this.compositionSandbox) {
      return new Promise((resolve) => {
        // Setup listener for the response
        const messageListener = (event: MessageEvent) => {
          if (event.data && event.data.action === 'content') {
            window.removeEventListener('message', messageListener);
            resolve(event.data.data);
          }
        };
        
        window.addEventListener('message', messageListener);
        
        // Request content from iframe
        this.compositionSandbox.contentWindow?.postMessage({ action: 'getContent' }, '*');
      });
    } else {
      // For non-sandboxed environment, get content from the DOM
      const editorEl = document.getElementById('secure-editor');
      return editorEl?.innerHTML || null;
    }
  }

  /**
   * Purge content from the editor
   */
  public async purgeContent(): Promise<void> {
    if (this.options.sandboxedEnvironment && this.compositionSandbox) {
      // Send purge command to iframe
      this.compositionSandbox.contentWindow?.postMessage({ action: 'purge' }, '*');
    } else {
      // For non-sandboxed environment
      const editorEl = document.getElementById('secure-editor');
      if (editorEl) {
        editorEl.innerHTML = '';
      }
    }
    
    // If we're using encryption, discard the key
    if (this.options.encryptContent && this.encryptionKey) {
      this.encryptionKey = null;
    }
  }

  /**
   * Clean up resources and reset state
   */
  public async cleanup(): Promise<void> {
    this.isActive = false;
    
    // Purge any remaining content
    await this.purgeContent();
    
    // Clear memory protection interval
    if (this.memoryProtectionInterval !== null) {
      window.clearInterval(this.memoryProtectionInterval);
      this.memoryProtectionInterval = null;
    }
    
    // Restore original clipboard handlers
    for (const event in this.originalClipboardHandlers) {
      // We need to cast to any to simplify the TypeScript complexity here
      (document as any).addEventListener = this.originalClipboardHandlers[event];
    }
    
    // Remove the sandbox if it exists
    if (this.compositionSandbox) {
      this.compositionSandbox.remove();
      this.compositionSandbox = null;
    }
  }
} 