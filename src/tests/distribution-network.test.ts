import {
  generateCanaryMessage,
  sendCanaryMessage,
  destroyTestEnvironment,
  messageTracker, // Import messageTracker
  mockTorService, // Import mockTorService for failure testing
  mockI2PService, // Import mockI2PService
  mockP2PTransport, // Import mockP2PTransport
  // Other potential imports if needed, e.g., specific mock instances for direct manipulation
} from '../test/utils/canary-test-helpers';
import { Protocol } from '../types/messaging'; // Path to Protocol enum
import { MessageStatus } from '../test/utils/message-tracker'; // Import MessageStatus

describe('Multi-Layered Distribution Network - Canary Tests', () => {
  afterEach(() => {
    // Destroy all test data and reset environment state
    destroyTestEnvironment();
  });

  test('Canary message delivery through Tor', async () => {
    console.log('Starting Tor canary test...');
    const { id: messageId, payload: canaryMessage } = generateCanaryMessage();
    
    const result = await sendCanaryMessage(messageId, canaryMessage, Protocol.TOR);
    
    console.log('Tor canary test result:', result);
    expect(result.success).toBe(true);

    const messageInfo = messageTracker.getMessage(messageId);
    expect(messageInfo).toBeDefined();
    if (!messageInfo) return; // Type guard

    expect(messageInfo.finalStatus).toBe(MessageStatus.RECEIVED);
    expect(messageInfo.hops.length).toBe(2);
    expect(messageInfo.hops[0].protocol).toBe(Protocol.TOR.toString());
    expect(messageInfo.hops[0].status).toBe(MessageStatus.SENT);
    expect(messageInfo.hops[0].circuit).toBe('default'); // As set in sendCanaryMessage
    expect(messageInfo.hops[1].protocol).toBe(Protocol.TOR.toString());
    expect(messageInfo.hops[1].status).toBe(MessageStatus.RECEIVED);
  });

  test('Canary message delivery through I2P', async () => {
    console.log('Starting I2P canary test...');
    const { id: messageId, payload: canaryMessage } = generateCanaryMessage();

    const result = await sendCanaryMessage(messageId, canaryMessage, Protocol.I2P);

    console.log('I2P canary test result:', result);
    expect(result.success).toBe(true);

    const messageInfo = messageTracker.getMessage(messageId);
    expect(messageInfo).toBeDefined();
    if (!messageInfo) return; // Type guard

    expect(messageInfo.finalStatus).toBe(MessageStatus.RECEIVED);
    expect(messageInfo.hops.length).toBe(2);
    expect(messageInfo.hops[0].protocol).toBe(Protocol.I2P.toString());
    expect(messageInfo.hops[0].status).toBe(MessageStatus.SENT);
    expect(messageInfo.hops[1].protocol).toBe(Protocol.I2P.toString());
    expect(messageInfo.hops[1].status).toBe(MessageStatus.RECEIVED);
  });

  test('Canary message delivery through MESH (P2P)', async () => {
    console.log('Starting MESH (P2P) canary test...');
    const { id: messageId, payload: canaryMessage } = generateCanaryMessage();

    const result = await sendCanaryMessage(messageId, canaryMessage, Protocol.MESH);

    console.log('MESH (P2P) canary test result:', result);
    expect(result.success).toBe(true);

    const messageInfo = messageTracker.getMessage(messageId);
    expect(messageInfo).toBeDefined();
    if (!messageInfo) return; // Type guard

    expect(messageInfo.finalStatus).toBe(MessageStatus.RECEIVED);
    expect(messageInfo.hops.length).toBe(2);
    expect(messageInfo.hops[0].protocol).toBe(Protocol.MESH.toString());
    expect(messageInfo.hops[0].status).toBe(MessageStatus.SENT);
    expect(messageInfo.hops[0].peerId).toBe('mockP2PPeer'); // As set in sendCanaryMessage
    expect(messageInfo.hops[1].protocol).toBe(Protocol.MESH.toString());
    expect(messageInfo.hops[1].status).toBe(MessageStatus.RECEIVED);
  });

  test('Canary message failure simulation for Tor', async () => {
    console.log('Starting Tor failure canary test...');
    const { id: messageId, payload: canaryMessage } = generateCanaryMessage();
    
    // Configure mockTorService to fail the next send
    mockTorService.setFailNextSend(true); 

    const result = await sendCanaryMessage(messageId, canaryMessage, Protocol.TOR);
    
    console.log('Tor failure canary test result:', result);
    expect(result.success).toBe(false);
    expect(result.details).toBe('Mock Tor send failure'); // Check specific error from mock

    const messageInfo = messageTracker.getMessage(messageId);
    expect(messageInfo).toBeDefined();
    if (!messageInfo) return; // Type guard

    expect(messageInfo.finalStatus).toBe(MessageStatus.FAILED);
    expect(messageInfo.hops.length).toBe(1); // Only one hop attempt which failed
    expect(messageInfo.hops[0].protocol).toBe(Protocol.TOR.toString());
    expect(messageInfo.hops[0].status).toBe(MessageStatus.FAILED);
    expect(messageInfo.hops[0].circuit).toBe('default'); // Circuit was attempted
    expect(messageInfo.hops[0].error).toBe('Mock Tor send failure');
  });

  test('Canary message failure simulation for I2P', async () => {
    console.log('Starting I2P failure canary test...');
    const { id: messageId, payload: canaryMessage } = generateCanaryMessage();
    
    mockI2PService.setFailNextSend(true);

    const result = await sendCanaryMessage(messageId, canaryMessage, Protocol.I2P);
    
    console.log('I2P failure canary test result:', result);
    expect(result.success).toBe(false);
    expect(result.details).toBe('Mock I2P send failure');

    const messageInfo = messageTracker.getMessage(messageId);
    expect(messageInfo).toBeDefined();
    if (!messageInfo) return; 

    expect(messageInfo.finalStatus).toBe(MessageStatus.FAILED);
    expect(messageInfo.hops.length).toBe(1);
    expect(messageInfo.hops[0].protocol).toBe(Protocol.I2P.toString());
    expect(messageInfo.hops[0].status).toBe(MessageStatus.FAILED);
    expect(messageInfo.hops[0].error).toBe('Mock I2P send failure');
  });

  test('Canary message failure simulation for MESH (P2P)', async () => {
    console.log('Starting MESH (P2P) failure canary test...');
    const { id: messageId, payload: canaryMessage } = generateCanaryMessage();
    
    mockP2PTransport.setFailNextSend(true);

    const result = await sendCanaryMessage(messageId, canaryMessage, Protocol.MESH);
    
    console.log('MESH (P2P) failure canary test result:', result);
    expect(result.success).toBe(false);
    expect(result.details).toBe('Mock P2P send failure');

    const messageInfo = messageTracker.getMessage(messageId);
    expect(messageInfo).toBeDefined();
    if (!messageInfo) return;

    expect(messageInfo.finalStatus).toBe(MessageStatus.FAILED);
    expect(messageInfo.hops.length).toBe(1);
    expect(messageInfo.hops[0].protocol).toBe(Protocol.MESH.toString());
    expect(messageInfo.hops[0].status).toBe(MessageStatus.FAILED);
    expect(messageInfo.hops[0].peerId).toBe('mockP2PPeer'); // Check that peerId was recorded even on failure
    expect(messageInfo.hops[0].error).toBe('Mock P2P send failure');
  });

  // Add more tests for other protocols or scenarios as needed
  // For example, testing failure cases:
  /*
  test('Canary message failure simulation for Tor', async () => {
    const { id: messageId, payload: canaryMessage } = generateCanaryMessage();
    
    // Assuming mockTorService is exported and can be manipulated
    // import { mockTorService } from '../test/utils/canary-test-helpers';
    // mockTorService.setFailNextSend(true); 

    const result = await sendCanaryMessage(messageId, canaryMessage, Protocol.TOR);
    expect(result.success).toBe(false);
  });
  */
}); 