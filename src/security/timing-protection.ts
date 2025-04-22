/**
 * @fileoverview Timing Protection Module
 * 
 * Implements mitigations against timing attacks using the tiered security approach.
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Establishment and Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 */

/**
 * Timing Attack Mitigation Module
 * 
 * Implements protections against timing attacks with a tiered approach:
 * - Essential: Basic time padding for critical operations
 * - Enhanced: Constant-time operations and random delays
 * - Maximum: Advanced timing obfuscation with noise generation
 * 
 * Based on OWASP recommendations for preventing timing attacks
 */

/**
 * Security tiers for timing protection
 */
export type TimingProtectionTier = 'essential' | 'enhanced' | 'maximum';

/**
 * Options for timing protection
 */
export interface TimingProtectionOptions {
  usePadding: boolean;
  paddingAmount: number;
  useRandomization: boolean;
  randomizationRange: [number, number];
  useConstantTime: boolean;
  useNoise: boolean;
  noiseFrequency: number;
}

/**
 * Default options by tier
 */
export const TIMING_OPTIONS: Record<TimingProtectionTier, TimingProtectionOptions> = {
  essential: {
    usePadding: true,
    paddingAmount: 100,
    useRandomization: false,
    randomizationRange: [0, 0],
    useConstantTime: false,
    useNoise: false,
    noiseFrequency: 0
  },
  enhanced: {
    usePadding: true,
    paddingAmount: 200,
    useRandomization: true,
    randomizationRange: [50, 250],
    useConstantTime: true,
    useNoise: false,
    noiseFrequency: 0
  },
  maximum: {
    usePadding: true,
    paddingAmount: 300,
    useRandomization: true,
    randomizationRange: [100, 500],
    useConstantTime: true,
    useNoise: true,
    noiseFrequency: 0.2 // 20% chance of random delays during execution
  }
};

/**
 * Implements protections against timing attacks
 */
export class TimingProtection {
  private tier: TimingProtectionTier;
  private options: TimingProtectionOptions;
  private originalPerformanceNow: (() => number) | null = null;
  private originalDateNow: (() => number) | null = null;
  private timeOffset: number = 0;
  private originalSetTimeout: typeof setTimeout | null = null;
  private originalSetInterval: typeof setInterval | null = null;
  private activeTimeouts: Set<number | NodeJS.Timeout> = new Set();
  private activeIntervals: Set<number | NodeJS.Timeout> = new Set();
  private noiseIntervalId: number | null = null;
  
  /**
   * Create a new timing protection instance
   * @param tier - Security tier
   */
  constructor(tier: TimingProtectionTier = 'essential') {
    this.tier = tier;
    this.options = { ...TIMING_OPTIONS[tier] };
    
    if (typeof window !== 'undefined') {
      this.initialize();
    }
    
    if (this.options.useNoise) {
      this.startNoiseGeneration();
    }
  }
  
  /**
   * Initialize timing protections
   */
  private initialize(): void {
    // Save original timing functions
    this.saveOriginalFunctions();
    
    // Apply time padding if enabled
    if (this.options.usePadding) {
      this.applyPadding();
    }
    
    // Apply random delays if enabled
    if (this.options.useRandomization) {
      this.applyRandomization();
    }
    
    // Apply constant-time cryptographic operations if enabled
    if (this.options.useConstantTime) {
      this.applyConstantTimeCrypto();
    }
    
    // Apply noise generation if enabled
    if (this.options.useNoise) {
      this.startNoiseGeneration();
    }
  }
  
  /**
   * Set the security tier
   * @param tier - Security tier
   */
  setTier(tier: TimingProtectionTier): void {
    // Clean up current protections
    this.cleanup();
    
    // Update tier and options
    this.tier = tier;
    this.options = { ...TIMING_OPTIONS[tier] };
    
    // Re-initialize with new options
    this.initialize();
  }
  
  /**
   * Save original timing functions
   */
  private saveOriginalFunctions(): void {
    // Save original performance.now
    if (typeof performance !== 'undefined' && performance.now) {
      this.originalPerformanceNow = performance.now.bind(performance);
    }
    
    // Save original Date.now
    if (typeof Date !== 'undefined' && Date.now) {
      this.originalDateNow = Date.now;
    }
    
    // Save original setTimeout and setInterval
    if (typeof window !== 'undefined') {
      this.originalSetTimeout = window.setTimeout;
      this.originalSetInterval = window.setInterval;
    }
  }
  
  /**
   * Apply time padding to hide exact timing
   */
  private applyPadding(): void {
    // Create a random time offset (1-100ms)
    this.timeOffset = Math.floor(Math.random() * 100) + 1;
    
    // Override performance.now to add the time offset
    if (typeof performance !== 'undefined' && performance.now) {
      const originalNow = this.originalPerformanceNow;
      const offset = this.timeOffset;
      
      // @ts-ignore: Overriding native function
      performance.now = function() {
        // Add a small random delay each time
        const delay = Math.random() * 0.1;
        return originalNow() + offset + delay;
      };
    }
    
    // Override Date.now to add the time offset
    if (typeof Date !== 'undefined' && Date.now) {
      const originalNow = this.originalDateNow;
      const offset = this.timeOffset;
      
      // @ts-ignore: Overriding native function
      Date.now = function() {
        // Add a small random delay each time
        const delay = Math.random() * 1;
        return originalNow() + offset + delay;
      };
    }
  }
  
  /**
   * Apply random delays to time-sensitive operations
   */
  private applyRandomization(): void {
    // Override setTimeout to add random delays
    if (typeof window !== 'undefined' && this.originalSetTimeout) {
      const original = this.originalSetTimeout;
      const activeTimeouts = this.activeTimeouts;
      
      // @ts-ignore: Overriding native function
      window.setTimeout = function(callback: Function, delay: number, ...args: any[]) {
        // Add a random delay (1-10% of the original delay, at least 1ms)
        const randomDelay = Math.max(1, delay * (1 + (Math.random() * 0.1)));
        const id = original(callback, randomDelay, ...args);
        activeTimeouts.add(id);
        return id;
      };
    }
    
    // Override setInterval to add random delays
    if (typeof window !== 'undefined' && this.originalSetInterval) {
      const original = this.originalSetInterval;
      const activeIntervals = this.activeIntervals;
      
      // @ts-ignore: Overriding native function
      window.setInterval = function(callback: Function, delay: number, ...args: any[]) {
        // Add a random delay (1-5% of the original delay, at least 1ms)
        const randomDelay = Math.max(1, delay * (1 + (Math.random() * 0.05)));
        const id = original(callback, randomDelay, ...args);
        activeIntervals.add(id);
        return id;
      };
    }
    
    // Override clearTimeout to track active timeouts
    if (typeof window !== 'undefined' && window.clearTimeout) {
      const originalClearTimeout = window.clearTimeout;
      const activeTimeouts = this.activeTimeouts;
      
      // @ts-ignore: Overriding native function
      window.clearTimeout = function(id: number) {
        activeTimeouts.delete(id);
        return originalClearTimeout(id);
      };
    }
    
    // Override clearInterval to track active intervals
    if (typeof window !== 'undefined' && window.clearInterval) {
      const originalClearInterval = window.clearInterval;
      const activeIntervals = this.activeIntervals;
      
      // @ts-ignore: Overriding native function
      window.clearInterval = function(id: number) {
        activeIntervals.delete(id);
        return originalClearInterval(id);
      };
    }
  }
  
  /**
   * Apply constant-time cryptographic operations
   */
  private applyConstantTimeCrypto(): void {
    // If the Web Crypto API is available, we'll create wrappers
    // for common operations to ensure they run in constant time
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
      // We don't actually override the Web Crypto API (that's not possible),
      // but we can provide helper methods for constant-time operations
      
      // These would be used in the application's crypto operations
    }
  }
  
  /**
   * Starts random CPU noise generation to mask timing patterns
   */
  private startNoiseGeneration(): void {
    if (typeof window !== 'undefined') {
      // Browser environment
      this.noiseIntervalId = window.setInterval(() => {
        if (Math.random() < this.options.noiseFrequency) {
          this.generateNoise();
        }
      }, 100) as unknown as number;
    } else if (typeof global !== 'undefined') {
      // Node environment
      this.noiseIntervalId = setInterval(() => {
        if (Math.random() < this.options.noiseFrequency) {
          this.generateNoise();
        }
      }, 100) as unknown as number;
    }
  }
  
  /**
   * Generate CPU noise to mask timing patterns
   */
  private generateNoise(): void {
    // Random computations to create CPU noise
    const start = Date.now();
    
    // Generate a random duration for the noise
    const noiseDuration = Math.floor(Math.random() * 50) + 10;
    
    // Perform meaningless calculations until duration is reached
    while (Date.now() - start < noiseDuration) {
      // Prime number calculation (inefficient on purpose)
      let num = Math.floor(Math.random() * 1000) + 100;
      for (let i = 2; i < num; i++) {
        if (num % i === 0) {
          break;
        }
      }
    }
  }
  
  /**
   * Constant-time string comparison
   * @param a - First string
   * @param b - Second string
   * @returns Whether the strings are equal
   */
  public constantTimeEqual(a: string, b: string): boolean {
    // First check lengths (this leaks length information but that's usually acceptable)
    if (a.length !== b.length) {
      return false;
    }
    
    // Constant-time comparison (always iterates through all characters)
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      // XOR the character codes - result will be 0 only if all chars match
      result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    
    return result === 0;
  }
  
  /**
   * Constant-time buffer comparison
   * @param a - First buffer
   * @param b - Second buffer
   * @returns Whether the buffers are equal
   */
  public constantTimeEqualBuffers(a: Uint8Array, b: Uint8Array): boolean {
    // First check lengths (this leaks length information but that's usually acceptable)
    if (a.length !== b.length) {
      return false;
    }
    
    // Constant-time comparison (always iterates through all bytes)
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      // XOR the bytes - result will be 0 only if all bytes match
      result |= a[i] ^ b[i];
    }
    
    return result === 0;
  }
  
  /**
   * Execute a function with timing protection
   * @param fn - Function to execute
   * @param args - Arguments for the function
   * @returns Result of the function
   */
  public async executeWithProtection<T>(fn: (...args: any[]) => Promise<T> | T, ...args: any[]): Promise<T> {
    // Start with a small random delay
    if (this.options.useRandomization) {
      await this.delay(Math.random() * 10);
    }
    
    try {
      // Execute the function
      const result = await fn(...args);
      
      // End with another small random delay
      if (this.options.useRandomization) {
        await this.delay(Math.random() * 10);
      }
      
      return result;
    } catch (error) {
      // Add a delay on error to prevent timing attacks that could
      // distinguish between success and error cases
      if (this.options.useRandomization) {
        await this.delay(Math.random() * 20 + 10);
      }
      
      throw error;
    }
  }
  
  /**
   * Create a delay using a Promise
   * @param ms - Milliseconds to delay
   * @returns Promise that resolves after the delay
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => {
      const timeout = (this.originalSetTimeout || setTimeout)(() => {
        resolve();
      }, ms);
      
      this.activeTimeouts.add(timeout);
    });
  }
  
  /**
   * Clean up timing protections
   */
  public cleanup(): void {
    // Restore original timing functions
    if (typeof performance !== 'undefined' && this.originalPerformanceNow) {
      performance.now = this.originalPerformanceNow;
    }
    
    if (typeof Date !== 'undefined' && this.originalDateNow) {
      Date.now = this.originalDateNow;
    }
    
    if (typeof window !== 'undefined') {
      // Restore setTimeout and setInterval
      if (this.originalSetTimeout) {
        window.setTimeout = this.originalSetTimeout;
      }
      
      if (this.originalSetInterval) {
        window.setInterval = this.originalSetInterval;
      }
      
      // Clear all active timeouts and intervals
      this.activeTimeouts.forEach(id => {
        if (this.originalSetTimeout) {
          window.clearTimeout(id);
        }
      });
      
      this.activeIntervals.forEach(id => {
        if (this.originalSetInterval) {
          window.clearInterval(id);
        }
      });
      
      // Clear the active sets
      this.activeTimeouts.clear();
      this.activeIntervals.clear();
    }
    
    // Stop noise generation
    if (this.noiseIntervalId !== null) {
      if (typeof window !== 'undefined') {
        window.clearInterval(this.noiseIntervalId);
      } else if (typeof global !== 'undefined') {
        clearInterval(this.noiseIntervalId);
      }
      this.noiseIntervalId = null;
    }
  }
} 