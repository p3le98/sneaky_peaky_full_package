import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TorService, Circuit, TrafficData } from '../../src/tor/latency';

describe('TorService', () => {
  let torService: TorService;
  let execMock: any;
  
  beforeEach(() => {
    // Mock the child_process.exec function
    execMock = vi.fn().mockResolvedValue({ stdout: '', stderr: '' });
    vi.mock('child_process', () => ({
      exec: (cmd: string, callback: any) => {
        execMock(cmd);
        callback(null, { stdout: '', stderr: '' });
      }
    }));
    
    vi.mock('util', () => ({
      promisify: vi.fn().mockImplementation((fn) => execMock)
    }));
    
    // Create a fresh TorService instance with test config
    torService = new TorService({
      transport: 'meek',
      useBridges: true,
      circuitRotationThreshold: 10,
      stealthMode: true
    });
  });
  
  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  describe('initialize', () => {
    it('should initialize the TorService and setup Tor configuration', async () => {
      await torService.initialize();
      
      expect(execMock).toHaveBeenCalledTimes(2);
      expect(execMock).toHaveBeenCalledWith(expect.stringContaining('echo'));
      expect(execMock).toHaveBeenCalledWith('systemctl restart tor');
    });
    
    it('should not initialize twice if already initialized', async () => {
      await torService.initialize();
      await torService.initialize(); // Call twice
      
      // Should only have made the exec calls once
      expect(execMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('createCircuit', () => {
    it('should create a circuit with the specified parameters', async () => {
      const relays = ['relay1', 'relay2', 'relay3'];
      const useBridge = true;
      
      const circuit = await torService.createCircuit(relays, useBridge);
      
      expect(circuit).toHaveProperty('id');
      expect(circuit.status).toBe('connected');
      expect(circuit.usingBridge).toBe(true);
      expect(circuit.stealthMode).toBe(true);
    });
    
    it('should initialize if not already initialized', async () => {
      const relays = ['relay1', 'relay2', 'relay3'];
      
      await torService.createCircuit(relays);
      
      expect(execMock).toHaveBeenCalled();
    });
    
    it('should add the circuit to activeCircuits', async () => {
      const relays = ['relay1', 'relay2', 'relay3'];
      const circuit = await torService.createCircuit(relays);
      
      // Use a private accessor for testing
      // @ts-ignore - Accessing private property for testing
      const activeCircuits = torService.activeCircuits;
      expect(activeCircuits.get(circuit.id)).toBe(circuit);
    });
  });

  describe('sendData', () => {
    it('should return traffic data when sending data through a valid circuit', async () => {
      // Create a circuit first
      const circuit = await torService.createCircuit(['relay1', 'relay2']);
      
      const data = 'Test data to send through Tor';
      const trafficData = await torService.sendData(circuit.id, data);
      
      expect(trafficData).toHaveProperty('pattern');
      expect(trafficData).toHaveProperty('bytesSent');
      expect(trafficData).toHaveProperty('bytesReceived');
      expect(trafficData.bytesSent).toBe(Buffer.from(data).length);
    });
    
    it('should throw an error when sending data through an invalid circuit', async () => {
      await expect(torService.sendData('invalid-circuit-id', 'test data'))
        .rejects.toThrow('Invalid or disconnected circuit');
    });
    
    it('should update traffic counter when sending data', async () => {
      const circuit = await torService.createCircuit(['relay1', 'relay2']);
      
      await torService.sendData(circuit.id, 'test data');
      
      // @ts-ignore - Accessing private property for testing
      const trafficCount = torService.trafficCounters.get(circuit.id);
      expect(trafficCount).toBe(1);
    });
    
    it('should rotate circuit when traffic threshold is reached', async () => {
      // Create a service with low rotation threshold
      const lowThresholdService = new TorService({
        transport: 'meek',
        useBridges: true,
        circuitRotationThreshold: 2, // Low threshold for testing
        stealthMode: true
      });
      
      // Spy on the rotateCircuit method
      const rotateSpy = vi.spyOn(lowThresholdService as any, 'rotateCircuit');
      
      // Create a circuit
      const circuit = await lowThresholdService.initialize()
        .then(() => lowThresholdService.createCircuit(['relay1', 'relay2']));
      
      // Send data twice to reach the threshold
      await lowThresholdService.sendData(circuit.id, 'first message');
      await lowThresholdService.sendData(circuit.id, 'second message');
      
      expect(rotateSpy).toHaveBeenCalledWith(circuit.id);
    });
  });

  describe('measureLatency', () => {
    it('should return a latency measurement for a valid circuit', async () => {
      const circuit = await torService.createCircuit(['relay1', 'relay2']);
      
      const latency = await torService.measureLatency(circuit.id);
      
      expect(typeof latency).toBe('number');
      expect(latency).toBeGreaterThan(0);
    });
    
    it('should throw an error for an invalid circuit', async () => {
      await expect(torService.measureLatency('invalid-circuit-id'))
        .rejects.toThrow('Invalid or disconnected circuit');
    });
  });

  describe('cleanup', () => {
    it('should close all active circuits', async () => {
      // Create multiple circuits
      const circuit1 = await torService.createCircuit(['relay1', 'relay2']);
      const circuit2 = await torService.createCircuit(['relay3', 'relay4']);
      
      // Spy on the closeCircuit method
      const closeSpy = vi.spyOn(torService as any, 'closeCircuit');
      
      await torService.cleanup();
      
      expect(closeSpy).toHaveBeenCalledTimes(2);
      expect(closeSpy).toHaveBeenCalledWith(circuit1.id);
      expect(closeSpy).toHaveBeenCalledWith(circuit2.id);
      
      // @ts-ignore - Accessing private property for testing
      expect(torService.activeCircuits.size).toBe(0);
      // @ts-ignore - Accessing private property for testing
      expect(torService.trafficCounters.size).toBe(0);
      // @ts-ignore - Accessing private property for testing
      expect(torService.initialized).toBe(false);
    });
  });
}); 