/**
 * @fileoverview Device Profiler
 * 
 * Security Controls:
 * - NIST 800-53 SC-39: Process Isolation
 * - NIST 800-53 SC-40: Wireless Link Protection
 */

/**
 * @enum DeviceTier
 * @description Hardware capability tiers
 */
export enum DeviceTier {
  TIER_1 = 'FLAGSHIP',    // Modern ARMv8+ with SIMD
  TIER_2 = 'MIDRANGE',    // ARMv7 with NEON
  TIER_3 = 'LEGACY'       // Legacy ARM/other
}

/**
 * @interface DeviceProfile
 * @description Device capabilities profile
 */
export interface DeviceProfile {
  tier: DeviceTier;
  hasSIMD: boolean;
  hasNEON: boolean;
  memoryMB: number;
  cpuCores: number;
}

/**
 * @class DeviceProfiler
 * @description Detects device capabilities and assigns crypto profiles
 */
export class DeviceProfiler {
  private profile: DeviceProfile;

  constructor() {
    this.profile = this.detectCapabilities();
  }

  /**
   * Detect device capabilities
   */
  private detectCapabilities(): DeviceProfile {
    // Check for SIMD support
    const hasSIMD = this.checkSIMDSupport();
    
    // Check for NEON support
    const hasNEON = this.checkNEONSupport();
    
    // Get memory info
    const memoryMB = this.getMemoryMB();
    
    // Get CPU info
    const cpuCores = this.getCPUCores();

    // Determine tier based on capabilities
    const tier = this.determineTier(hasSIMD, hasNEON, memoryMB, cpuCores);

    return {
      tier,
      hasSIMD,
      hasNEON,
      memoryMB,
      cpuCores
    };
  }

  /**
   * Check for SIMD support
   */
  private checkSIMDSupport(): boolean {
    try {
      // Check for WebAssembly SIMD support
      if (typeof WebAssembly !== 'undefined') {
        const simd = new WebAssembly.Module(
          new Uint8Array([
            0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
            0x01, 0x05, 0x01, 0x60, 0x00, 0x01, 0x7b
          ])
        );
        return true;
      }
    } catch (e) {
      return false;
    }
    return false;
  }

  /**
   * Check for NEON support
   */
  private checkNEONSupport(): boolean {
    // Check for ARM NEON support
    if (typeof navigator !== 'undefined') {
      const userAgent = navigator.userAgent.toLowerCase();
      return userAgent.includes('arm') || userAgent.includes('aarch64');
    }
    return false;
  }

  /**
   * Get available memory in MB
   */
  private getMemoryMB(): number {
    if (typeof navigator !== 'undefined' && 'deviceMemory' in navigator) {
      return (navigator as any).deviceMemory * 1024;
    }
    return 1024; // Default to 1GB if unknown
  }

  /**
   * Get number of CPU cores
   */
  private getCPUCores(): number {
    if (typeof navigator !== 'undefined' && 'hardwareConcurrency' in navigator) {
      return navigator.hardwareConcurrency;
    }
    return 2; // Default to 2 cores if unknown
  }

  /**
   * Determine device tier based on capabilities
   */
  private determineTier(
    hasSIMD: boolean,
    hasNEON: boolean,
    memoryMB: number,
    cpuCores: number
  ): DeviceTier {
    if (hasSIMD && memoryMB >= 2048 && cpuCores >= 4) {
      return DeviceTier.TIER_1;
    } else if (hasNEON && memoryMB >= 1024 && cpuCores >= 2) {
      return DeviceTier.TIER_2;
    }
    return DeviceTier.TIER_3;
  }

  /**
   * Get current device profile
   */
  getProfile(): DeviceProfile {
    return this.profile;
  }
  
  /**
   * Get current device tier
   */
  getDeviceTier(): DeviceTier {
    return this.profile.tier;
  }
} 