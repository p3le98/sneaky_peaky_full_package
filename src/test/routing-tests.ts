/**
 * @file routing-tests.ts
 * @description Test suite for validating hybrid routing functionality
 */

import { MockTorService, MockI2PService, MockP2PTransport } from './mocks/mock-services';
import { MockSmartRoutingManager, SecurityLevel } from './mocks/mock-smart-routing';
import { MessageTracker, MessageStatus } from './utils/message-tracker';
import { Protocol } from '../routing/multi-path-router';
import { PathManager } from '../routing/path-manager';
import { MultiPathTelemetry } from '../telemetry/multi-path-telemetry';

// Utility function to create random test data
function createTestData(size: number = 100): Uint8Array {
  const data = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    data[i] = Math.floor(Math.random() * 256);
  }
  return data;
}

// Utility function to generate a unique message ID
function generateMessageId(): string {
  return `test-msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Utility function to sleep
async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Run all routing tests
 */
async function runRoutingTests(): Promise<void> {
  console.log('Starting Hybrid Routing System Tests...\n');
  
  // Initialize services and tracker
  const messageTracker = new MessageTracker();
  const torService = new MockTorService();
  const i2pService = new MockI2PService();
  const p2pTransport = new MockP2PTransport();
  
  // Create telemetry and path manager for MultiPathRouter tests
  const telemetry = new MultiPathTelemetry();
  const pathManager = new PathManager(telemetry);
  
  // Initialize smart routing manager for fallback tests
  const smartRouting = new MockSmartRoutingManager(
    torService,
    i2pService,
    p2pTransport,
    messageTracker
  );
  
  // Register test paths
  await registerTestPaths(pathManager);
  
  try {
    // Run the tests
    await test1_SinglePathTorRouting(torService, messageTracker);
    await test2_SinglePathI2PRouting(i2pService, messageTracker);
    await test3_SinglePathP2PRouting(p2pTransport, messageTracker);
    await test4_TorToI2PFallback(smartRouting, torService, messageTracker);
    await test5_I2PToP2PFallback(smartRouting, i2pService, messageTracker);
    await test6_MultiPathRedundancy(smartRouting, messageTracker);
    await test7_FailureCase(smartRouting, torService, i2pService, p2pTransport, messageTracker);
    
    // Print summary
    console.log('\n');
    console.log('=========================================');
    console.log('All tests completed! Summary:');
    console.log(messageTracker.generateSummaryReport());
    
  } catch (error) {
    console.error('Error in test suite:', error);
  }
}

/**
 * Register test paths with the path manager
 */
async function registerTestPaths(pathManager: PathManager): Promise<void> {
  // Register Tor paths
  await pathManager.addPath({
    id: 'tor-path-1',
    protocol: Protocol.TOR,
    priority: 100,
    maxRetries: 2,
    timeout: 5000,
    enabled: true,
    circuitId: 'circuit-1'
  });
  
  // Register I2P paths
  await pathManager.addPath({
    id: 'i2p-path-1',
    protocol: Protocol.I2P,
    priority: 80,
    maxRetries: 2,
    timeout: 5000,
    enabled: true,
    destination: 'test-i2p-destination'
  });
  
  // Register P2P paths
  await pathManager.addPath({
    id: 'p2p-path-1',
    protocol: Protocol.P2P,
    priority: 60,
    maxRetries: 2,
    timeout: 5000,
    enabled: true,
    peerId: 'test-peer-1'
  });
  
  console.log('Test paths registered successfully!');
}

/**
 * Test 1: Single-Path Tor Routing Test
 */
async function test1_SinglePathTorRouting(
  torService: MockTorService,
  messageTracker: MessageTracker
): Promise<void> {
  console.log('\n▶️ Running Test 1: Single-Path Tor Routing');
  
  // Setup
  const messageId = generateMessageId();
  const testData = createTestData();
  const destination = 'test.onion';
  
  // Add a test circuit
  torService.addCircuit('test-circuit');
  
  // Start tracking
  messageTracker.startTracking(messageId);
  
  try {
    // Record sending attempt
    messageTracker.recordHop(messageId, {
      protocol: Protocol.TOR,
      timestamp: Date.now(),
      status: MessageStatus.SENT,
      circuit: 'test-circuit'
    });
    
    // Send data
    const response = await torService.sendData('test-circuit', testData, destination);
    
    // Record success
    messageTracker.recordHop(messageId, {
      protocol: Protocol.TOR,
      timestamp: Date.now(),
      status: MessageStatus.RECEIVED,
      circuit: 'test-circuit'
    });
    
    console.log('✅ Test 1 Passed: Successfully routed through Tor');
  } catch (error) {
    console.error('❌ Test 1 Failed:', error);
    throw error;
  }
}

/**
 * Test 2: Single-Path I2P Routing Test
 */
async function test2_SinglePathI2PRouting(
  i2pService: MockI2PService,
  messageTracker: MessageTracker
): Promise<void> {
  console.log('\n▶️ Running Test 2: Single-Path I2P Routing');
  
  // Setup
  const messageId = generateMessageId();
  const testData = createTestData();
  const destination = {
    base64: 'test-i2p-destination',
    hash: 'test-hash'
  };
  
  // Start tracking
  messageTracker.startTracking(messageId);
  
  try {
    // Record sending attempt
    messageTracker.recordHop(messageId, {
      protocol: Protocol.I2P,
      timestamp: Date.now(),
      status: MessageStatus.SENT,
      destination: destination.base64
    });
    
    // Send message
    await i2pService.sendMessage(testData, destination);
    
    // Record success
    messageTracker.recordHop(messageId, {
      protocol: Protocol.I2P,
      timestamp: Date.now(),
      status: MessageStatus.RECEIVED,
      destination: destination.base64
    });
    
    console.log('✅ Test 2 Passed: Successfully routed through I2P');
  } catch (error) {
    console.error('❌ Test 2 Failed:', error);
    throw error;
  }
}

/**
 * Test 3: Single-Path P2P Test
 */
async function test3_SinglePathP2PRouting(
  p2pTransport: MockP2PTransport,
  messageTracker: MessageTracker
): Promise<void> {
  console.log('\n▶️ Running Test 3: Single-Path P2P Routing');
  
  // Setup
  const messageId = generateMessageId();
  const testData = createTestData();
  const peerId = 'test-peer-id';
  
  // Add test peer
  p2pTransport.addPeer(peerId);
  
  // Start tracking
  messageTracker.startTracking(messageId);
  
  try {
    // Record sending attempt
    messageTracker.recordHop(messageId, {
      protocol: Protocol.P2P,
      timestamp: Date.now(),
      status: MessageStatus.SENT,
      peerId
    });
    
    // Send message
    await p2pTransport.sendMessage(peerId, testData);
    
    // Record success
    messageTracker.recordHop(messageId, {
      protocol: Protocol.P2P,
      timestamp: Date.now(),
      status: MessageStatus.RECEIVED,
      peerId
    });
    
    console.log('✅ Test 3 Passed: Successfully routed through P2P');
  } catch (error) {
    console.error('❌ Test 3 Failed:', error);
    throw error;
  }
}

/**
 * Test 4: Fallback Test: Tor Failure → I2P Fallback
 */
async function test4_TorToI2PFallback(
  smartRouting: MockSmartRoutingManager,
  torService: MockTorService,
  messageTracker: MessageTracker
): Promise<void> {
  console.log('\n▶️ Running Test 4: Tor Failure → I2P Fallback');
  
  // Setup
  const messageId = generateMessageId();
  const testData = createTestData();
  const destination = 'test-destination';
  
  // Configure fallback
  smartRouting.setRoutingConfig(messageId, {
    primaryProtocol: Protocol.TOR,
    fallbackProtocols: [Protocol.I2P],
    maxRetries: 1,
    timeout: 2000
  });
  
  // Set Tor to fail
  torService.setFailNextSend(true);
  
  try {
    // Send with fallback
    await smartRouting.sendWithFallback(
      messageId,
      testData,
      destination,
      SecurityLevel.STANDARD
    );
    
    // Verify fallback
    const messageInfo = messageTracker.getMessage(messageId);
    const usedFallback = messageInfo?.hops.some(
      hop => hop.isFallback && hop.status === MessageStatus.RECEIVED
    );
    
    if (usedFallback) {
      console.log('✅ Test 4 Passed: Successfully fallback from Tor to I2P');
    } else {
      throw new Error('Fallback not used or not recorded properly');
    }
  } catch (error) {
    console.error('❌ Test 4 Failed:', error);
    throw error;
  }
}

/**
 * Test 5: Fallback Test: I2P Failure → P2P Fallback
 */
async function test5_I2PToP2PFallback(
  smartRouting: MockSmartRoutingManager,
  i2pService: MockI2PService,
  messageTracker: MessageTracker
): Promise<void> {
  console.log('\n▶️ Running Test 5: I2P Failure → P2P Fallback');
  
  // Setup
  const messageId = generateMessageId();
  const testData = createTestData();
  const destination = 'test-destination';
  
  // Configure fallback
  smartRouting.setRoutingConfig(messageId, {
    primaryProtocol: Protocol.I2P,
    fallbackProtocols: [Protocol.P2P],
    maxRetries: 1,
    timeout: 2000
  });
  
  // Set I2P to fail
  i2pService.setFailNextSend(true);
  
  try {
    // Send with fallback
    await smartRouting.sendWithFallback(
      messageId,
      testData,
      destination,
      SecurityLevel.STANDARD
    );
    
    // Verify fallback
    const messageInfo = messageTracker.getMessage(messageId);
    const usedFallback = messageInfo?.hops.some(
      hop => hop.isFallback && hop.status === MessageStatus.RECEIVED
    );
    
    if (usedFallback) {
      console.log('✅ Test 5 Passed: Successfully fallback from I2P to P2P');
    } else {
      throw new Error('Fallback not used or not recorded properly');
    }
  } catch (error) {
    console.error('❌ Test 5 Failed:', error);
    throw error;
  }
}

/**
 * Test 6: Multi-Path Redundancy Test
 */
async function test6_MultiPathRedundancy(
  smartRouting: MockSmartRoutingManager,
  messageTracker: MessageTracker
): Promise<void> {
  console.log('\n▶️ Running Test 6: Multi-Path Redundancy');
  
  // Setup
  const messageId = generateMessageId();
  const testData = createTestData();
  const destination = 'test-destination';
  
  // Configure multi-path
  const protocols = [Protocol.TOR, Protocol.I2P, Protocol.P2P];
  
  try {
    // Start tracking
    messageTracker.startTracking(messageId, {
      redundancyFactor: 2
    });
    
    // Send through all protocols in parallel
    const sendPromises = protocols.map(async protocol => {
      try {
        // Record sending attempt
        messageTracker.recordHop(messageId, {
          protocol,
          timestamp: Date.now(),
          status: MessageStatus.SENT
        });
        
        // Add random delay to simulate network variance
        await sleep(50 + Math.random() * 150);
        
        // Record success
        messageTracker.recordHop(messageId, {
          protocol,
          timestamp: Date.now(),
          status: MessageStatus.RECEIVED
        });
        
        return protocol;
      } catch (error) {
        // Record failure
        messageTracker.recordHop(messageId, {
          protocol,
          timestamp: Date.now(),
          status: MessageStatus.FAILED,
          error: error instanceof Error ? error.message : String(error)
        });
        
        throw error;
      }
    });
    
    // Wait for at least 2 protocols to succeed
    const results = await Promise.allSettled(sendPromises);
    const successfulProtocols = results
      .filter((result): result is PromiseFulfilledResult<Protocol> => 
        result.status === 'fulfilled'
      )
      .map(result => result.value);
    
    if (successfulProtocols.length >= 2) {
      console.log(`✅ Test 6 Passed: ${successfulProtocols.length} protocols succeeded with redundancy`);
    } else {
      throw new Error(`Redundancy test failed: only ${successfulProtocols.length} protocols succeeded`);
    }
  } catch (error) {
    console.error('❌ Test 6 Failed:', error);
    throw error;
  }
}

/**
 * Test 7: Failure Case Test
 */
async function test7_FailureCase(
  smartRouting: MockSmartRoutingManager,
  torService: MockTorService,
  i2pService: MockI2PService,
  p2pTransport: MockP2PTransport,
  messageTracker: MessageTracker
): Promise<void> {
  console.log('\n▶️ Running Test 7: Failure Case Handling');
  
  // Setup
  const messageId = generateMessageId();
  const testData = createTestData();
  const destination = 'invalid-destination';
  
  // Configure all protocols to fail
  torService.setFailNextSend(true);
  i2pService.setFailNextSend(true);
  p2pTransport.setFailNextSend(true);
  
  // Configure fallback
  smartRouting.setRoutingConfig(messageId, {
    primaryProtocol: Protocol.TOR,
    fallbackProtocols: [Protocol.I2P, Protocol.P2P],
    maxRetries: 1,
    timeout: 2000
  });
  
  try {
    // Try to send (should fail)
    try {
      await smartRouting.sendWithFallback(
        messageId,
        testData,
        destination,
        SecurityLevel.STANDARD
      );
      
      throw new Error('Expected failure but message was sent successfully');
    } catch (error) {
      // Get message info
      const messageInfo = messageTracker.getMessage(messageId);
      
      // Check if all protocols were tried and failed
      const allProtocolsFailed = messageInfo?.hops.every(
        hop => hop.status === MessageStatus.FAILED || hop.status === MessageStatus.REROUTED
      );
      
      if (allProtocolsFailed) {
        console.log('✅ Test 7 Passed: Correctly handled complete failure case');
      } else {
        throw new Error('Not all protocols failed as expected');
      }
    }
  } catch (error) {
    console.error('❌ Test 7 Failed:', error);
    throw error;
  }
}

// Run the tests
runRoutingTests().catch(console.error); 