/**
 * @file padding-generator.ts
 * @description Generates secure random padding for normalizing message sizes
 * 
 * The padding generator is designed to provide strong guarantees about the
 * randomness of the padding to prevent statistical analyses that might differentiate
 * padding from actual content.
 */

/**
 * Options for padding generation
 */
export interface PaddingOptions {
  /**
   * Whether to use deterministic padding (for testing only)
   */
  deterministic?: boolean;
  
  /**
   * Whether to use high entropy padding (more CPU intensive)
   */
  highEntropy?: boolean;
  
  /**
   * Pattern to use for padding generation
   */
  pattern?: 'random' | 'zeroes' | 'ones' | 'alternating';
}

/**
 * Default padding options
 */
const DEFAULT_PADDING_OPTIONS: PaddingOptions = {
  deterministic: false,
  highEntropy: true,
  pattern: 'random'
};

/**
 * Class for generating secure padding for messages
 */
export class PaddingGenerator {
  private options: PaddingOptions;
  
  /**
   * Creates a new padding generator
   * @param options Options for padding generation
   */
  constructor(options: PaddingOptions = {}) {
    this.options = { ...DEFAULT_PADDING_OPTIONS, ...options };
  }
  
  /**
   * Generate padding of specified length
   * @param length Length of padding to generate in bytes
   */
  generatePadding(length: number): Uint8Array {
    if (length <= 0) {
      return new Uint8Array(0);
    }
    
    // Create buffer for padding
    const padding = new Uint8Array(length);
    
    // Generate based on pattern
    switch (this.options.pattern) {
      case 'zeroes':
        // All zeroes
        padding.fill(0);
        break;
        
      case 'ones':
        // All ones
        padding.fill(1);
        break;
        
      case 'alternating':
        // Alternating zeros and ones
        for (let i = 0; i < length; i++) {
          padding[i] = i % 2;
        }
        break;
        
      case 'random':
      default:
        // Secure random padding
        if (this.options.deterministic) {
          // For testing only - deterministic "random" padding
          for (let i = 0; i < length; i++) {
            padding[i] = (i * 17) % 256;
          }
        } else if (this.options.highEntropy) {
          // High entropy padding using crypto.getRandomValues
          crypto.getRandomValues(padding);
        } else {
          // Standard random padding
          for (let i = 0; i < length; i++) {
            padding[i] = Math.floor(Math.random() * 256);
          }
        }
        break;
    }
    
    return padding;
  }
  
  /**
   * Generate deterministic padding for testing
   * @param length Length of padding to generate
   * @param seed Seed value for deterministic generation
   */
  generateDeterministicPadding(length: number, seed: number = 42): Uint8Array {
    const padding = new Uint8Array(length);
    
    // Simple deterministic algorithm
    let value = seed;
    for (let i = 0; i < length; i++) {
      value = (value * 1664525 + 1013904223) % 4294967296;
      padding[i] = value % 256;
    }
    
    return padding;
  }
  
  /**
   * Verify that padding is well-formed
   * @param padding Padding to verify
   */
  verifyPadding(padding: Uint8Array): boolean {
    if (padding.length === 0) {
      return true;
    }
    
    // For deterministic patterns, verify pattern
    switch (this.options.pattern) {
      case 'zeroes':
        return padding.every(value => value === 0);
        
      case 'ones':
        return padding.every(value => value === 1);
        
      case 'alternating':
        return padding.every((value, index) => value === index % 2);
        
      case 'random':
      default:
        // Can't verify random padding without storing the original
        return true;
    }
  }
  
  /**
   * Set padding options
   * @param options New padding options
   */
  setOptions(options: PaddingOptions): void {
    this.options = { ...this.options, ...options };
  }
  
  /**
   * Get current padding options
   */
  getOptions(): PaddingOptions {
    return { ...this.options };
  }
} 