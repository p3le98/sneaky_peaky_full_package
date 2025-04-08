/**
 * @fileoverview RFC 9221 padding generator for network-level traffic blending
 * Implements variable-length padding with length-hiding properties
 */

interface PaddingOptions {
  minLength?: number;
  maxLength?: number;
  distribution?: 'uniform' | 'exponential' | 'gaussian';
  seed?: number;
}

export class PaddingGenerator {
  private readonly minLength: number;
  private readonly maxLength: number;
  private readonly distribution: 'uniform' | 'exponential' | 'gaussian';
  private readonly seed: number;
  private prng: () => number;

  constructor(options: PaddingOptions = {}) {
    this.minLength = options.minLength || 64;
    this.maxLength = options.maxLength || 1500;
    this.distribution = options.distribution || 'uniform';
    this.seed = options.seed || Date.now();
    this.prng = this.createPRNG(this.seed);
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
   * @param message - Message to pad
   * @returns Padded message
   */
  public addPadding(message: Uint8Array): Uint8Array {
    const padding = this.generateLengthHidingPadding();
    const padded = new Uint8Array(message.length + padding.length);
    padded.set(message);
    padded.set(padding, message.length);
    return padded;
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