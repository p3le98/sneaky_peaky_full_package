import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DeviceProfiler, DeviceTier } from '../../src/crypto/device-profiler';

describe('DeviceProfiler', () => {
  let originalWebAssembly: any;
  let originalNavigator: any;
  
  beforeEach(() => {
    // Save original global objects
    originalWebAssembly = global.WebAssembly;
    originalNavigator = global.navigator;
    
    // Reset mocks for each test
    vi.resetAllMocks();
  });
  
  afterEach(() => {
    // Restore original global objects
    global.WebAssembly = originalWebAssembly;
    global.navigator = originalNavigator;
  });
  
  describe('detectCapabilities', () => {
    it('should identify TIER_1 for high-end devices', () => {
      // Mock WebAssembly SIMD support
      global.WebAssembly = {
        Module: vi.fn().mockImplementation(() => true)
      } as any;
      
      // Mock navigator with high-end device properties
      global.navigator = {
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0 Mobile/15E148 Safari/604.1 arm64',
        deviceMemory: 8,
        hardwareConcurrency: 8
      } as any;
      
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      expect(profile.tier).toBe(DeviceTier.TIER_1);
      expect(profile.hasSIMD).toBe(true);
      expect(profile.hasNEON).toBe(true);
      expect(profile.memoryMB).toBeGreaterThanOrEqual(2048);
      expect(profile.cpuCores).toBeGreaterThanOrEqual(4);
    });
    
    it('should identify TIER_2 for mid-range devices', () => {
      // Mock WebAssembly without SIMD support
      global.WebAssembly = {
        Module: vi.fn().mockImplementation(() => {
          throw new Error('No SIMD support');
        })
      } as any;
      
      // Mock navigator with mid-range device properties
      global.navigator = {
        userAgent: 'Mozilla/5.0 (Linux; Android 10; SM-A505F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/88.0.4324.181 Mobile Safari/537.36 arm',
        deviceMemory: 4,
        hardwareConcurrency: 4
      } as any;
      
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      expect(profile.tier).toBe(DeviceTier.TIER_2);
      expect(profile.hasSIMD).toBe(false);
      expect(profile.hasNEON).toBe(true);
      expect(profile.memoryMB).toBeGreaterThanOrEqual(1024);
      expect(profile.cpuCores).toBeGreaterThanOrEqual(2);
    });
    
    it('should identify TIER_3 for legacy devices', () => {
      // Mock no WebAssembly support
      global.WebAssembly = undefined as any;
      
      // Mock navigator with low-end device properties
      global.navigator = {
        userAgent: 'Mozilla/5.0 (Linux; U; Android 4.1.2; en-us; GT-I9100 Build/JZO54K) AppleWebKit/534.30 (KHTML, like Gecko) Version/4.0 Mobile Safari/534.30',
        deviceMemory: 1,
        hardwareConcurrency: 2
      } as any;
      
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      expect(profile.tier).toBe(DeviceTier.TIER_3);
      expect(profile.hasSIMD).toBe(false);
      expect(profile.hasNEON).toBe(true);
      expect(profile.memoryMB).toBeLessThan(2048);
    });
  });
  
  describe('checkSIMDSupport', () => {
    it('should return true when SIMD is supported', () => {
      // Mock WebAssembly SIMD support
      global.WebAssembly = {
        Module: vi.fn().mockImplementation(() => true)
      } as any;
      
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      expect(profile.hasSIMD).toBe(true);
    });
    
    it('should return false when SIMD is not supported', () => {
      // Mock WebAssembly without SIMD support
      global.WebAssembly = {
        Module: vi.fn().mockImplementation(() => {
          throw new Error('No SIMD support');
        })
      } as any;
      
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      expect(profile.hasSIMD).toBe(false);
    });
  });
  
  describe('checkNEONSupport', () => {
    it('should return true for ARM devices', () => {
      // Mock ARM device
      global.navigator = {
        userAgent: 'Mozilla/5.0 (Linux; Android 11; SM-G998B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/89.0.4389.105 Mobile Safari/537.36 arm64'
      } as any;
      
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      expect(profile.hasNEON).toBe(true);
    });
    
    it('should return false for non-ARM devices', () => {
      // Mock non-ARM device
      global.navigator = {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/89.0.4389.114 Safari/537.36'
      } as any;
      
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      expect(profile.hasNEON).toBe(false);
    });
  });
  
  describe('getMemoryMB', () => {
    it('should return correct memory value when deviceMemory is available', () => {
      // Mock device with memory information
      global.navigator = {
        deviceMemory: 4
      } as any;
      
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      expect(profile.memoryMB).toBe(4 * 1024);
    });
    
    it('should return default memory value when deviceMemory is not available', () => {
      // Mock device without memory information
      global.navigator = {} as any;
      
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      expect(profile.memoryMB).toBe(1024); // Default value
    });
  });
  
  describe('getCPUCores', () => {
    it('should return correct core count when hardwareConcurrency is available', () => {
      // Mock device with CPU information
      global.navigator = {
        hardwareConcurrency: 6
      } as any;
      
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      expect(profile.cpuCores).toBe(6);
    });
    
    it('should return default core count when hardwareConcurrency is not available', () => {
      // Mock device without CPU information
      global.navigator = {} as any;
      
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      expect(profile.cpuCores).toBe(2); // Default value
    });
  });
  
  describe('getDeviceTier', () => {
    it('should return the current tier', () => {
      // Mock high-end device
      global.WebAssembly = {
        Module: vi.fn().mockImplementation(() => true)
      } as any;
      
      global.navigator = {
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0 Mobile/15E148 Safari/604.1 arm64',
        deviceMemory: 8,
        hardwareConcurrency: 8
      } as any;
      
      const profiler = new DeviceProfiler();
      const tier = profiler.getDeviceTier();
      
      expect(tier).toBe(DeviceTier.TIER_1);
    });
  });
}); 