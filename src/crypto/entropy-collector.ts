/**
 * @file entropy-collector.ts
 * @description Collects entropy from various sources to strengthen cryptographic key generation
 * 
 * This implements a supplementary entropy source that can be combined with the system CSPRNG
 * to enhance security against potential weaknesses in platform random number generators.
 * 
 * @security
 * - Enhances system RNG with environmental entropy
 * - Uses multiple entropy sources to mitigate single-source weaknesses
 * - Implements entropy pool with continuous mixing
 */

export class EntropyCollector {
  private entropyPool: Uint8Array = new Uint8Array(128); // 1024 bits of entropy
  private collectionEvents: string[] = [
    'mousemove', 'keypress', 'touchmove', 'devicemotion', 'deviceorientation', 'scroll'
  ];
  private isCollecting: boolean = false;
  private poolPosition: number = 0;
  private readonly poolSize: number = 128;
  private collectionCallbacks: Map<string, EventListener> = new Map();
  private timerJitterHandle?: number;
  private entropyReadyResolvers: ((value: void) => void)[] = [];
  private entropyQuality: number = 0; // 0-100% estimate of entropy quality
  
  constructor() {
    // Pre-fill pool with system random values
    crypto.getRandomValues(this.entropyPool);
  }
  
  /**
   * Start entropy collection from various sources
   * @returns This instance for method chaining
   */
  startCollection(): EntropyCollector {
    if (this.isCollecting) return this;
    
    this.isCollecting = true;
    
    // Add event listeners for UI events
    this.addEventListeners();
    
    // Add timer jitter collection
    this.collectTimerJitter();
    
    // Add network timing collection if in browser environment
    this.collectNetworkTiming();
    
    return this;
  }

  /**
   * Stop entropy collection
   */
  stopCollection(): void {
    if (!this.isCollecting) return;
    
    // Remove event listeners
    this.removeEventListeners();
    
    // Stop timer jitter collection
    if (this.timerJitterHandle !== undefined) {
      clearInterval(this.timerJitterHandle);
      this.timerJitterHandle = undefined;
    }
    
    this.isCollecting = false;
  }
  
  /**
   * Get collected entropy
   * @param bytes Number of bytes of entropy to return
   * @param minQuality Minimum entropy quality (0-100) to wait for
   * @returns Promise that resolves to a Uint8Array of entropy
   */
  async getEntropy(bytes: number, minQuality: number = 50): Promise<Uint8Array> {
    // Ensure we have enough entropy of sufficient quality
    if (this.entropyQuality < minQuality) {
      await this.ensureEntropy(minQuality);
    }
    
    // Mix with system CSPRNG
    const systemRandom = new Uint8Array(bytes);
    crypto.getRandomValues(systemRandom);
    
    // XOR with our entropy pool using sliding window
    const result = new Uint8Array(bytes);
    for (let i = 0; i < bytes; i++) {
      // Use a different starting position for each call to avoid predictability
      const poolIdx = (this.poolPosition + i) % this.poolSize;
      result[i] = systemRandom[i] ^ this.entropyPool[poolIdx];
    }
    
    // Stir the pool after use to prevent state reconstruction
    this.stirPool();
    
    return result;
  }
  
  /**
   * Get the estimated quality of collected entropy (0-100%)
   */
  getEntropyQuality(): number {
    return this.entropyQuality;
  }
  
  /**
   * Add event listeners for entropy collection
   * @private
   */
  private addEventListeners(): void {
    // For each event type, create and store a bound callback
    this.collectionEvents.forEach(eventName => {
      const callback = this.createEventCallback(eventName);
      this.collectionCallbacks.set(eventName, callback);
      
      // Try to add global event listener (browser environment)
      try {
        window.addEventListener(eventName, callback, { passive: true });
      } catch (e) {
        // Not in browser or event not supported
      }
    });
  }
  
  /**
   * Remove event listeners
   * @private
   */
  private removeEventListeners(): void {
    this.collectionEvents.forEach(eventName => {
      const callback = this.collectionCallbacks.get(eventName);
      if (callback) {
        try {
          window.removeEventListener(eventName, callback);
        } catch (e) {
          // Not in browser or event not supported
        }
      }
    });
    this.collectionCallbacks.clear();
  }
  
  /**
   * Create an event callback for a specific event type
   * @private
   */
  private createEventCallback(eventType: string): EventListener {
    return ((event: Event) => {
      // Extract entropy from event properties
      let data: number[] = [];
      
      // Common properties for all events
      data.push(Date.now() & 0xFF);
      data.push((Date.now() >> 8) & 0xFF);
      
      // Event-specific properties
      if (eventType === 'mousemove' && event instanceof MouseEvent) {
        data.push(event.clientX & 0xFF);
        data.push(event.clientY & 0xFF);
        data.push(event.screenX & 0xFF);
        data.push(event.screenY & 0xFF);
        data.push(event.movementX & 0xFF);
        data.push(event.movementY & 0xFF);
      } else if (eventType === 'keypress' && event instanceof KeyboardEvent) {
        // Only use timing, not the actual key for privacy
        data.push(event.timeStamp & 0xFF);
      } else if (eventType === 'devicemotion' && 'accelerationIncludingGravity' in event) {
        // DeviceMotionEvent - extract acceleration data
        const accel = (event as any).accelerationIncludingGravity;
        if (accel) {
          if (accel.x) data.push(Math.floor(accel.x * 100) & 0xFF);
          if (accel.y) data.push(Math.floor(accel.y * 100) & 0xFF);
          if (accel.z) data.push(Math.floor(accel.z * 100) & 0xFF);
        }
      }
      
      // Add to entropy pool
      this.addEntropyData(new Uint8Array(data));
    }) as EventListener;
  }
  
  /**
   * Collect entropy from timer jitter
   * @private
   */
  private collectTimerJitter(): void {
    let lastTime = Date.now();
    let measurements: number[] = [];
    
    this.timerJitterHandle = window.setInterval(() => {
      const now = Date.now();
      const diff = now - lastTime;
      lastTime = now;
      
      // Only use the lower bits which contain jitter
      const jitter = diff & 0x0F;
      measurements.push(jitter);
      
      // After collecting enough measurements, add to entropy pool
      if (measurements.length >= 8) {
        this.addEntropyData(new Uint8Array(measurements));
        measurements = [];
      }
    }, 5) as unknown as number; // Use 5ms interval to capture timing jitter
  }
  
  /**
   * Collect entropy from network timing
   * @private
   */
  private collectNetworkTiming(): void {
    // Only works in browser
    if (typeof performance === 'undefined' || !performance.now) {
      return;
    }
    
    // Use resource timing API if available
    if (performance.getEntriesByType) {
      const processNetworkEntries = () => {
        const entries = performance.getEntriesByType('resource');
        if (entries.length > 0) {
          const timingData = new Uint8Array(entries.length);
          
          for (let i = 0; i < entries.length; i++) {
            // Use the microsecond portion of timing measurements
            const duration = entries[i].duration;
            timingData[i] = Math.floor(duration * 1000) & 0xFF;
          }
          
          this.addEntropyData(timingData);
          
          // Clear used entries if possible
          if (performance.clearResourceTimings) {
            performance.clearResourceTimings();
          }
        }
      };
      
      // Check periodically for new network requests
      setInterval(processNetworkEntries, 5000);
    }
  }
  
  /**
   * Add raw entropy data to the pool with mixing
   * @private
   */
  private addEntropyData(data: Uint8Array): void {
    // Mix new data into the pool
    for (let i = 0; i < data.length; i++) {
      // Mix data into pool with position tracking
      this.entropyPool[this.poolPosition] ^= data[i];
      this.poolPosition = (this.poolPosition + 1) % this.poolSize;
      
      // Every 8 bytes, perform pool stirring
      if (i % 8 === 7) {
        this.stirPool();
      }
    }
    
    // Update entropy quality estimate
    this.updateEntropyQuality(data.length);
    
    // Notify any waiting promises
    this.notifyEntropyReady();
  }
  
  /**
   * Stir the entropy pool to distribute entropy
   * @private
   */
  private stirPool(): void {
    // Simple mixing function - in a real implementation, use a proper mixing function
    // like SHA-256 or a dedicated entropy extractor

    // First round: mix nearby bytes
    for (let i = 0; i < this.poolSize - 1; i++) {
      this.entropyPool[i] ^= this.entropyPool[(i + 1) % this.poolSize];
    }
    
    // Second round: mix distant bytes
    for (let i = 0; i < this.poolSize; i++) {
      this.entropyPool[i] ^= this.entropyPool[(i + this.poolSize / 2) % this.poolSize];
    }
    
    // Third round: rotate bytes
    const temp = new Uint8Array(this.poolSize);
    for (let i = 0; i < this.poolSize; i++) {
      temp[(i + 3) % this.poolSize] = this.entropyPool[i];
    }
    
    this.entropyPool = temp;
  }
  
  /**
   * Ensure we have sufficient entropy before returning
   * @private
   */
  private async ensureEntropy(minQuality: number): Promise<void> {
    // If we already have enough entropy, return immediately
    if (this.entropyQuality >= minQuality) {
      return;
    }
    
    // Start collection if not already collecting
    if (!this.isCollecting) {
      this.startCollection();
    }
    
    // Create a promise that will resolve when we have enough entropy
    return new Promise((resolve) => {
      this.entropyReadyResolvers.push(resolve);
      
      // Safety timeout - resolve after a maximum time
      // This ensures we don't block indefinitely if we can't get enough entropy
      setTimeout(() => {
        // Remove this resolver from the list
        const index = this.entropyReadyResolvers.indexOf(resolve);
        if (index !== -1) {
          this.entropyReadyResolvers.splice(index, 1);
          resolve();
        }
      }, 5000);
    });
  }
  
  /**
   * Notify waiting promises that entropy is ready
   * @private
   */
  private notifyEntropyReady(): void {
    // Only notify if we have sufficient entropy quality
    if (this.entropyQuality >= 50 && this.entropyReadyResolvers.length > 0) {
      // Resolve all waiting promises
      const resolvers = [...this.entropyReadyResolvers];
      this.entropyReadyResolvers = [];
      
      for (const resolve of resolvers) {
        resolve();
      }
    }
  }
  
  /**
   * Update the entropy quality estimate
   * @private
   */
  private updateEntropyQuality(newBytesAdded: number): void {
    // Simple quality estimator: based on amount of data added and sources
    // In a real implementation, use entropy estimation techniques

    // Each byte of data increases quality, up to a cap
    const currentQuality = this.entropyQuality;
    const bytesContribution = newBytesAdded * 0.1; // 0.1% per byte
    
    // If we have been collecting for a while, quality increases
    const collectionTypesActive = Array.from(this.collectionCallbacks.keys()).length;
    const sourcesDiversity = collectionTypesActive / this.collectionEvents.length * 20; // 0-20%
    
    // Combined quality calculation
    this.entropyQuality = Math.min(100, currentQuality + bytesContribution + (sourcesDiversity * 0.1));
    
    // Quality degradation over time
    const degradeQuality = () => {
      // Slowly reduce entropy quality if not collecting
      if (!this.isCollecting && this.entropyQuality > 0) {
        this.entropyQuality = Math.max(0, this.entropyQuality - 1);
      }
      
      // Continue degradation while we have quality
      if (this.entropyQuality > 0) {
        setTimeout(degradeQuality, 10000); // Check every 10 seconds
      }
    };
    
    // Start degradation process if first contribution
    if (currentQuality === 0 && this.entropyQuality > 0) {
      setTimeout(degradeQuality, 10000);
    }
  }
  
  /**
   * Export entropy collector statistics (non-sensitive)
   */
  getStats(): Record<string, any> {
    return {
      isCollecting: this.isCollecting,
      poolSize: this.poolSize,
      entropyQuality: this.entropyQuality,
      activeCollectionMethods: Array.from(this.collectionCallbacks.keys()),
      availableCollectionMethods: this.collectionEvents
    };
  }
} 