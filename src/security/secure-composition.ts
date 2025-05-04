/**
 * Secure Chat Composition Module
 * 
 * Implements secure chat message drafting with a tiered approach:
 * - Basic: Local encryption only
 * - Standard: Local encryption + metadata stripping
 * - Enhanced: Local encryption + metadata stripping + traffic analysis protection
 */

import { SecurityTier } from './security-tier';
import { MetadataStripper } from './metadata-stripper';
import { TrafficAnalyzer } from './traffic-analyzer';
import { LocalEncryption } from './local-encryption';

/**
 * Message draft structure
 */
export interface MessageDraft {
  id: string;
  content: string;
  attachments: Array<{
    id: string;
    name: string;
    type: string;
    size: number;
    data: ArrayBuffer;
  }>;
  metadata: {
    createdAt: number;
    modifiedAt: number;
    isEncrypted: boolean;
    hasAttachments: boolean;
  };
  security: {
    tier: SecurityTier;
    isMetadataStripped: boolean;
    isTrafficProtected: boolean;
  };
}

/**
 * Class implementing secure chat composition
 */
export class SecureComposition {
  private readonly metadataStripper: MetadataStripper;
  private readonly trafficAnalyzer: TrafficAnalyzer;
  private readonly localEncryption: LocalEncryption;
  private readonly securityTier: SecurityTier;
  
  constructor(tier: SecurityTier = 'standard') {
    this.securityTier = tier;
    this.metadataStripper = new MetadataStripper();
    this.trafficAnalyzer = new TrafficAnalyzer();
    this.localEncryption = new LocalEncryption();
  }
  
  /**
   * Create a new draft
   */
  public createDraft(): MessageDraft {
    return {
      id: this.generateId(),
      content: '',
      attachments: [],
      metadata: {
        createdAt: Date.now(),
        modifiedAt: Date.now(),
        isEncrypted: false,
        hasAttachments: false
      },
      security: {
        tier: this.securityTier,
        isMetadataStripped: false,
        isTrafficProtected: false
      }
    };
  }
  
  /**
   * Generate a unique draft ID
   */
  private generateId(): string {
    return `draft-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
  
  /**
   * Add an attachment to a draft
   */
  public async addAttachment(
    draft: MessageDraft,
    file: File
  ): Promise<MessageDraft> {
    const buffer = await file.arrayBuffer();
    const attachment = {
      id: this.generateId(),
      name: file.name,
      type: file.type,
      size: file.size,
      data: buffer
    };
    
    draft.attachments.push(attachment);
    draft.metadata.hasAttachments = true;
    draft.metadata.modifiedAt = Date.now();
    
    return draft;
  }
  
  /**
   * Remove an attachment from a draft
   */
  public removeAttachment(draft: MessageDraft, attachmentId: string): MessageDraft {
    draft.attachments = draft.attachments.filter(a => a.id !== attachmentId);
    draft.metadata.hasAttachments = draft.attachments.length > 0;
    draft.metadata.modifiedAt = Date.now();
    
    return draft;
  }
  
  /**
   * Encrypt a draft
   */
  private encryptDraft(draft: MessageDraft): string {
    // Encrypt the draft using local encryption
    const draftString = JSON.stringify(draft);
    return this.localEncryption.encrypt(draftString);
  }
  
  /**
   * Decrypt a draft
   */
  private decryptDraft(encrypted: string): MessageDraft {
    // Decrypt the draft using local encryption
    const decrypted = this.localEncryption.decrypt(encrypted);
    return JSON.parse(decrypted) as MessageDraft;
  }
  
  /**
   * Strip metadata from a draft
   */
  private stripMetadata(draft: MessageDraft): MessageDraft {
    if (this.securityTier === 'basic') {
      return draft;
    }
    
    // Strip metadata based on security tier
    const strippedDraft = this.metadataStripper.strip(draft);
    strippedDraft.security.isMetadataStripped = true;
    
    return strippedDraft;
  }
  
  /**
   * Apply traffic analysis protection
   */
  private async applyTrafficProtection(draft: MessageDraft): Promise<MessageDraft> {
    if (this.securityTier !== 'enhanced') {
      return draft;
    }
    
    // Apply traffic analysis protection
    const protectedDraft = await this.trafficAnalyzer.protect(draft);
    protectedDraft.security.isTrafficProtected = true;
    
    return protectedDraft;
  }
  
  /**
   * Save a message draft securely
   */
  public async saveDraft(draft: MessageDraft): Promise<boolean> {
    try {
      // Apply security measures based on tier
      let processedDraft = draft;
      
      // Strip metadata if needed
      processedDraft = this.stripMetadata(processedDraft);
      
      // Apply traffic protection if needed
      processedDraft = await this.applyTrafficProtection(processedDraft);
      
      // Encrypt the draft
      const encrypted = this.encryptDraft(processedDraft);
      
      // Save to storage
      await chrome.storage.local.set({
        [`draft_${draft.id}`]: encrypted
      });
        
        return true;
    } catch (error) {
      console.error('Failed to save draft:', error);
      return false;
    }
  }
  
  /**
   * Load a message draft
   */
  public async loadDraft(draftId: string): Promise<MessageDraft | null> {
    try {
      // Load from storage
      const data = await chrome.storage.local.get(`draft_${draftId}`);
      const encrypted = data[`draft_${draftId}`];
      
      if (!encrypted) {
        return null;
      }
      
      // Decrypt the draft
      return this.decryptDraft(encrypted);
    } catch (error) {
      console.error('Failed to load draft:', error);
      return null;
    }
  }
  
  /**
   * Delete a message draft
   */
  public async deleteDraft(draftId: string): Promise<boolean> {
    try {
      await chrome.storage.local.remove(`draft_${draftId}`);
        return true;
    } catch (error) {
      console.error('Failed to delete draft:', error);
      return false;
    }
  }
} 