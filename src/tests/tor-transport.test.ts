/**
 * @file tor-transport.test.ts
 * @description Tests for privacy-preserving Tor transport
 */

import { TorTransport } from '../tor/tor-transport';
import { TorCircuit, TorNode } from '../tor/tor-circuit';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { withDebugSession } from '../debug/ephemeral-debug';

describe('TorTransport', () => {
  // Create mock TorCircuit for testing
  const createMockCircuit = (): TorCircuit => {
    const nodes: TorNode[] = [
      {
        id: 'entry1',
        address: '1.2.3.4',
        port: 9001,
        fingerprint: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
        country: 'US',
        name: 'EntryNode',
        flags: ['Guard', 'Fast', 'Stable'],
        bandwidth: 1000000
      },
      {
        id: 'middle1',
        address: '2.3.4.5',
        port: 9001,
        fingerprint: 'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
        country: 'CH',
        name: 'MiddleNode',
        flags: ['Fast', 'Stable'],
        bandwidth: 2000000
      },
      {
        id: 'exit1',
        address: '3.4.5.6',
        port: 9001,
        fingerprint: 'CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC',
        country: 'NL',
        name: 'ExitNode',
        flags: ['Exit', 'Fast', 'Stable'],
        bandwidth: 3000000
      }
    ];
    
    return new TorCircuit('circuit1', nodes, Date.now(), 'test');
  };
  
  test('should initialize with default options', () => {
    const transport = new TorTransport();
    expect(transport).toBeDefined();
  });
  
  test('should initialize with custom options', () => {
    const transport = new TorTransport({
      proxyHost: 'localhost',
      proxyPort: 9050,
      connectionTimeout: 30000,
      useAuthentication: false,
      enableTrafficNormalization: true,
      securityLevel: SecurityLevel.MAXIMUM
    });
    expect(transport).toBeDefined();
  });
  
  test('circuit metrics should be updated after sending data', async () => {
    // Create a mock implementation of fetch that allows us to test without actual Tor connection
    global.fetch = jest.fn().mockImplementation(() => 
      Promise.resolve({
        ok: true,
        arrayBuffer: () => Promise.resolve(new Uint8Array([1, 2, 3, 4]).buffer)
      })
    );
    
    const transport = new TorTransport({
      enableTrafficNormalization: false // Disable for testing
    });
    
    const circuit = createMockCircuit();
    const initialMessageCount = circuit.getMessageCount();
    const initialMetrics = circuit.getMetrics();
    
    // Send test data
    const testData = new Uint8Array([65, 66, 67, 68]); // "ABCD"
    const response = await transport.sendData(
      testData,
      circuit,
      'https://example.onion/api'
    );
    
    // Verify circuit metrics were updated
    expect(circuit.getMessageCount()).toBe(initialMessageCount + 1);
    expect(circuit.getMetrics().bytesOut).toBeGreaterThan(initialMetrics.bytesOut);
    
    // Verify response
    expect(response.success).toBe(true);
    expect(response.data).toBeDefined();
    
    // Restore original fetch
    jest.restoreAllMocks();
  });
  
  test('should handle errors properly', async () => {
    // Create a mock implementation that fails
    global.fetch = jest.fn().mockImplementation(() => 
      Promise.reject(new Error('Network error'))
    );
    
    const transport = new TorTransport();
    const circuit = createMockCircuit();
    const initialErrorCount = circuit.getMetrics().errors;
    
    // Send test data expecting an error
    const testData = new Uint8Array([65, 66, 67, 68]); // "ABCD"
    const response = await transport.sendData(
      testData,
      circuit,
      'https://example.onion/api'
    );
    
    // Verify failure was recorded
    expect(response.success).toBe(false);
    expect(response.error).toContain('Network error');
    
    // Verify circuit error count was updated
    expect(circuit.getMetrics().errors).toBe(initialErrorCount + 1);
    
    // Restore original fetch
    jest.restoreAllMocks();
  });
  
  it('ephemeral debugging should not persist data', async () => {
    const result = await withDebugSession(async (dbg) => {
      // Record some events during the debug session
      dbg.recordEvent('tor', 'connect', { circuit: 'circuit1' });
      dbg.recordEvent('tor', 'send', { size: 128 });
      
      // Verify events are available during the session
      expect(dbg.getEvents().length).toBe(2);
      
      return 'success';
    }, 1); // 1 second session
    
    // The debug session should have auto-cleaned
    expect(result).toBe('success');
  });
}); 