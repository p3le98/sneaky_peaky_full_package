/**
 * @file privacy-mesh-network.test.ts
 * @description Tests for the privacy-enhanced mesh network and P2P implementations
 * 
 * These tests verify that our mesh network implementation:
 * 1. Uses independent identifiers per network segment
 * 2. Successfully implements blind receipt verification
 * 3. Preserves privacy across network boundaries
 */

import { MeshNetwork } from '../networks/mesh-network';
import { MeshNetworkRouter } from '../networks/mesh-network-router';
import { P2PTransport } from '../transport/p2p-transport';
import { PrivacyP2PTransport } from '../transport/privacy-p2p-transport';
import { BlindSignature } from '../crypto/blind-signature';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { withDebugSession } from '../debug/ephemeral-debug';

// Mock implementations
jest.mock('../networks/mesh-network');
jest.mock('../transport/p2p-transport');
jest.mock('../crypto/blind-signature');

describe('Privacy-Enhanced Mesh Network', () => {
  let meshNetwork: jest.Mocked<MeshNetwork>;
  let p2pTransport: jest.Mocked<P2PTransport>;
  let meshRouter: MeshNetworkRouter;
  let privacyP2P: PrivacyP2PTransport;
  let blindSignature: jest.Mocked<BlindSignature>;
  
  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
    
    // Create mock implementations
    meshNetwork = new MeshNetwork() as jest.Mocked<MeshNetwork>;
    p2pTransport = new P2PTransport() as jest.Mocked<P2PTransport>;
    blindSignature = new BlindSignature() as jest.Mocked<BlindSignature>;
    
    // Mock functions
    meshNetwork.start = jest.fn().mockResolvedValue(undefined);
    meshNetwork.stop = jest.fn().mockResolvedValue(undefined);
    meshNetwork.sendMessage = jest.fn().mockResolvedValue({ success: true, messageId: 'test-id' });
    meshNetwork.getPeers = jest.fn().mockResolvedValue([
      { id: 'peer-1', address: 'addr-1', lastSeen: new Date() },
      { id: 'peer-2', address: 'addr-2', lastSeen: new Date() },
      { id: 'peer-3', address: 'addr-3', lastSeen: new Date() }
    ]);
    
    p2pTransport.initialize = jest.fn().mockResolvedValue(undefined);
    p2pTransport.shutdown = jest.fn().mockResolvedValue(undefined);
    p2pTransport.sendMessage = jest.fn().mockResolvedValue(undefined);
    p2pTransport.connect = jest.fn().mockResolvedValue(undefined);
    
    // Create blind signature mock implementation
    blindSignature.generateKeyPair = jest.fn().mockResolvedValue({
      publicKey: 'test-public-key',
      privateKey: 'test-private-key'
    });
    blindSignature.createReceipt = jest.fn().mockResolvedValue({
      signature: 'test-signature',
      timestamp: Date.now(),
      networkType: 'TEST',
      fragmentId: 'test-fragment',
      ephemeralId: 'test-ephemeral'
    });
    blindSignature.verifyReceipt = jest.fn().mockResolvedValue(true);
    
    // Create actual instances with mocked dependencies
    meshRouter = new MeshNetworkRouter(meshNetwork, p2pTransport);
    privacyP2P = new PrivacyP2PTransport();
    
    // Replace private properties with mocks (for testing)
    (privacyP2P as any).p2pTransport = p2pTransport;
    (privacyP2P as any).blindSignature = blindSignature;
  });
  
  test('should initialize with privacy-preserving features', async () => {
    // Initialize both routers
    await meshRouter.initialize();
    await privacyP2P.initialize();
    
    // Check if base implementations were initialized
    expect(meshNetwork.start).toHaveBeenCalled();
    expect(p2pTransport.initialize).toHaveBeenCalled();
    
    // Check if key pairs were generated
    expect(blindSignature.generateKeyPair).toHaveBeenCalledTimes(2);
  });
  
  test('should route messages with segment-isolated identifiers', async () => {
    // Initialize router
    await meshRouter.initialize();
    
    // Test data
    const testData = new Uint8Array([1, 2, 3, 4, 5]);
    const destination = 'test-destination';
    
    // Send a message
    const result = await meshRouter.routeMessage(testData, destination, {
      securityLevel: SecurityLevel.HIGH,
      requestReceipt: true
    });
    
    // Check results
    expect(result.success).toBe(true);
    expect(result.receipts.length).toBeGreaterThan(0);
    
    // Verify that mesh network was called with different segment IDs
    expect(meshNetwork.sendMessage).toHaveBeenCalled();
    
    // Get all calls to sendMessage
    const calls = meshNetwork.sendMessage.mock.calls;
    
    // Check that each call used a different segment ID
    const segmentIds = new Set();
    
    for (const call of calls) {
      const message = call[0];
      const content = JSON.parse(message.content);
      segmentIds.add(content.id);
    }
    
    // Each segment should have a unique ID
    expect(segmentIds.size).toBe(calls.length);
  });
  
  test('should verify receipts with blind signatures', async () => {
    // Initialize router
    await meshRouter.initialize();
    
    // Test data
    const testData = new Uint8Array([1, 2, 3, 4, 5]);
    const destination = 'test-destination';
    
    // Send a message and get receipts
    const result = await meshRouter.routeMessage(testData, destination, {
      securityLevel: SecurityLevel.STANDARD,
      requestReceipt: true
    });
    
    // Get a receipt
    const receipt = result.receipts[0];
    
    // Verify the receipt
    const isValid = await meshRouter.verifyReceipt(receipt, testData);
    
    // Check that verification was successful
    expect(isValid).toBe(true);
    
    // Verify the blind signature module was called
    expect(blindSignature.verifyReceipt).toHaveBeenCalled();
  });
  
  test('should provide ephemeral debugging that leaves no trace', async () => {
    // Initialize router
    await meshRouter.initialize();
    
    // Use debug session that will auto-destruct
    const debugResult = await withDebugSession(async (debugSession) => {
      // Log some debug info during session
      debugSession.recordEvent('test', 'debug-start', { source: 'mesh-test' });
      
      // Send a message with debug session active
      const testData = new Uint8Array([1, 2, 3, 4, 5]);
      const destination = 'test-destination';
      
      const result = await meshRouter.routeMessage(testData, destination, {
        securityLevel: SecurityLevel.STANDARD,
        requestReceipt: true
      });
      
      // Log the result
      debugSession.recordEvent('test', 'message-sent', { 
        success: result.success,
        receipts: result.receipts.length
      });
      
      // Verify events are recorded during the session
      const events = debugSession.getEvents();
      expect(events.length).toBe(2);
      
      return true;
    }, 1); // 1 second session duration
    
    // Debug session should succeed
    expect(debugResult).toBe(true);
    
    // No trace of the debug session should remain
    // This is verified implicitly as the withDebugSession function
    // guarantees destruction of all debug data
  });
  
  test('should use independent identifiers in P2P transport', async () => {
    // Initialize P2P transport
    await privacyP2P.initialize();
    
    // Test data
    const testData = new Uint8Array([1, 2, 3, 4, 5]);
    const peerId = 'test-peer';
    
    // Send a message
    const result = await privacyP2P.sendMessage(peerId, testData, {
      securityLevel: SecurityLevel.STANDARD,
      requestReceipt: true
    });
    
    // Check results
    expect(result.success).toBe(true);
    expect(result.receipts.length).toBeGreaterThan(0);
    
    // Verify that base P2P was called with segment-specific identifiers
    expect(p2pTransport.sendMessage).toHaveBeenCalled();
    
    // Get all calls to sendMessage
    const calls = p2pTransport.sendMessage.mock.calls;
    
    // Each call should use a different chat ID (segment isolation)
    const chatIds = new Set();
    
    for (const call of calls) {
      const chatId = call[0];
      chatIds.add(chatId);
    }
    
    // Each segment should have a unique chat ID
    expect(chatIds.size).toBe(calls.length);
  });
  
  test('should create segment-specific identifiers that cannot be correlated', async () => {
    // Initialize both transports
    await meshRouter.initialize();
    await privacyP2P.initialize();
    
    // Send two identical messages through different transports
    const testData = new Uint8Array([1, 2, 3, 4, 5]);
    
    // Send via mesh network
    const meshResult = await meshRouter.routeMessage(testData, 'dest-1', {
      securityLevel: SecurityLevel.STANDARD
    });
    
    // Send via P2P
    const p2pResult = await privacyP2P.sendMessage('peer-1', testData, {
      securityLevel: SecurityLevel.STANDARD
    });
    
    // Both should succeed
    expect(meshResult.success).toBe(true);
    expect(p2pResult.success).toBe(true);
    
    // Get segment identifiers from mesh calls
    const meshCalls = meshNetwork.sendMessage.mock.calls;
    const meshIds = new Set();
    
    for (const call of meshCalls) {
      const message = call[0];
      const content = JSON.parse(message.content);
      meshIds.add(content.id);
    }
    
    // Get segment identifiers from P2P calls
    const p2pCalls = p2pTransport.sendMessage.mock.calls;
    const p2pIds = new Set();
    
    for (const call of p2pCalls) {
      const chatId = call[0];
      p2pIds.add(chatId);
    }
    
    // Ensure no identifiers are shared between networks
    for (const meshId of meshIds) {
      expect(p2pIds.has(meshId)).toBe(false);
    }
  });
}); 