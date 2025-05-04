/**
 * @fileoverview RFC 9221 padding generator for network-level traffic blending
 * Implements variable-length padding with length-hiding properties
 */

/**
 * Options for the padding generator
 */
interface PaddingOptions {
  distribution?: 'uniform' | 'exponential' | 'gaussian';
  minPadding?: number;
  maxPadding?: number;
  minLength?: number;
  maxLength?: number;
  seed?: number;
}

/**
 * Generate padding based on configurable distributions
 */
export class PaddingGenerator {
  private readonly distribution: 'uniform' | 'exponential' | 'gaussian';
  private readonly minLength: number;
  private readonly maxLength: number;
  private readonly seed: number;
  private prng: () => number;
  private readonly minPadding: number;
  private readonly maxPadding: number;

  constructor(options: PaddingOptions = {}) {
    this.minLength = options.minLength || 64;
    this.maxLength = options.maxLength || 1500;
    this.distribution = options.distribution || 'uniform';
    this.seed = options.seed || Date.now();
    this.prng = this.createPRNG(this.seed);
    this.minPadding = options.minPadding || 16;
    this.maxPadding = options.maxPadding || 1024;
  }

  /**
   * Create a pseudo-random number generator
   * @param seed - Initial seed value
   * @returns PRNG function
   */
  private createPRNG(seed: number): () => number {
    // Simple xorshift algorithm
    let state = seed;
    return () => {
      state ^= state << 13;
      state ^= state >> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
  }

  /**
   * Generate padding with specified distribution
   * @param length - Target length of padding
   * @returns Uint8Array containing padding bytes
   */
  public generatePadding(length: number): Uint8Array {
    if (length < this.minLength || length > this.maxLength) {
      throw new Error(
        `Padding length must be between ${this.minLength} and ${this.maxLength}`
      );
    }

    const padding = new Uint8Array(length);
    for (let i = 0; i < length; i++) {
      padding[i] = Math.floor(this.prng() * 256);
    }

    return padding;
  }

  /**
   * Generate padding with length-hiding properties
   * @returns Uint8Array containing padding bytes
   */
  public generateLengthHidingPadding(): Uint8Array {
    let length: number;

    switch (this.distribution) {
      case 'uniform':
        length =
          this.minLength +
          Math.floor(this.prng() * (this.maxLength - this.minLength + 1));
        break;

      case 'exponential':
        // Exponential distribution for length
        length = Math.floor(
          this.minLength +
            (-Math.log(1 - this.prng()) * (this.maxLength - this.minLength)) /
              2
        );
        break;

      case 'gaussian':
        // Box-Muller transform for normal distribution
        const u1 = this.prng();
        const u2 = this.prng();
        const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        length = Math.floor(
          this.minLength +
            ((z + 3) / 6) * (this.maxLength - this.minLength)
        );
        break;

      default:
        throw new Error(`Unknown distribution: ${this.distribution}`);
    }

    // Clamp length to valid range
    length = Math.max(this.minLength, Math.min(this.maxLength, length));

    return this.generatePadding(length);
  }

  /**
   * Add padding to a message
   * @param message - Original message
   * @param paddingAmount - Optional specific amount of padding to add
   * @returns Padded message
   */
  public addPadding(message: Uint8Array, paddingAmount?: number): Uint8Array {
    if (message.length === 0) {
      return message;
    }

    // Use specified paddingAmount if provided, otherwise calculate based on distribution
    const paddingSize = typeof paddingAmount === 'number' 
      ? Math.floor(paddingAmount)
      : this.calculatePaddingSize(message.length);

    // Create padded array
    const paddedMessage = new Uint8Array(message.length + paddingSize);
    
    // Copy original message
    paddedMessage.set(message);
    
    // Add padding
    for (let i = message.length; i < paddedMessage.length; i++) {
      paddedMessage[i] = this.generatePaddingByte();
    }

    return paddedMessage;
  }

  /**
   * Calculate padding size based on distribution
   */
  private calculatePaddingSize(messageLength: number): number {
    switch (this.distribution) {
      case 'uniform':
        return this.minPadding + Math.floor(Math.random() * (this.maxPadding - this.minPadding));
      
      case 'exponential':
        // Exponential distribution with lambda = 1/average
        const lambda = 1 / ((this.maxPadding - this.minPadding) / 2);
        return this.minPadding + Math.floor(-Math.log(Math.random()) / lambda);
      
      case 'gaussian':
        // Gaussian distribution with mean = (min + max) / 2
        const mean = (this.minPadding + this.maxPadding) / 2;
        const stdDev = (this.maxPadding - this.minPadding) / 6; // 3 standard deviations in each direction
        let value;
        
        // Box-Muller transform
        do {
          const u1 = Math.random();
          const u2 = Math.random();
          const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
          value = mean + z0 * stdDev;
        } while (value < this.minPadding || value > this.maxPadding);
        
        return Math.floor(value);
      
      default:
        return this.minPadding;
    }
  }

  /**
   * Generate a single padding byte
   */
  private generatePaddingByte(): number {
    return Math.floor(Math.random() * 256);
  }

  /**
   * Remove padding from a message
   * @param paddedMessage - Padded message
   * @param originalLength - Original message length
   * @returns Original message
   */
  public removePadding(
    paddedMessage: Uint8Array,
    originalLength: number
  ): Uint8Array {
    if (originalLength > paddedMessage.length) {
      throw new Error('Original length exceeds padded message length');
    }
    return paddedMessage.slice(0, originalLength);
  }

  /**
   * Get the current padding configuration
   */
  public getConfig(): PaddingOptions {
    return {
      minLength: this.minLength,
      maxLength: this.maxLength,
      distribution: this.distribution,
      seed: this.seed
    };
  }
} 