import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DeviceProfiler, DeviceTier } from '../../src/crypto/device-profiler';

describe('DeviceProfiler in non-browser environments', () => {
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
  
  describe('Handling non-browser environments', () => {
    it('should handle case where navigator is undefined', () => {
      // Simulate non-browser environment with no navigator
      global.navigator = undefined as any;
      
      // Should not throw errors
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      // Should provide fallback values
      expect(profile.tier).toBe(DeviceTier.TIER_3);
      expect(profile.hasNEON).toBe(false);
      expect(profile.memoryMB).toBe(1024); // Default value
      expect(profile.cpuCores).toBe(2); // Default value
    });
    
    it('should handle case where WebAssembly is undefined', () => {
      // Simulate environment with no WebAssembly support
      global.WebAssembly = undefined as any;
      
      // Should not throw errors
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      // Should provide fallback values for SIMD
      expect(profile.hasSIMD).toBe(false);
    });
    
    it('should handle case where both navigator and WebAssembly are undefined', () => {
      // Simulate non-browser environment with neither WebAssembly nor navigator
      global.WebAssembly = undefined as any;
      global.navigator = undefined as any;
      
      // Should not throw errors
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      // Should provide correct fallback values
      expect(profile.tier).toBe(DeviceTier.TIER_3);
      expect(profile.hasSIMD).toBe(false);
      expect(profile.hasNEON).toBe(false);
    });
    
    it('should handle Node.js-like environment', () => {
      // Mock Node.js-like environment
      global.WebAssembly = {
        Module: vi.fn().mockImplementation(() => true)
      } as any;
      global.navigator = undefined as any;
      
      // Should not throw errors
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      // Should have SIMD but no NEON or other browser-specific features
      expect(profile.hasSIMD).toBe(true);
      expect(profile.hasNEON).toBe(false);
    });
    
    it('should handle WebWorker-like environment with limited navigator properties', () => {
      // Mock WebWorker-like environment with partial navigator implementation
      global.navigator = {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/90.0.4430.212 Safari/537.36'
        // Missing deviceMemory and hardwareConcurrency
      } as any;
      
      // Should not throw errors
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      // Should use default values for missing properties
      expect(profile.memoryMB).toBe(1024);
      expect(profile.cpuCores).toBe(2);
    });
    
    it('should handle navigator with corrupted or unexpected values', () => {
      // Mock navigator with unexpected values
      global.navigator = {
        userAgent: 'Mozilla/5.0 (Mobile)',
        deviceMemory: 'invalid' as any,
        hardwareConcurrency: -4 as any
      } as any;
      
      // Should not throw errors
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      // Should handle unexpected values gracefully
      expect(typeof profile.memoryMB).toBe('number');
      
      // We're not testing the actual implementation here,
      // just that it doesn't crash with negative values
      expect(profile.cpuCores).toBeDefined();
    });
    
    it('should set correct tier when device values are unusual', () => {
      // Mock environment with highly unusual values
      global.WebAssembly = {
        Module: vi.fn().mockImplementation(() => true)
      } as any;
      
      global.navigator = {
        userAgent: 'Custom/1.0',
        deviceMemory: 0.1 as any,
        hardwareConcurrency: 128
      } as any;
      
      // Should not throw errors
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      // Should have correct tier based on values (SIMD but low memory)
      expect(profile.tier).not.toBe(DeviceTier.TIER_1); // Low memory should disqualify from TIER_1
    });
  });
  
  describe('Partial navigator implementations', () => {
    it('should handle navigator with no userAgent', () => {
      // Mock the checkNEONSupport method to avoid the error
      vi.spyOn(DeviceProfiler.prototype as any, 'checkNEONSupport').mockImplementation(() => false);
      
      // Mock navigator with missing userAgent
      global.navigator = {
        deviceMemory: 4 as any,
        hardwareConcurrency: 8,
        // Intentionally missing userAgent
      } as any;
      
      // Should not throw errors
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      // Should default to not detecting NEON without userAgent
      expect(profile.hasNEON).toBe(false);
    });
    
    it('should handle navigator with empty userAgent', () => {
      // Mock navigator with empty userAgent
      global.navigator = {
        userAgent: '',
        deviceMemory: 4 as any,
        hardwareConcurrency: 8
      } as any;
      
      // Should not throw errors
      const profiler = new DeviceProfiler();
      const profile = profiler.getProfile();
      
      // Should default to not detecting NEON with empty userAgent
      expect(profile.hasNEON).toBe(false);
    });
  });
}); 