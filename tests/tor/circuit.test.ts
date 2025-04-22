import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TorCircuit } from '../../src/tor/circuit';

describe('TorCircuit', () => {
  let originalSetTimeout: typeof setTimeout;
  
  beforeEach(() => {
    // Save original setTimeout
    originalSetTimeout = global.setTimeout;
    
    // Mock setTimeout to make tests run faster
    global.setTimeout = vi.fn((callback) => {
      callback();
      return 0 as any;
    });
    
    // Mock Date.now to return predictable values
    vi.spyOn(Date, 'now').mockImplementation(() => 1617192000000); // April 1, 2021
    
    // Mock Math.random to return predictable values
    vi.spyOn(Math, 'random').mockImplementation(() => 0.5);
  });
  
  afterEach(() => {
    // Restore original setTimeout
    global.setTimeout = originalSetTimeout;
    
    // Clear all mocks
    vi.clearAllMocks();
  });
  
  describe('constructor', () => {
    it('should create a circuit with the provided config', () => {
      const config = {
        networkType: 'wifi',
        batteryLevel: 75,
        isCharging: true
      };
      
      const circuit = new TorCircuit(config);
      
      // Test generated circuit ID format
      expect(circuit.getInfo().circuitId).toMatch(/^circ-[a-z0-9]+-[a-z0-9]+$/);
      expect(circuit.getInfo().config).toEqual(config);
      expect(circuit.isReserved()).toBe(false);
      expect(circuit.getLastUsed()).toBe(1617192000000);
      expect(circuit.getErrorCount()).toBe(0);
    });
  });
  
  describe('setReserved', () => {
    it('should update the reserved status', () => {
      const circuit = new TorCircuit({
        networkType: 'wifi',
        batteryLevel: 75,
        isCharging: true
      });
      
      expect(circuit.isReserved()).toBe(false);
      
      circuit.setReserved(true);
      
      expect(circuit.isReserved()).toBe(true);
      
      circuit.setReserved(false);
      
      expect(circuit.isReserved()).toBe(false);
    });
  });
  
  describe('send', () => {
    it('should simulate network delay based on configuration', async () => {
      const circuit = new TorCircuit({
        networkType: 'wifi',
        batteryLevel: 75,
        isCharging: true
      });
      
      const data = new Uint8Array([1, 2, 3, 4]);
      
      const result = await circuit.send(data);
      
      // Verify setTimeout was called with the correct delay
      expect(setTimeout).toHaveBeenCalled();
      
      // Verify result is correct size
      expect(result.length).toBe(data.length);
      
      // Verify lastUsed timestamp was updated
      expect(circuit.getLastUsed()).toBe(1617192000000);
    });
    
    it('should apply higher delay for cellular networks', async () => {
      const circuit = new TorCircuit({
        networkType: 'cellular',
        batteryLevel: 75,
        isCharging: true
      });
      
      const data = new Uint8Array([1, 2, 3, 4]);
      
      await circuit.send(data);
      
      // Cellular has base delay of 200 instead of 100
      expect(setTimeout).toHaveBeenCalledWith(expect.any(Function), 200);
    });
    
    it('should apply delay factor for battery conservation', async () => {
      const circuit = new TorCircuit({
        networkType: 'wifi',
        batteryLevel: 75,
        isCharging: false // Not charging
      });
      
      const data = new Uint8Array([1, 2, 3, 4]);
      
      await circuit.send(data);
      
      // WiFi has base delay of 100, but with 1.5x factor when not charging
      expect(setTimeout).toHaveBeenCalledWith(expect.any(Function), 150);
    });
    
    it('should increment error count on failure', async () => {
      const circuit = new TorCircuit({
        networkType: 'wifi',
        batteryLevel: 75,
        isCharging: true
      });
      
      // Mock setTimeout to throw an error
      global.setTimeout = vi.fn((_callback) => {
        throw new Error('Network error');
      });
      
      const data = new Uint8Array([1, 2, 3, 4]);
      
      await expect(circuit.send(data)).rejects.toThrow('Network error');
      
      expect(circuit.getErrorCount()).toBe(1);
    });
    
    it('should throw circuit failed error after max errors', async () => {
      const circuit = new TorCircuit({
        networkType: 'wifi',
        batteryLevel: 75,
        isCharging: true
      });
      
      // Mock setTimeout to throw an error
      global.setTimeout = vi.fn((_callback) => {
        throw new Error('Network error');
      });
      
      const data = new Uint8Array([1, 2, 3, 4]);
      
      // First 3 errors should propagate the original error
      await expect(circuit.send(data)).rejects.toThrow('Network error');
      await expect(circuit.send(data)).rejects.toThrow('Network error');
      await expect(circuit.send(data)).rejects.toThrow('Network error');
      
      // The 4th error should throw a circuit failed error
      await expect(circuit.send(data)).rejects.toThrow('Circuit failed');
      
      expect(circuit.getErrorCount()).toBe(4);
    });
  });
  
  describe('resetErrorCount', () => {
    it('should reset the error count to zero', async () => {
      const circuit = new TorCircuit({
        networkType: 'wifi',
        batteryLevel: 75,
        isCharging: true
      });
      
      // Mock setTimeout to throw an error
      global.setTimeout = vi.fn((_callback) => {
        throw new Error('Network error');
      });
      
      const data = new Uint8Array([1, 2, 3, 4]);
      
      // Generate some errors
      try { await circuit.send(data); } catch (e) { /* ignore */ }
      try { await circuit.send(data); } catch (e) { /* ignore */ }
      
      expect(circuit.getErrorCount()).toBe(2);
      
      circuit.resetErrorCount();
      
      expect(circuit.getErrorCount()).toBe(0);
    });
  });
}); 