import { Protocol } from '../../types/messaging';
import { MultiPathRouter } from '../../routing/multi-path-router';
import { TorService } from '../../tor/tor-service';
import { I2PService } from '../../i2p/i2p-service';
import { P2PTransport } from '../../transport/p2p-transport';
import { MockTorService, MockI2PService, MockP2PTransport } from '../mocks/mock-services';
import { MessageTracker, RoutingHop, MessageStatus } from './message-tracker';

// Placeholder for instances - in a real setup, these would be injected or managed
let mockTorService = new MockTorService();
let mockI2PService = new MockI2PService();
let mockP2PTransport = new MockP2PTransport();
let multiPathRouter = new MultiPathRouter(
  mockTorService as unknown as TorService, 
  mockI2PService as unknown as I2PService, 
  mockP2PTransport as unknown as P2PTransport
);
let messageTracker = new MessageTracker();


export function generateCanaryMessage(): {
  id: string;
  payload: Uint8Array;
} {
  const timestamp = Date.now();
  const randomPayload = Math.random().toString(36).substring(2, 15);
  const messageId = `canary-${timestamp}-${randomPayload.substring(0, 5)}`;
  const messageContent = `canary-payload-${timestamp}-${randomPayload}`;
  console.log(`Generated canary message id: ${messageId}, content: ${messageContent}`);
  return {
    id: messageId,
    payload: new TextEncoder().encode(messageContent)
  };
}

export async function sendCanaryMessage(
  messageId: string,
  payload: Uint8Array,
  protocol: Protocol
): Promise<{ success: boolean; details?: any }> {
  console.log(`Attempting to send canary message id: ${messageId} via ${protocol}`);
  messageTracker.startTracking(messageId, { protocol });

  const hop: Partial<RoutingHop> = {
    protocol: protocol.toString(),
    timestamp: Date.now(),
  };

  try {
    let result: any;
    switch (protocol) {
      case Protocol.TOR:
        result = await mockTorService.sendData('default', payload, 'mockTorDest');
        hop.status = MessageStatus.SENT;
        hop.circuit = 'default';
        hop.destination = 'mockTorDest';
        break;
      case Protocol.I2P:
        result = await mockI2PService.sendMessage(payload, 'mockI2PDest');
        hop.status = MessageStatus.SENT;
        hop.destination = 'mockI2PDest';
        break;
      case Protocol.MESH:
        await mockP2PTransport.sendMessage('mockP2PPeer', payload);
        result = { success: true };
        hop.status = MessageStatus.SENT;
        hop.peerId = 'mockP2PPeer';
        break;
      default:
        console.error(`Unsupported protocol for canary test: ${protocol}`);
        hop.status = MessageStatus.FAILED;
        hop.error = `Unsupported protocol: ${protocol}`;
        messageTracker.recordHop(messageId, hop as RoutingHop);
        return { success: false, details: `Unsupported protocol: ${protocol}` };
    }
    
    messageTracker.recordHop(messageId, hop as RoutingHop);
    const receptionHop: RoutingHop = {
        protocol: protocol.toString(),
        timestamp: Date.now() + 100,
        status: MessageStatus.RECEIVED,
        pathId: hop.pathId,
        circuit: hop.circuit,
        destination: hop.destination,
        peerId: hop.peerId
    };
    messageTracker.recordHop(messageId, receptionHop)

    console.log(`Canary message ${messageId} sent via ${protocol}. Result:`, result);
    return { success: true, details: result };

  } catch (error: any) {
    console.error(`Failed to send canary message ${messageId} via ${protocol}: ${error.message}`);
    hop.status = MessageStatus.FAILED;
    hop.error = error.message;
    messageTracker.recordHop(messageId, hop as RoutingHop);
    return { success: false, details: error.message };
  }
}

export function destroyTestEnvironment(): void {
  console.log("Destroying test environment: resetting mocks and trackers.");
  mockTorService = new MockTorService();
  mockI2PService = new MockI2PService();
  mockP2PTransport = new MockP2PTransport();
  
  multiPathRouter = new MultiPathRouter(
    mockTorService as unknown as TorService, 
    mockI2PService as unknown as I2PService, 
    mockP2PTransport as unknown as P2PTransport
  );

  messageTracker.clear();
  
  console.log("Test environment destroyed.");
}

// Exporting instances if they need to be accessed/configured by tests directly,
// though typically interaction would be through the helper functions.
export { multiPathRouter, mockTorService, mockI2PService, mockP2PTransport, messageTracker }; 