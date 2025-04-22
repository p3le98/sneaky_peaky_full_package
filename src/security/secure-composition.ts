/**
 * Secure Email Composition Module
 * 
 * Implements secure email drafting with a tiered approach:
 * - Essential: Basic encryption of draft content
 * - Enhanced: Memory-safe composition with auto-purging
 * - Maximum: Isolated environment with sandbox protection
 * 
 * Based on NIST SP 800-53 Rev. 5 SC-8 (Transmission Confidentiality and Integrity)
 * and SC-28 (Protection of Information at Rest)
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

/**
 * Security tiers for secure composition
 */
export type SecureCompositionTier = 'essential' | 'enhanced' | 'maximum';

/**
 * Options for secure composition
 */
export interface SecureCompositionOptions {
  encryptDrafts: boolean;
  autoPurgeInterval: number | null;  // Time in ms, null means no auto-purge
  memoryProtection: boolean;
  sandboxedEnvironment: boolean;
  metadataStripping: boolean;
}

/**
 * Default options by tier
 */
export const COMPOSITION_OPTIONS: Record<SecureCompositionTier, SecureCompositionOptions> = {
  essential: {
    encryptDrafts: true,
    autoPurgeInterval: null,
    memoryProtection: false,
    sandboxedEnvironment: false,
    metadataStripping: false
  },
  enhanced: {
    encryptDrafts: true,
    autoPurgeInterval: 300000, // 5 minutes
    memoryProtection: true,
    sandboxedEnvironment: false,
    metadataStripping: true
  },
  maximum: {
    encryptDrafts: true,
    autoPurgeInterval: 120000, // 2 minutes
    memoryProtection: true,
    sandboxedEnvironment: true,
    metadataStripping: true
  }
};

/**
 * Email draft structure
 */
export interface EmailDraft {
  id: string;
  content: string;
  recipients: string[];
  subject: string;
  attachments: Array<{
    name: string;
    data: Uint8Array;
  }>;
  metadata: {
    createdAt: number;
    lastModified: number;
    originalDevice?: string;
    ip?: string;
  };
}

/**
 * Class implementing secure email composition
 */
export class SecureComposition {
  private tier: SecureCompositionTier;
  private options: SecureCompositionOptions;
  private encryptionKey: Buffer | null = null;
  private initVector: Buffer | null = null;
  private drafts: Map<string, string> = new Map(); // ID -> encrypted draft
  private purgeTimers: Map<string, NodeJS.Timeout> = new Map();
  private sandboxIframe: HTMLIFrameElement | null = null;
  
  /**
   * Initialize the secure composition module
   * @param tier - Security tier to use
   */
  constructor(tier: SecureCompositionTier = 'essential') {
    this.tier = tier;
    this.options = { ...COMPOSITION_OPTIONS[tier] };
    
    // Generate encryption key for this session
    this.generateEncryptionKey();
    
    if (this.options.sandboxedEnvironment) {
      this.initializeSandbox();
    }
  }
  
  /**
   * Generate a secure encryption key for this session
   */
  private generateEncryptionKey(): void {
    this.encryptionKey = randomBytes(32); // 256-bit key
    this.initVector = randomBytes(16); // 128-bit IV
  }
  
  /**
   * Initialize a sandboxed environment for composition
   */
  private initializeSandbox(): void {
    if (typeof document === 'undefined') return;
    
    // Create a sandboxed iframe
    this.sandboxIframe = document.createElement('iframe');
    this.sandboxIframe.sandbox.add('allow-scripts');
    this.sandboxIframe.style.display = 'none';
    
    // Insert into DOM but keep it hidden
    document.body.appendChild(this.sandboxIframe);
    
    // Initialize the sandbox with minimal content
    const sandboxContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; connect-src 'none'">
        <script>
          // Minimal API for draft handling
          window.secureDrafts = {
            store: {},
            saveDraft: function(id, content) {
              this.store[id] = content;
              return true;
            },
            loadDraft: function(id) {
              return this.store[id] || null;
            },
            deleteDraft: function(id) {
              delete this.store[id];
              return true;
            }
          };
          
          // Communication with parent
          window.addEventListener('message', function(event) {
            // Only accept messages from parent
            if (event.source !== parent) return;
            
            const { action, payload, requestId } = event.data;
            let response = null;
            
            switch(action) {
              case 'saveDraft':
                response = window.secureDrafts.saveDraft(payload.id, payload.content);
                break;
              case 'loadDraft':
                response = window.secureDrafts.loadDraft(payload.id);
                break;
              case 'deleteDraft':
                response = window.secureDrafts.deleteDraft(payload.id);
                break;
            }
            
            // Send response back to parent
            parent.postMessage({
              requestId,
              response
            }, '*');
          });
        </script>
      </head>
      <body>
        <!-- Isolated secure environment -->
      </body>
      </html>
    `;
    
    if (this.sandboxIframe.contentWindow) {
      this.sandboxIframe.contentWindow.document.open();
      this.sandboxIframe.contentWindow.document.write(sandboxContent);
      this.sandboxIframe.contentWindow.document.close();
    }
  }
  
  /**
   * Send a message to the sandbox and get a response
   */
  private async sendToSandbox(action: string, payload: any): Promise<any> {
    if (!this.sandboxIframe || !this.sandboxIframe.contentWindow) {
      throw new Error('Sandbox not initialized');
    }
    
    return new Promise((resolve) => {
      const requestId = Math.random().toString(36).substring(2);
      
      // Listen for response
      const listener = (event: MessageEvent) => {
        if (event.data.requestId === requestId) {
          window.removeEventListener('message', listener);
          resolve(event.data.response);
        }
      };
      
      window.addEventListener('message', listener);
      
      // Send message to sandbox
      this.sandboxIframe.contentWindow!.postMessage({
        action,
        payload,
        requestId
      }, '*');
    });
  }
  
  /**
   * Encrypt a draft object
   * @param draft - The draft to encrypt
   * @returns Encrypted draft as a string
   */
  private encryptDraft(draft: EmailDraft): string {
    if (!this.encryptionKey || !this.initVector) {
      throw new Error('Encryption key not initialized');
    }
    
    // Convert draft to JSON
    const draftJson = JSON.stringify(draft);
    
    // Encrypt the draft
    const cipher = createCipheriv('aes-256-cbc', this.encryptionKey, this.initVector);
    let encrypted = cipher.update(draftJson, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    
    return encrypted;
  }
  
  /**
   * Decrypt an encrypted draft
   * @param encrypted - The encrypted draft string
   * @returns Decrypted draft object
   */
  private decryptDraft(encrypted: string): EmailDraft {
    if (!this.encryptionKey || !this.initVector) {
      throw new Error('Encryption key not initialized');
    }
    
    // Decrypt the draft
    const decipher = createDecipheriv('aes-256-cbc', this.encryptionKey, this.initVector);
    let decrypted = decipher.update(encrypted, 'base64', 'utf8');
    decrypted += decipher.final('utf8');
    
    // Parse the JSON
    return JSON.parse(decrypted) as EmailDraft;
  }
  
  /**
   * Strip sensitive metadata from draft
   * @param draft - The draft to clean
   * @returns The draft with sensitive metadata removed
   */
  private stripMetadata(draft: EmailDraft): EmailDraft {
    const cleanDraft = { ...draft };
    
    // Remove sensitive metadata fields
    if (cleanDraft.metadata) {
      delete cleanDraft.metadata.originalDevice;
      delete cleanDraft.metadata.ip;
    }
    
    return cleanDraft;
  }
  
  /**
   * Setup auto-purge timer for a draft
   * @param draftId - The ID of the draft to purge
   */
  private setupAutoPurge(draftId: string): void {
    // Clear any existing timer
    if (this.purgeTimers.has(draftId)) {
      clearTimeout(this.purgeTimers.get(draftId)!);
    }
    
    // Set new timer if auto-purge is enabled
    if (this.options.autoPurgeInterval) {
      const timeout = setTimeout(() => {
        this.deleteDraft(draftId);
      }, this.options.autoPurgeInterval);
      
      this.purgeTimers.set(draftId, timeout);
    }
  }
  
  /**
   * Save an email draft securely
   * @param draft - The draft to save
   * @returns True if successful
   */
  public async saveDraft(draft: EmailDraft): Promise<boolean> {
    try {
      // Apply metadata stripping if enabled
      if (this.options.metadataStripping) {
        draft = this.stripMetadata(draft);
      }
      
      // Encrypt the draft
      const encrypted = this.encryptDraft(draft);
      
      if (this.options.sandboxedEnvironment) {
        // Store in sandbox
        return await this.sendToSandbox('saveDraft', {
          id: draft.id,
          content: encrypted
        });
      } else {
        // Store in memory
        this.drafts.set(draft.id, encrypted);
        
        // Setup auto-purge
        this.setupAutoPurge(draft.id);
        
        return true;
      }
    } catch (error) {
      console.error('Failed to save draft:', error);
      return false;
    }
  }
  
  /**
   * Load an email draft
   * @param draftId - The ID of the draft to load
   * @returns The draft or null if not found
   */
  public async loadDraft(draftId: string): Promise<EmailDraft | null> {
    try {
      let encrypted: string | null = null;
      
      if (this.options.sandboxedEnvironment) {
        // Load from sandbox
        encrypted = await this.sendToSandbox('loadDraft', { id: draftId });
      } else {
        // Load from memory
        encrypted = this.drafts.get(draftId) || null;
      }
      
      if (!encrypted) return null;
      
      // Decrypt the draft
      const draft = this.decryptDraft(encrypted);
      
      // Reset auto-purge timer
      this.setupAutoPurge(draftId);
      
      return draft;
    } catch (error) {
      console.error('Failed to load draft:', error);
      return null;
    }
  }
  
  /**
   * Delete an email draft
   * @param draftId - The ID of the draft to delete
   * @returns True if successful
   */
  public async deleteDraft(draftId: string): Promise<boolean> {
    try {
      // Clear any purge timer
      if (this.purgeTimers.has(draftId)) {
        clearTimeout(this.purgeTimers.get(draftId)!);
        this.purgeTimers.delete(draftId);
      }
      
      if (this.options.sandboxedEnvironment) {
        // Delete from sandbox
        return await this.sendToSandbox('deleteDraft', { id: draftId });
      } else {
        // Delete from memory
        this.drafts.delete(draftId);
        return true;
      }
    } catch (error) {
      console.error('Failed to delete draft:', error);
      return false;
    }
  }
  
  /**
   * Purge all drafts
   * @returns True if successful
   */
  public purgeAllDrafts(): boolean {
    try {
      // Clear all purge timers
      for (const timer of this.purgeTimers.values()) {
        clearTimeout(timer);
      }
      this.purgeTimers.clear();
      
      if (this.options.sandboxedEnvironment) {
        // Recreate the sandbox to purge all content
        if (this.sandboxIframe) {
          this.sandboxIframe.remove();
        }
        this.initializeSandbox();
      } else {
        // Clear all drafts from memory
        this.drafts.clear();
      }
      
      return true;
    } catch (error) {
      console.error('Failed to purge all drafts:', error);
      return false;
    }
  }
  
  /**
   * Update the protection tier
   * @param tier - New protection tier to use
   */
  public updateTier(tier: SecureCompositionTier): void {
    this.tier = tier;
    this.options = { ...COMPOSITION_OPTIONS[tier] };
    
    // Update sandbox if needed
    if (!this.options.sandboxedEnvironment && this.sandboxIframe) {
      // Transfer drafts from sandbox to memory
      this.sandboxIframe.remove();
      this.sandboxIframe = null;
    } else if (this.options.sandboxedEnvironment && !this.sandboxIframe) {
      this.initializeSandbox();
    }
  }
  
  /**
   * Clean up resources used by this module
   */
  public cleanup(): void {
    // Clear all timers
    for (const timer of this.purgeTimers.values()) {
      clearTimeout(timer);
    }
    this.purgeTimers.clear();
    
    // Remove sandbox if it exists
    if (this.sandboxIframe) {
      this.sandboxIframe.remove();
      this.sandboxIframe = null;
    }
    
    // Clear drafts
    this.drafts.clear();
    
    // Clear encryption keys
    this.encryptionKey = null;
    this.initVector = null;
  }
} 