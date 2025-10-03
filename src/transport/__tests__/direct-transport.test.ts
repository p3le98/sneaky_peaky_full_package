import { DirectTransport, DirectTransportConfig, ConnectionStatus, DirectMessage } from '../direct-transport';
import { EventEmitter } from 'events';

// Mock WebSocket for testing
class MockWebSocket {
  public onopen: (() => void) | null = null;
  public onclose: (() => void) | null = null;
  public onmessage: ((event: any) => void) | null = null;
  public onerror: ((event: any) => void) | null = null;
  public readyState: number = WebSocket.CONNECTING;
  public sentMessages: any[] = [];

  constructor(public url: string) {
    setTimeout(() => {
      this.readyState = WebSocket.OPEN;
      if (this.onopen) this.onopen();
    }, 0); // Simulate asynchronous connection
  }

  send(data: any) {
    this.sentMessages.push(data);
    
    // Echo message back as a mock response with ack
    const message = JSON.parse(data);
    setTimeout(() => {
      if (this.onmessage) {
        this.onmessage({
          data: JSON.stringify({
            id: 'response_' + message.id,
            recipientId: message.senderId,
            senderId: message.recipientId,
            content: 'Response to: ' + message.content,
            timestamp: Date.now(),
            metadata: {
              ack: message.id
            }
          })
        });
      }
    }, 10);
  }

  close() {
    this.readyState = WebSocket.CLOSED;
    if (this.onclose) this.onclose();
  }
}

// Replace global WebSocket with mock
(global as any).WebSocket = MockWebSocket;

describe('DirectTransport', () => {
  let transport: DirectTransport;
  let config: DirectTransportConfig;

  beforeEach(() => {
    config = {
      serverUrl: 'wss://direct-messaging.example.com',
      connectionTimeout: 1000,
      encryption: true,
      retry: {
        maxAttempts: 3,
        baseDelay: 100,
        maxDelay: 1000
      }
    };
    transport = new DirectTransport(config);
  });

  afterEach(() => {
    transport.disconnect();
  });

  describe('Connection', () => {
    it('should connect to the server', async () => {
      await transport.initialize();
      expect(transport.getStatus()).toBe(ConnectionStatus.CONNECTED);
    });

    it('should handle disconnection', async () => {
      await transport.initialize();
      expect(transport.getStatus()).toBe(ConnectionStatus.CONNECTED);
      
      await transport.disconnect();
      expect(transport.getStatus()).toBe(ConnectionStatus.DISCONNECTED);
    });

    it('should emit status change events', async () => {
      const statusListener = jest.fn();
      transport.on('status_change', statusListener);
      
      await transport.initialize();
      expect(statusListener).toHaveBeenCalledWith(ConnectionStatus.CONNECTED);
      
      await transport.disconnect();
      expect(statusListener).toHaveBeenCalledWith(ConnectionStatus.DISCONNECTED);
    });
  });

  describe('Messaging', () => {
    beforeEach(async () => {
      await transport.initialize();
    });

    it('should send messages successfully', async () => {
      const result = await transport.sendMessage('recipient-123', 'Hello, world!', { 
        priority: 'high'
      });
      
      expect(result.success).toBe(true);
      expect(result.messageId).toBeDefined();
    });

    it('should encrypt messages when encryption is enabled', async () => {
      // Send a message with encryption enabled
      const result = await transport.sendMessage('recipient-123', 'Secret message', { 
        secure: true 
      });
      
      // Get the most recent sent message
      const socket = (transport as any).socket as MockWebSocket;
      const lastMessageJson = socket.sentMessages[socket.sentMessages.length - 1];
      const lastMessage = JSON.parse(lastMessageJson);
      
      // Verify content is not the same as original (it's encrypted)
      expect(lastMessage.content).not.toBe('Secret message');
      expect(lastMessage.metadata?.encrypted).toBe(true);
    });

    it('should receive messages through registered handlers', async () => {
      const messageHandler = jest.fn();
      transport.onMessage('recipient-456', messageHandler);
      
      // Send a message to trigger a response
      await transport.sendMessage('recipient-456', 'Ping');
      
      // Wait for the mocked response
      await new Promise(resolve => setTimeout(resolve, 20));
      
      expect(messageHandler).toHaveBeenCalled();
      const receivedMessage = messageHandler.mock.calls[0][0];
      expect(receivedMessage.content).toContain('Response to: Ping');
    });

    it('should handle message queuing when disconnected', async () => {
      await transport.disconnect();
      
      // Queue a message while disconnected
      const sendPromise = transport.sendMessage('recipient-789', 'Queued message');
      
      // Connect and let it process queue
      await transport.connect();
      
      // Give time for queue processing
      await new Promise(resolve => setTimeout(resolve, 20));
      
      const result = await sendPromise;
      expect(result.success).toBe(true);
    });
  });

  describe('Error handling', () => {
    it('should handle connection errors', async () => {
      // Override the mock to simulate a connection error
      const originalWebSocket = (global as any).WebSocket;
      
      (global as any).WebSocket = class ErrorWebSocket extends EventEmitter {
        constructor(public url: string) {
          super();
          setTimeout(() => {
            if (this.onerror) this.onerror(new Error('Connection refused'));
          }, 10);
        }
        close() {}
      };
      
      try {
        await transport.connect();
        fail('Should have thrown an error');
      } catch (error) {
        expect(transport.getStatus()).toBe(ConnectionStatus.ERROR);
      } finally {
        // Restore the original mock
        (global as any).WebSocket = originalWebSocket;
      }
    });

    it('should retry sending failed messages', async () => {
      const socket = (transport as any).socket as MockWebSocket;
      
      // Override send to fail once then succeed
      const originalSend = socket.send;
      let sendAttempts = 0;
      
      socket.send = function(data: any) {
        sendAttempts++;
        if (sendAttempts === 1) {
          throw new Error('Send failed');
        }
        return originalSend.call(this, data);
      };
      
      // Enable automatic reconnect
      (transport as any).config.retry.maxAttempts = 3;
      
      // Send a message that will fail on first attempt
      const result = await transport.sendMessage('recipient-123', 'Retry test');
      
      expect(result.success).toBe(true);
      expect(sendAttempts).toBeGreaterThan(1);
    });
  });
}); 