/**
 * @file message-splitter.ts
 * @description Implements message splitting for traffic analysis resistance
 * 
 * This class provides functionality to split messages into multiple fragments
 * to prevent traffic analysis based on message sizes. It ensures that the fragments
 * can be properly reassembled by the recipient.
 */

import { PaddingGenerator } from './padding-generator';

/**
 * Information about a split message part
 */
export interface SplitInfo {
  messageId: string;    // Original message ID
  index: number;        // Part index (0-based)
  total: number;        // Total number of parts
  hash: string;         // Hash of the original message for verification
}

/**
 * Options for message splitting
 */
export interface SplitOptions {
  minParts?: number;             // Minimum number of parts to split into
  maxParts?: number;             // Maximum number of parts to split into
  partSizeVariation?: number;    // Variance in part sizes (0-1, 0 = equal sizes)
  addPadding?: boolean;          // Whether to add padding to parts
  minPartSize?: number;          // Minimum size of each part
  randomizeOrder?: boolean;      // Whether to randomize the order of parts
  delayBetweenParts?: boolean;   // Whether to add delay between parts
}

/**
 * Default split options
 */
const DEFAULT_SPLIT_OPTIONS: SplitOptions = {
  minParts: 2,
  maxParts: 5,
  partSizeVariation: 0.2,
  addPadding: true,
  minPartSize: 512,
  randomizeOrder: false,
  delayBetweenParts: true
};

/**
 * Message splitter for traffic analysis resistance
 */
export class MessageSplitter {
  private options: SplitOptions;
  private paddingGenerator: PaddingGenerator;
  
  constructor(options: SplitOptions = {}) {
    this.options = { ...DEFAULT_SPLIT_OPTIONS, ...options };
    this.paddingGenerator = new PaddingGenerator();
  }
  
  /**
   * Split a message into multiple parts
   * @param message The message to split
   * @param options Options to override defaults
   * @returns Array of split message parts
   */
  async splitMessage(message: any, options?: SplitOptions): Promise<any[]> {
    // Merge options
    const splitOptions = { ...this.options, ...options };
    
    // Serialize message to split it
    const serializedMessage = JSON.stringify(message);
    const messageBytes = new TextEncoder().encode(serializedMessage);
    
    // Determine number of parts
    const numParts = this.determinePartCount(splitOptions, messageBytes.length);
    
    // Calculate part sizes
    const partSizes = this.calculatePartSizes(messageBytes.length, numParts, splitOptions);
    
    // Create the split info
    const messageId = message.id || crypto.randomUUID();
    const hash = await this.hashMessage(messageBytes);
    
    // Create parts
    const parts: any[] = [];
    let byteOffset = 0;
    
    for (let i = 0; i < numParts; i++) {
      const partSize = partSizes[i];
      const partBytes = messageBytes.slice(byteOffset, byteOffset + partSize);
      byteOffset += partSize;
      
      // Create part with metadata
      const part = this.createMessagePart(message, {
        messageId,
        index: i,
        total: numParts,
        hash
      }, partBytes, splitOptions);
      
      parts.push(part);
    }
    
    // Randomize order if specified
    if (splitOptions.randomizeOrder) {
      return this.shuffleArray(parts);
    }
    
    return parts;
  }
  
  /**
   * Reassemble a message from its parts
   * @param parts The message parts to reassemble
   * @returns The reassembled message, or null if parts are missing
   */
  async reassembleMessage(parts: any[]): Promise<any | null> {
    if (parts.length === 0) {
      return null;
    }
    
    // Check that all parts have valid split info
    if (!parts.every(part => part.metadata?.splitInfo)) {
      throw new Error('Not all parts contain split information');
    }
    
    // Get split info from first part
    const firstPart = parts[0];
    const { messageId, total, hash } = firstPart.metadata.splitInfo;
    
    // Check if we have all parts
    if (parts.length !== total) {
      console.warn(`Missing parts: have ${parts.length}, need ${total}`);
      return null;
    }
    
    // Sort parts by index
    const sortedParts = parts.sort((a, b) => {
      return a.metadata.splitInfo.index - b.metadata.splitInfo.index;
    });
    
    // Extract and concatenate content
    const contentParts: string[] = [];
    for (let i = 0; i < total; i++) {
      const part = sortedParts[i];
      
      // Verify part integrity
      if (part.metadata.splitInfo.index !== i) {
        throw new Error(`Missing part at index ${i}`);
      }
      
      if (part.metadata.splitInfo.messageId !== messageId) {
        throw new Error(`Part ${i} has incorrect message ID`);
      }
      
      // Extract content
      contentParts.push(part.content);
    }
    
    // Reassemble content
    const serializedMessage = contentParts.join('');
    
    // Validate hash
    const messageBytes = new TextEncoder().encode(serializedMessage);
    const calculatedHash = await this.hashMessage(messageBytes);
    
    if (calculatedHash !== hash) {
      throw new Error('Message integrity verification failed');
    }
    
    // Parse the reassembled message
    try {
      return JSON.parse(serializedMessage);
    } catch (error) {
      console.error('Failed to parse reassembled message:', error);
      return null;
    }
  }
  
  /**
   * Create a message part with appropriate metadata
   * @private
   */
  private createMessagePart(
    originalMessage: any,
    splitInfo: SplitInfo,
    partBytes: Uint8Array,
    options: SplitOptions
  ): any {
    // Create a basic part with content
    const part = {
      id: crypto.randomUUID(), // New ID for each part
      content: new TextDecoder().decode(partBytes),
      metadata: {
        // Copy relevant metadata from original message
        splitInfo,
        timestamp: originalMessage.timestamp || new Date().toISOString()
      }
    };
    
    // Add additional metadata from original message
    if (originalMessage.metadata) {
      Object.keys(originalMessage.metadata).forEach(key => {
        if (key !== 'splitInfo' && key !== 'padding' && key !== 'content') {
          part.metadata[key] = originalMessage.metadata[key];
        }
      });
    }
    
    // Add padding if specified
    if (options.addPadding) {
      const minSize = options.minPartSize || 512;
      const currentSize = new TextEncoder().encode(JSON.stringify(part)).length;
      
      if (currentSize < minSize) {
        const paddingNeeded = minSize - currentSize;
        if (paddingNeeded > 0) {
          const padding = this.paddingGenerator.generatePadding(paddingNeeded);
          part.metadata.padding = Array.from(padding);
        }
      }
    }
    
    return part;
  }
  
  /**
   * Calculate the sizes of each part based on message size and options
   * @private
   */
  private calculatePartSizes(
    messageSize: number,
    numParts: number,
    options: SplitOptions
  ): number[] {
    // Base size for each part
    const basePartSize = Math.floor(messageSize / numParts);
    const remainingBytes = messageSize % numParts;
    
    // Initialize part sizes
    const partSizes: number[] = Array(numParts).fill(basePartSize);
    
    // Distribute remaining bytes
    for (let i = 0; i < remainingBytes; i++) {
      partSizes[i]++;
    }
    
    // Apply variation if specified
    if (options.partSizeVariation && options.partSizeVariation > 0) {
      const maxVariation = Math.floor(basePartSize * options.partSizeVariation);
      
      if (maxVariation > 0) {
        // Adjust part sizes while keeping total size constant
        for (let i = 0; i < numParts - 1; i++) {
          const variation = Math.floor(Math.random() * maxVariation * 2) - maxVariation;
          
          // Ensure part sizes stay positive
          if (partSizes[i] + variation > 0 && partSizes[i + 1] - variation > 0) {
            partSizes[i] += variation;
            partSizes[i + 1] -= variation;
          }
        }
      }
    }
    
    return partSizes;
  }
  
  /**
   * Determines how many parts to split the message into
   * @private
   */
  private determinePartCount(options: SplitOptions, messageSize: number): number {
    const minParts = options.minParts || 2;
    const maxParts = options.maxParts || 5;
    
    // Calculate a reasonable part count based on message size
    const optimalParts = Math.max(minParts, Math.min(maxParts, Math.ceil(messageSize / 1024)));
    
    // Add some randomness
    const partVariation = Math.floor(Math.random() * 2); // 0 or 1
    return Math.max(minParts, Math.min(maxParts, optimalParts + partVariation));
  }
  
  /**
   * Compute a hash of the message for integrity verification
   * @private
   */
  private async hashMessage(messageBytes: Uint8Array): Promise<string> {
    // Use SHA-256 for hashing
    const hashBuffer = await crypto.subtle.digest('SHA-256', messageBytes);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    
    // Convert to hex string
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
  
  /**
   * Shuffle an array randomly
   * @private
   */
  private shuffleArray<T>(array: T[]): T[] {
    const result = [...array];
    
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    
    return result;
  }
  
  /**
   * Set split options
   */
  setOptions(options: SplitOptions): void {
    this.options = { ...this.options, ...options };
  }
  
  /**
   * Get current options
   */
  getOptions(): SplitOptions {
    return { ...this.options };
  }
} 