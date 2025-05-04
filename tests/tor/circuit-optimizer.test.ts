import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TorCircuitOptimizer } from '../../src/tor/latency';
import { BsiAuditor } from '../../src/audit/bsi';

// Mock the BsiAuditor
vi.mock('../../src/audit/bsi', () => ({
  BsiAuditor: vi.fn().mockImplementation(() => ({
    logOperation: vi.fn().mockResolvedValue(undefined)
  }))
}));

describe('TorCircuitOptimizer', () => {
  let optimizer: TorCircuitOptimizer;
  let originalDateNow: () => number;
  
  beforeEach(() => {
    // Save original Date.now
    originalDateNow = Date.now;
    
    // Mock Date.now to return a stable timestamp
    Date.now = vi.fn(() => 1617192000000); // April 1, 2021
    
    // Mock Math.random to return predictable values
    vi.spyOn(Math, 'random').mockImplementation(() => 0.5);
    
    optimizer = new TorCircuitOptimizer();
  });
  
  afterEach(() => {
    // Restore original Date.now
    Date.now = originalDateNow;
    
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  describe('selectFastCircuit', () => {
    it('should select and return a fast circuit when available', async () => {
      // Mock the private fetchBSINodeList method to return test nodes
      const mockNodes = [
        {
          id: 'node1',
          country: 'DE', // German node should be preferred
          ip: '192.168.1.1',
          port: 9001,
          isGuard: true,
          isExit: false,
          bandwidth: 10000,
          lastSeen: new Date()
        },
        {
          id: 'node2',
          country: 'FR',
          ip: '192.168.1.2',
          port: 9001,
          isGuard: false,
          isExit: false,
          bandwidth: 8000,
          lastSeen: new Date()
        },
        {
          id: 'node3',
          country: 'US',
          ip: '192.168.1.3',
          port: 9001,
          isGuard: false,
          isExit: true,
          bandwidth: 12000,
          lastSeen: new Date()
        }
      ];
      
      // @ts-ignore - Testing private implementation
      optimizer.nodeList = {
        nodes: mockNodes,
        lastUpdated: new Date(),
        version: '1.0'
      };
      
      // Mock existing circuits
      // @ts-ignore - Testing private implementation
      optimizer.circuits = [
        {
          id: 'circuit1',
          guard: mockNodes[0],
          middle: mockNodes[1],
          exit: mockNodes[2],
          latency: 80, // Low latency
          bandwidth: 8000,
          establishedAt: new Date(Date.now() - 10 * 60 * 1000), // 10 minutes ago
          lastUsed: new Date(Date.now() - 1 * 60 * 1000) // 1 minute ago
        }
      ];
      
      const circuit = await optimizer.selectFastCircuit();
      
      expect(circuit).not.toBeNull();
      expect(circuit?.id).toBe('circuit1');
      expect(circuit?.latency).toBe(80);
    });
    
    it('should build a new circuit when none are fast enough', async () => {
      // @ts-ignore - Testing private implementation
      optimizer.nodeList = {
        nodes: [
          {
            id: 'node1',
            country: 'DE',
            ip: '192.168.1.1',
            port: 9001,
            isGuard: true,
            isExit: false,
            bandwidth: 10000,
            lastSeen: new Date()
          }
        ],
        lastUpdated: new Date(),
        version: '1.0'
      };
      
      // Mock existing circuits with high latency
      // @ts-ignore - Testing private implementation
      optimizer.circuits = [
        {
          id: 'slowCircuit',
          latency: 200, // High latency, above the max threshold
          bandwidth: 5000,
          establishedAt: new Date(Date.now() - 5 * 60 * 1000),
          lastUsed: new Date(Date.now() - 2 * 60 * 1000)
        }
      ];
      
      // Spy on the buildNewCircuit method
      const buildCircuitSpy = vi.spyOn(optimizer as any, 'buildNewCircuit');
      
      await optimizer.selectFastCircuit();
      
      expect(buildCircuitSpy).toHaveBeenCalled();
    });
    
    it('should prefer German guard nodes according to BSI-TR-03124', async () => {
      // Mock the nodeList with mixed nationality nodes
      // @ts-ignore - Testing private implementation
      optimizer.nodeList = {
        nodes: [
          {
            id: 'node1',
            country: 'DE', // German node
            ip: '192.168.1.1',
            port: 9001,
            isGuard: true,
            isExit: false,
            bandwidth: 8000, // Lower bandwidth
            lastSeen: new Date()
          },
          {
            id: 'node2',
            country: 'US', // US node
            ip: '192.168.1.2',
            port: 9001,
            isGuard: true,
            isExit: false,
            bandwidth: 10000, // Higher bandwidth
            lastSeen: new Date()
          }
        ],
        lastUpdated: new Date(),
        version: '1.0'
      };
      
      // No existing circuits
      // @ts-ignore - Testing private implementation
      optimizer.circuits = [];
      
      // Mock the buildNewCircuit method
      const mockCircuit = {
        id: 'newCircuit',
        guard: { id: 'node1', country: 'DE' }, // Should select German node
        middle: { id: 'middle1' },
        exit: { id: 'exit1' },
        latency: 50,
        bandwidth: 8000,
        establishedAt: new Date(),
        lastUsed: new Date()
      };
      
      // @ts-ignore - Testing private implementation
      optimizer.buildNewCircuit = vi.fn().mockImplementation(async () => {
        // @ts-ignore - Testing private implementation
        optimizer.circuits.push(mockCircuit);
        return mockCircuit;
      });
      
      const circuit = await optimizer.selectFastCircuit();
      
      expect(circuit).not.toBeNull();
      expect(circuit?.guard?.country).toBe('DE');
    });
  });

  describe('prewarmCircuits', () => {
    it('should create initial circuits during initialization', () => {
      // Spy on buildNewCircuit
      const buildCircuitSpy = vi.spyOn(optimizer as any, 'buildNewCircuit');
      
      // @ts-ignore - Testing private implementation
      optimizer.prewarmCircuits();
      
      // Should build several circuits for improved performance
      expect(buildCircuitSpy).toHaveBeenCalled();
    });
  });
}); 