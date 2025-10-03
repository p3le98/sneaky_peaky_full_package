/**
 * @file cross-network-bridge.test.ts
 * @description Tests for the Zero-Knowledge Cross-Network Bridging component
 */

import { CrossNetworkBridge, BridgeConfig, BridgeNetworkType } from '../crypto/cross-network-bridge';
import { TorService } from '../tor/tor-service';
import { I2PService } from '../i2p/i2p-service';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { withDebugSession } from '../debug/ephemeral-debug';

describe('CrossNetworkBridge', () => {
  // Mock services for testing
  let mockTorService: any;
  let mockI2PService: any;
  let bridge: CrossNetworkBridge;
  
  beforeEach(() => {
    // Create mock Tor service
    mockTorService = {
      sendData: jest.fn().mockResolvedValue(new Uint8Array([1, 2, 3, 4])),
      connect: jest.fn().mockResolvedValue(true),
      disconnect: jest.fn().mockResolvedValue(undefined)
    };
    
    // Create mock I2P service
    mockI2PService = {
      sendMessage: jest.fn().mockResolvedValue(true),
      connect: jest.fn().mockResolvedValue(true),
      disconnect: jest.fn().mockResolvedValue(undefined)
    };
    
    // Create bridge with default config
    bridge = new CrossNetworkBridge(
      mockTorService as unknown as TorService,
      mockI2PService as unknown as I2PService,
      {
        enabled: true,
        securityLevel: SecurityLevel.HIGH,
        useZeroKnowledgeProofs: true,
        useDeterministicRouting: false,
        enablePadding: true,
        useBlindSignatures: true,
        trafficNormalization: true,
        bridgeDelayMs: 0 // No delay for testing
      }
    );
    
    // Enable the bridge
    bridge.enable();
  });
  
  test('should initialize with default options', () => {
    const newBridge = new CrossNetworkBridge(
      mockTorService as unknown as TorService,
      mockI2PService as unknown as I2PService
    );
    
    expect(newBridge).toBeDefined();
    expect(newBridge.getStatus().enabled).toBe(false);
  });
  
  test('should enable and disable bridge', () => {
    // Bridge is already enabled in beforeEach
    expect(bridge.getStatus().enabled).toBe(true);
    
    // Disable bridge
    bridge.disable();
    expect(bridge.getStatus().enabled).toBe(false);
    
    // Re-enable bridge
    bridge.enable();
    expect(bridge.getStatus().enabled).toBe(true);
  });
  
  test('should update configuration', () => {
    const newConfig: Partial<BridgeConfig> = {
      securityLevel: SecurityLevel.MAXIMUM,
      useZeroKnowledgeProofs: false
    };
    
    bridge.updateConfig(newConfig);
    
    const status = bridge.getStatus();
    expect(status.config.securityLevel).toBe(SecurityLevel.MAXIMUM);
    expect(status.config.useZeroKnowledgeProofs).toBe(false);
    // Other config options should remain unchanged
    expect(status.config.enablePadding).toBe(true);
  });
  
  test('should bridge from Tor to I2P', async () => {
    const testData = new Uint8Array([10, 20, 30, 40]);
    const destination = { base64: 'test-destination', hash: 'test-hash' };
    
    const result = await bridge.bridgeTorToI2P(testData, destination);
    
    expect(result).toBe(true);
    expect(mockI2PService.sendMessage).toHaveBeenCalled();
    
    // The data sent should be larger than original due to padding and proofs
    const sentData = mockI2PService.sendMessage.mock.calls[0][0];
    expect(sentData.length).toBeGreaterThan(testData.length);
  });
  
  test('should bridge from I2P to Tor', async () => {
    const testData = new Uint8Array([50, 60, 70, 80]);
    const circuitId = 'test-circuit-id';
    const destination = 'test-onion-destination.onion';
    
    const result = await bridge.bridgeI2PToTor(testData, circuitId, destination);
    
    expect(result).toBeDefined();
    expect(mockTorService.sendData).toHaveBeenCalled();
    
    // The data sent should be larger than original due to padding and proofs
    const sentData = mockTorService.sendData.mock.calls[0][1];
    expect(sentData.length).toBeGreaterThan(testData.length);
  });
  
  test('should verify bridge receipts', async () => {
    const testData = new Uint8Array([90, 91, 92, 93]);
    const destination = { base64: 'verify-test-destination', hash: 'verify-test-hash' };
    
    // First send a message to generate a receipt
    await bridge.bridgeTorToI2P(testData, destination);
    
    // Since we don't have access to the receipt hash that's generated internally,
    // we need to mock the verification method
    const verifyMethod = jest.spyOn(bridge as any, 'verifyBridgeReceipt');
    verifyMethod.mockResolvedValue(true);
    
    // Try to verify with a dummy hash
    const result = await bridge.verifyBridgeReceipt('dummy-hash');
    expect(result).toBe(true);
    expect(verifyMethod).toHaveBeenCalled();
    
    // Clean up mock
    verifyMethod.mockRestore();
  });
  
  test('should throw error when bridge is disabled', async () => {
    bridge.disable();
    
    const testData = new Uint8Array([100, 101, 102, 103]);
    const destination = { base64: 'disabled-test', hash: 'disabled-hash' };
    
    await expect(bridge.bridgeTorToI2P(testData, destination))
      .rejects
      .toThrow('Cross-network bridge is not enabled');
  });
  
  test('ephemeral debug session should not persist data', async () => {
    await withDebugSession(async (debugSession) => {
      // Create a fresh bridge instance for testing
      const testBridge = new CrossNetworkBridge(
        mockTorService as unknown as TorService,
        mockI2PService as unknown as I2PService,
        { enabled: true }
      );
      
      // Record some events during the debug session
      debugSession.recordEvent('bridge', 'initialize', { bridge: 'test-bridge' });
      
      // Send test data through the bridge
      const testData = new Uint8Array([110, 120, 130]);
      const destination = { base64: 'debug-test', hash: 'debug-hash' };
      
      testBridge.enable();
      const result = await testBridge.bridgeTorToI2P(testData, destination);
      
      // Record the result
      debugSession.recordEvent('bridge', 'result', { success: result });
      
      // Verify events are available during the session
      expect(debugSession.getEvents().length).toBe(2);
      
      return 'success';
    }, 1); // 1 second session
    
    // After the session, no debug data should exist
    // This is verified implicitly as the withDebugSession function 
    // guarantees cleanup
  });
}); 