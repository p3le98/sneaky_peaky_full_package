import { P2PTransport } from '../src/transport/p2p-transport';
import { ChatManager } from '../src/chat/chat-manager';
import { SecureStorage, SecurityLevel, StorageHandle } from '../src/crypto/secure-storage';
import { MessageHandler } from '../src/messaging/message-handler';
import { MessageValidator } from '../src/validation/message-validator';

// Mock implementation for testing
class MockSecureStorage implements SecureStorage {
  private storage: Map<string, Uint8Array> = new Map();
  private expirations: Map<string, number> = new Map();

  async storeKey(key: Uint8Array, lifetime?: number): Promise<StorageHandle> {
    const handle = crypto.randomUUID();
    this.storage.set(handle, key);
    
    if (lifetime) {
      const expiration = Date.now() + lifetime;
      this.expirations.set(handle, expiration);
      
      // Set up expiration
      setTimeout(() => {
        this.deleteKey(handle);
      }, lifetime);
    }
    
    return handle;
  }

  async retrieveKey(handle: StorageHandle): Promise<Uint8Array | null> {
    return this.storage.get(handle) || null;
  }

  async deleteKey(handle: StorageHandle): Promise<void> {
    // Zero out the memory before deleting
    const key = this.storage.get(handle);
    if (key) {
      key.fill(0);
      this.storage.delete(handle);
      this.expirations.delete(handle);
    }
  }

  getSecurityLevel(): SecurityLevel {
    return SecurityLevel.HIGH;
  }

  async isHardwareSecurityAvailable(): Promise<boolean> {
    return false;
  }

  secureWipe(data: Uint8Array): void {
    data.fill(0);
  }

  constantTimeCompare(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result === 0;
  }
}

describe('P2P Transport Integration', () => {
  let transport1: P2PTransport;
  let transport2: P2PTransport;
  let chatManager1: ChatManager;
  let chatManager2: ChatManager;
  let storage1: SecureStorage;
  let storage2: SecureStorage;

  beforeEach(async () => {
    // Initialize storage
    storage1 = new MockSecureStorage();
    storage2 = new MockSecureStorage();

    // Initialize transports with different ports
    transport1 = new P2PTransport({
      listenAddresses: [
        '/ip4/127.0.0.1/tcp/0',
        '/ip4/127.0.0.1/tcp/0/ws'
      ]
    });

    transport2 = new P2PTransport({
      listenAddresses: [
        '/ip4/127.0.0.1/tcp/0',
        '/ip4/127.0.0.1/tcp/0/ws'
      ]
    });

    // Initialize chat managers
    chatManager1 = new ChatManager(
      storage1,
      (message) => console.log('Chat 1 received:', message),
      (chatId, status) => console.log('Chat 1 status:', chatId, status),
      (error) => console.error('Chat 1 error:', error)
    );

    chatManager2 = new ChatManager(
      storage2,
      (message) => console.log('Chat 2 received:', message),
      (chatId, status) => console.log('Chat 2 status:', chatId, status),
      (error) => console.error('Chat 2 error:', error)
    );

    // Initialize components
    await transport1.initialize();
    await transport2.initialize();
    await chatManager1.initialize();
    await chatManager2.initialize();
  });

  afterEach(async () => {
    // Cleanup
    await chatManager1.shutdown();
    await chatManager2.shutdown();
    await transport1.shutdown();
    await transport2.shutdown();
  });

  it('should establish P2P connection between two peers', async () => {
    // Get peer IDs
    const peerId1 = await transport1.getPeerId();
    const peerId2 = await transport2.getPeerId();

    // Connect peers
    await transport2.connect(peerId1);

    // Wait for connection
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Verify connection
    const connectedPeers = await transport2.getConnectedPeers();
    expect(connectedPeers).toContain(peerId1);
  });

  it('should send and receive messages between peers', async () => {
    // Create chat between peers
    const peerId1 = await transport1.getPeerId();
    const chat = await chatManager1.createChat(peerId1);

    // Set up message handler for chat
    let receivedMessage: any = null;
    transport2.onMessage(chat.id, (message) => {
      receivedMessage = message;
    });

    // Send message
    const testMessage = 'Hello P2P World!';
    await chatManager1.sendMessage(chat.id, testMessage);

    // Wait for message delivery
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Verify message was received
    expect(receivedMessage).toBeDefined();
    expect(receivedMessage.content).toBeDefined();
  });

  it('should handle multiple concurrent messages', async () => {
    // Create chat between peers
    const peerId1 = await transport1.getPeerId();
    const chat = await chatManager1.createChat(peerId1);

    // Set up message handler
    const receivedMessages: any[] = [];
    transport2.onMessage(chat.id, (message) => {
      receivedMessages.push(message);
    });

    // Send multiple messages
    const messages = [
      'Message 1',
      'Message 2',
      'Message 3'
    ];

    for (const message of messages) {
      await chatManager1.sendMessage(chat.id, message);
    }

    // Wait for message delivery
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Verify all messages were received
    expect(receivedMessages.length).toBe(messages.length);
  });

  it('should handle peer disconnection and reconnection', async () => {
    // Create chat between peers
    const peerId1 = await transport1.getPeerId();
    const chat = await chatManager1.createChat(peerId1);

    // Set up message handler
    let receivedMessage: any = null;
    transport2.onMessage(chat.id, (message) => {
      receivedMessage = message;
    });

    // Send initial message
    await chatManager1.sendMessage(chat.id, 'Before disconnect');
    await new Promise(resolve => setTimeout(resolve, 1000));
    expect(receivedMessage).toBeDefined();

    // Disconnect peers
    await transport1.shutdown();
    await transport2.shutdown();

    // Reinitialize transports
    await transport1.initialize();
    await transport2.initialize();

    // Reconnect peers
    await transport2.connect(peerId1);
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Send message after reconnection
    receivedMessage = null;
    await chatManager1.sendMessage(chat.id, 'After reconnect');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Verify message was received
    expect(receivedMessage).toBeDefined();
    expect(receivedMessage.content).toBeDefined();
  });

  it('should handle offline messages and delivery status', async () => {
    // Create chat between peers
    const peerId1 = await transport1.getPeerId();
    const chat = await chatManager1.createChat(peerId1);

    // Disconnect transport2
    await transport2.shutdown();

    // Send message while peer is offline
    const testMessage = 'Offline message test';
    await chatManager1.sendMessage(chat.id, testMessage);

    // Verify message is queued
    const chat2 = await chatManager2.createChat(peerId1);
    expect(chat2).toBeDefined();

    // Reconnect transport2
    await transport2.initialize();
    await transport2.connect(peerId1);

    // Wait for message delivery
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Verify message was delivered
    const messages = await chatManager2.getMessageHistory(chat.id);
    expect(messages.length).toBeGreaterThan(0);
    expect(messages[0].content).toBe(testMessage);
  });

  it('should handle key rotation', async () => {
    // Create chat between peers
    const peerId1 = await transport1.getPeerId();
    const chat = await chatManager1.createChat(peerId1);

    // Send initial message
    await chatManager1.sendMessage(chat.id, 'Before key rotation');

    // Force key rotation
    await chatManager1.rotateKeys(chat.id);

    // Send message after key rotation
    await chatManager1.sendMessage(chat.id, 'After key rotation');

    // Wait for message delivery
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Verify both messages were delivered and decrypted correctly
    const messages = await chatManager2.getMessageHistory(chat.id);
    expect(messages.length).toBe(2);
    expect(messages[0].content).toBe('Before key rotation');
    expect(messages[1].content).toBe('After key rotation');
  });

  it('should handle delivery confirmations', async () => {
    // Create chat between peers
    const peerId1 = await transport1.getPeerId();
    const chat = await chatManager1.createChat(peerId1);

    // Set up delivery status tracking
    const deliveryStatuses: string[] = [];
    chatManager1.onDeliveryStatus((messageId, status) => {
      deliveryStatuses.push(status);
    });

    // Send message
    const messageId = await chatManager1.sendMessage(chat.id, 'Test message');

    // Wait for delivery confirmation
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Verify delivery status progression
    expect(deliveryStatuses).toContain('sending');
    expect(deliveryStatuses).toContain('sent');
    expect(deliveryStatuses).toContain('delivered');
  });

  it('should handle reconnection with exponential backoff', async () => {
    // Create chat between peers
    const peerId1 = await transport1.getPeerId();
    const chat = await chatManager1.createChat(peerId1);

    // Force disconnect
    await transport1.shutdown();

    // Attempt to send message (should trigger reconnection)
    const sendPromise = chatManager1.sendMessage(chat.id, 'Reconnection test');

    // Reinitialize transport1 after a delay
    setTimeout(async () => {
      await transport1.initialize();
      await transport1.connect(peerId1);
    }, 2000);

    // Wait for message delivery
    await sendPromise;
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Verify message was delivered after reconnection
    const messages = await chatManager2.getMessageHistory(chat.id);
    expect(messages.length).toBeGreaterThan(0);
    expect(messages[0].content).toBe('Reconnection test');
  });
}); 