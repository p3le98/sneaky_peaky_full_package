/**
 * Device Optimizer
 * 
 * Optimizes cryptographic operations based on device capabilities.
 * Automatically adjusts parameters for quantum-resistant algorithms
 * based on the detected capabilities of the current device.
 */

// Add declaration for deviceMemory which is not in all TypeScript versions
declare global {
  interface Navigator {
    deviceMemory?: number;
  }
}

/**
 * Device capability detection results
 */
export interface DeviceCapabilities {
  // Hardware capabilities
  cpuCores: number;
  memoryEstimate: number; // in MB
  isLowEndDevice: boolean;
  isHighEndDevice: boolean;
  supportsSIMD: boolean;
  supportsSharedArrayBuffer: boolean;
  
  // Performance measurements
  benchmarkScore: number;
  cryptoOperationsPerSecond: number;
  
  // Browser features
  supportsWebWorkers: boolean;
  supportsWasm: boolean;
  
  // Storage capabilities
  persistentStorageAvailable: boolean;
  estimatedStorageQuota: number; // in MB
}

/**
 * Quantum algorithm optimization settings
 */
export interface QuantumAlgorithmSettings {
  // Algorithm selection
  preferredAlgorithm: 'kyber' | 'mceliece' | 'ntru' | 'sike';
  
  // Key size optimizations
  keySize: number; // in bits
  securityLevel: 'basic' | 'medium' | 'high' | 'paranoid';
  
  // Performance settings
  useCache: boolean;
  cacheLifetime: number; // in milliseconds
  useWorker: boolean;
  
  // Hybrid mode settings
  useHybridMode: boolean;
  classicalAlgorithm: 'x25519' | 'p256' | 'p384' | 'p521';
}

/**
 * Device optimizer that detects capabilities and provides optimal settings
 */
export class DeviceOptimizer {
  private capabilities: DeviceCapabilities | null = null;
  
  /**
   * Detect device capabilities asynchronously
   */
  async detectCapabilities(): Promise<DeviceCapabilities> {
    if (this.capabilities) {
      return this.capabilities;
    }
    
    // Detect CPU cores
    const cpuCores = navigator.hardwareConcurrency || 2;
    
    // Estimate available memory
    const memoryEstimate = this.estimateAvailableMemory();
    
    // Test for SIMD support
    const supportsSIMD = await this.detectSIMDSupport();
    
    // Check for SharedArrayBuffer support
    const supportsSharedArrayBuffer = typeof SharedArrayBuffer !== 'undefined';
    
    // Check for Web Workers support
    const supportsWebWorkers = typeof Worker !== 'undefined';
    
    // Check for WebAssembly support
    const supportsWasm = typeof WebAssembly !== 'undefined';
    
    // Run a crypto benchmark
    const benchmarkResults = await this.runCryptoBenchmark();
    
    // Check storage capabilities
    const storageCapabilities = await this.checkStorageCapabilities();
    
    // Determine device class
    const isLowEndDevice = cpuCores <= 2 && memoryEstimate < 2048;
    const isHighEndDevice = cpuCores >= 4 && memoryEstimate >= 4096;
    
    this.capabilities = {
      cpuCores,
      memoryEstimate,
      isLowEndDevice,
      isHighEndDevice,
      supportsSIMD,
      supportsSharedArrayBuffer,
      benchmarkScore: benchmarkResults.score,
      cryptoOperationsPerSecond: benchmarkResults.operationsPerSecond,
      supportsWebWorkers,
      supportsWasm,
      persistentStorageAvailable: storageCapabilities.persistentAvailable,
      estimatedStorageQuota: storageCapabilities.estimatedQuota
    };
    
    return this.capabilities;
  }
  
  /**
   * Get optimized settings for quantum algorithms based on device capabilities
   */
  async getOptimalSettings(): Promise<QuantumAlgorithmSettings> {
    const capabilities = await this.detectCapabilities();
    
    // Default settings (for medium devices)
    const settings: QuantumAlgorithmSettings = {
      preferredAlgorithm: 'kyber',
      keySize: 1024, // default to Kyber-1024
      securityLevel: 'medium',
      useCache: true,
      cacheLifetime: 5 * 60 * 1000, // 5 minutes
      useWorker: capabilities.supportsWebWorkers,
      useHybridMode: true,
      classicalAlgorithm: 'x25519'
    };
    
    // Adjust settings based on device capabilities
    if (capabilities.isLowEndDevice) {
      // For low-end devices, use smaller keys for better performance
      settings.keySize = 768; // Kyber-768
      settings.securityLevel = 'basic';
      settings.cacheLifetime = 10 * 60 * 1000; // 10 minutes (more aggressive caching)
    } else if (capabilities.isHighEndDevice) {
      // For high-end devices, use larger keys for better security
      settings.keySize = 1024; // Kyber-1024
      settings.securityLevel = 'high';
      settings.classicalAlgorithm = 'p384'; // Stronger classical component
    }
    
    // If Web Workers are not supported, always disable worker usage
    if (!capabilities.supportsWebWorkers) {
      settings.useWorker = false;
    }
    
    // If memory is very limited, adjust caching strategy
    if (capabilities.memoryEstimate < 1024) {
      settings.useCache = capabilities.persistentStorageAvailable; // Only use cache if persistent storage is available
      settings.cacheLifetime = 2 * 60 * 1000; // 2 minutes (shorter cache lifetime)
    }
    
    // For devices with strong capabilities, we can use more secure algorithms
    if (capabilities.benchmarkScore > 80 && capabilities.cpuCores >= 4) {
      settings.preferredAlgorithm = 'mceliece'; // More secure but computationally intensive
      settings.useHybridMode = true;
      settings.classicalAlgorithm = 'p521'; // Strongest classical component
    }
    
    return settings;
  }
  
  /**
   * Estimate available memory
   */
  private estimateAvailableMemory(): number {
    // Try to use deviceMemory API if available
    if (navigator.deviceMemory) {
      return navigator.deviceMemory * 1024; // Convert GB to MB
    }
    
    // Otherwise use a heuristic based on user agent and platform
    const userAgent = navigator.userAgent;
    
    if (/iPhone|iPad|iPod/.test(userAgent)) {
      // iOS devices - conservative estimate
      return 1024; // 1GB
    } else if (/Android/.test(userAgent)) {
      // Android devices
      if (/SM-G|Galaxy S|Pixel [4-9]/.test(userAgent)) {
        // High-end Android devices
        return 4096; // 4GB
      } else {
        // Mid-to-low end Android
        return 2048; // 2GB
      }
    } else {
      // Desktop/laptop
      return 4096; // 4GB conservative default
    }
  }
  
  /**
   * Detect SIMD support
   */
  private async detectSIMDSupport(): Promise<boolean> {
    if (typeof WebAssembly === 'undefined') {
      return false;
    }
    
    // Test for SIMD support using WebAssembly feature detection
    try {
      // Check for SIMD support in WebAssembly
      const simdSupported = WebAssembly.validate(new Uint8Array([
        0x00, 0x61, 0x73, 0x6d, // Magic bytes for WebAssembly binary: "\0asm"
        0x01, 0x00, 0x00, 0x00, // Version: 1
        0x00,                   // Custom section
        0x0F,                   // Section size
        0x06,                   // String length
        0x73, 0x69, 0x6d, 0x64, 0x31, 0x32, 0x38, // "simd128"
        0x02,                   // Indicator of Global Subsection
        0x01,                   // Number of globals
        0x7b,                   // v128 SIMD type
        0x00                    // const
      ]));
      
      return simdSupported;
    } catch (error) {
      console.warn('Error detecting SIMD support:', error);
      return false;
    }
  }
  
  /**
   * Run a basic crypto benchmark to assess device performance
   */
  private async runCryptoBenchmark(): Promise<{ score: number; operationsPerSecond: number }> {
    try {
      // Use built-in crypto functions for benchmark
      const iterations = 100;
      const data = new Uint8Array(10000); // 10KB data
      crypto.getRandomValues(data);
      
      const start = performance.now();
      
      // Perform some crypto operations
      for (let i = 0; i < iterations; i++) {
        await crypto.subtle.digest('SHA-256', data.slice(0, 100 * (i % 100) + 100));
      }
      
      const end = performance.now();
      const timePerOperation = (end - start) / iterations;
      const operationsPerSecond = Math.floor(1000 / timePerOperation);
      
      // Normalize score: 100 is a good score, 0 is terrible
      const normalizedScore = Math.min(100, Math.max(0, 
        Math.floor(100 * (operationsPerSecond / 1000))
      ));
      
      return {
        score: normalizedScore,
        operationsPerSecond
      };
    } catch (error) {
      console.warn('Error running crypto benchmark:', error);
      return {
        score: 50, // default middle value
        operationsPerSecond: 500
      };
    }
  }
  
  /**
   * Check storage capabilities
   */
  private async checkStorageCapabilities(): Promise<{ 
    persistentAvailable: boolean;
    estimatedQuota: number;
  }> {
    try {
      // Check if persistent storage is available
      let persistentAvailable = false;
      let estimatedQuota = 0;
      
      if (navigator.storage && navigator.storage.persist) {
        persistentAvailable = await navigator.storage.persist();
      }
      
      // Estimate available storage
      if (navigator.storage && navigator.storage.estimate) {
        const estimate = await navigator.storage.estimate();
        estimatedQuota = Math.floor((estimate.quota || 0) / (1024 * 1024)); // Convert to MB
      }
      
      return {
        persistentAvailable,
        estimatedQuota
      };
    } catch (error) {
      console.warn('Error checking storage capabilities:', error);
      return {
        persistentAvailable: false,
        estimatedQuota: 50 // Default conservative estimate in MB
      };
    }
  }
  
  /**
   * Get optimized key size based on device capabilities and security requirements
   */
  async getOptimalKeySize(securityLevel: 'basic' | 'medium' | 'high' | 'paranoid' = 'medium'): Promise<number> {
    const capabilities = await this.detectCapabilities();
    
    // Adjust key size based on security level and device capability
    switch (securityLevel) {
      case 'basic':
        return capabilities.isLowEndDevice ? 768 : 1024;
      case 'medium':
        return capabilities.isLowEndDevice ? 1024 : 1344;
      case 'high':
        return capabilities.isHighEndDevice ? 1344 : 1024;
      case 'paranoid':
        return 1344; // Always use maximum key size
      default:
        return 1024; // Default key size
    }
  }
  
  /**
   * Should the app use Web Workers for crypto operations?
   */
  async shouldUseWebWorkers(): Promise<boolean> {
    const capabilities = await this.detectCapabilities();
    
    // Use Web Workers if supported and the device has multiple cores
    return capabilities.supportsWebWorkers && capabilities.cpuCores > 1;
  }
  
  /**
   * Should the app use hybrid cryptography mode?
   */
  async shouldUseHybridMode(): Promise<boolean> {
    // Always use hybrid mode as it provides the best security
    return true;
  }
} 