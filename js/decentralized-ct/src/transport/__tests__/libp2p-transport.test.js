"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const libp2p_transport_1 = require("../libp2p-transport");
const p2p_transport_1 = require("../p2p-transport");
const libp2p_1 = require("libp2p");
// Mock libp2p
jest.mock('libp2p', () => ({
    createLibp2p: jest.fn()
}));
describe('Libp2pTransport', () => {
    let transport;
    let mockNode;
    let mockPubsub;
    let mockConfig;
    beforeEach(() => {
        // Reset mocks
        jest.clearAllMocks();
        // Create mock pubsub
        mockPubsub = {
            publish: jest.fn(),
            subscribe: jest.fn(),
            unsubscribe: jest.fn(),
            addEventListener: jest.fn(),
            on: jest.fn()
        };
        // Create mock node
        mockNode = {
            start: jest.fn(),
            stop: jest.fn(),
            dial: jest.fn(),
            hangUp: jest.fn(),
            getMultiaddrs: jest.fn().mockReturnValue([]),
            peerId: { toString: () => 'test-peer-id' },
            services: {
                pubsub: mockPubsub
            },
            addEventListener: jest.fn()
        };
        // Mock createLibp2p
        libp2p_1.createLibp2p.mockResolvedValue(mockNode);
        // Create transport config
        mockConfig = {
            type: 'libp2p',
            listenAddrs: ['/ip4/127.0.0.1/tcp/0'],
            bootstrapNodes: []
        };
        // Create transport instance
        transport = new libp2p_transport_1.Libp2pTransport();
    });
    describe('initialization', () => {
        it('should initialize successfully', async () => {
            await transport.initialize(mockConfig);
            expect(libp2p_1.createLibp2p).toHaveBeenCalledWith(expect.objectContaining({
                addresses: expect.any(Object),
                transports: expect.any(Array)
            }));
        });
        it('should throw if already initialized', async () => {
            await transport.initialize(mockConfig);
            await expect(transport.initialize(mockConfig)).rejects.toThrow('Transport already initialized');
        });
    });
    describe('connection management', () => {
        beforeEach(async () => {
            await transport.initialize(mockConfig);
            await transport.start();
        });
        it('should connect to a peer successfully', async () => {
            const address = '/ip4/127.0.0.1/tcp/1234/p2p/test-peer';
            const peer = await transport.connect(address);
            expect(peer.id).toBe('test-peer');
            expect(peer.connected).toBe(true);
            expect(mockNode.dial).toHaveBeenCalledWith(expect.any(Object));
        });
        it('should throw ConnectionError for invalid address', async () => {
            const address = '/ip4/127.0.0.1/tcp/1234';
            await expect(transport.connect(address)).rejects.toThrow(libp2p_transport_1.ConnectionError);
        });
        it('should handle connection retry on failure', async () => {
            const address = '/ip4/127.0.0.1/tcp/1234/p2p/test-peer';
            mockNode.dial
                .mockRejectedValueOnce(new Error('Connection failed'))
                .mockRejectedValueOnce(new Error('Connection failed'))
                .mockResolvedValueOnce(undefined);
            const peer = await transport.connect(address);
            expect(peer.id).toBe('test-peer');
            expect(mockNode.dial).toHaveBeenCalledTimes(3);
        });
    });
    describe('message handling', () => {
        let testMessage;
        beforeEach(async () => {
            await transport.initialize(mockConfig);
            await transport.start();
            testMessage = {
                type: 'test',
                content: { data: 'test' },
                from: 'test-peer-id',
                to: 'target-peer',
                timestamp: Date.now(),
                id: 'test-message-id'
            };
        });
        it('should send message successfully', async () => {
            await transport.sendMessage('target-peer', testMessage);
            expect(mockPubsub.publish).toHaveBeenCalledWith('target-peer', expect.any(Uint8Array));
        });
        it('should handle message retry on failure', async () => {
            mockPubsub.publish
                .mockRejectedValueOnce(new Error('Send failed'))
                .mockRejectedValueOnce(new Error('Send failed'))
                .mockResolvedValueOnce(undefined);
            await transport.sendMessage('target-peer', testMessage);
            expect(mockPubsub.publish).toHaveBeenCalledTimes(3);
        });
        it('should queue messages for offline peers', async () => {
            const offlineMessage = { ...testMessage, id: 'offline-message' };
            await transport.sendMessage('offline-peer', offlineMessage);
            // Simulate peer coming online
            const peer = await transport.connect('/ip4/127.0.0.1/tcp/1234/p2p/offline-peer');
            expect(peer.connected).toBe(true);
            // Message should be sent when peer comes online
            expect(mockPubsub.publish).toHaveBeenCalledWith('offline-peer', expect.any(Uint8Array));
        });
    });
    describe('session management', () => {
        beforeEach(async () => {
            await transport.initialize(mockConfig);
            await transport.start();
        });
        it('should maintain session state', async () => {
            const peer = await transport.connect('/ip4/127.0.0.1/tcp/1234/p2p/test-peer');
            // Send a message to update session state
            const message = {
                type: 'test',
                content: { data: 'test' },
                from: 'test-peer-id',
                to: peer.id,
                timestamp: Date.now(),
                id: 'test-message-id'
            };
            await transport.sendMessage(peer.id, message);
            // Verify session state
            const sessionState = await transport['sessionStates'].get(peer.id);
            expect(sessionState).toBeDefined();
            expect(sessionState?.messageCount).toBe(1);
            expect(sessionState?.sequenceNumber).toBeDefined();
        });
        it('should recover session state on inconsistency', async () => {
            const peer = await transport.connect('/ip4/127.0.0.1/tcp/1234/p2p/test-peer');
            // Simulate session state inconsistency
            await transport['updateSessionState'](peer.id, {
                sequenceNumber: 999,
                messageCount: 999
            });
            // Trigger session recovery
            const recovered = await transport['recoverSession'](peer.id);
            expect(recovered).toBe(true);
        });
    });
    describe('error handling', () => {
        beforeEach(async () => {
            await transport.initialize(mockConfig);
            await transport.start();
        });
        it('should handle connection errors', async () => {
            const errorHandler = jest.fn();
            transport.on(p2p_transport_1.TransportEvent.ERROR, errorHandler);
            mockNode.dial.mockRejectedValue(new Error('Connection failed'));
            await expect(transport.connect('/ip4/127.0.0.1/tcp/1234/p2p/test-peer'))
                .rejects.toThrow(libp2p_transport_1.ConnectionError);
            expect(errorHandler).toHaveBeenCalled();
        });
        it('should handle message errors', async () => {
            const errorHandler = jest.fn();
            transport.on(p2p_transport_1.TransportEvent.ERROR, errorHandler);
            mockPubsub.publish.mockRejectedValue(new Error('Message failed'));
            const message = {
                type: 'test',
                content: { data: 'test' },
                from: 'test-peer-id',
                to: 'target-peer',
                timestamp: Date.now(),
                id: 'test-message-id'
            };
            await expect(transport.sendMessage('target-peer', message))
                .rejects.toThrow(libp2p_transport_1.MessageError);
            expect(errorHandler).toHaveBeenCalled();
        });
        it('should handle session errors', async () => {
            const errorHandler = jest.fn();
            transport.on(p2p_transport_1.TransportEvent.ERROR, errorHandler);
            const peer = await transport.connect('/ip4/127.0.0.1/tcp/1234/p2p/test-peer');
            // Simulate session error
            mockPubsub.publish.mockRejectedValue(new Error('Session failed'));
            await expect(transport['handleSessionError'](peer.id))
                .rejects.toThrow(libp2p_transport_1.SessionError);
            expect(errorHandler).toHaveBeenCalled();
        });
    });
    describe('event handling', () => {
        beforeEach(async () => {
            await transport.initialize(mockConfig);
            await transport.start();
        });
        it('should emit peer discovery events', () => {
            const discoveryHandler = jest.fn();
            transport.on(p2p_transport_1.TransportEvent.PEER_DISCOVERED, discoveryHandler);
            // Simulate peer discovery
            const discoveryEvent = new CustomEvent('peer:discovery', {
                detail: { id: { toString: () => 'discovered-peer' } }
            });
            mockNode.addEventListener.mock.calls[0][1](discoveryEvent);
            expect(discoveryHandler).toHaveBeenCalledWith('discovered-peer');
        });
        it('should emit message events', async () => {
            const messageHandler = jest.fn();
            transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, messageHandler);
            // Simulate message received
            const messageEvent = new CustomEvent('message', {
                detail: {
                    data: new TextEncoder().encode(JSON.stringify({
                        type: 'test',
                        content: { data: 'test' },
                        from: 'sender-peer',
                        to: 'test-peer-id',
                        timestamp: Date.now(),
                        id: 'test-message-id'
                    }))
                }
            });
            mockPubsub.addEventListener.mock.calls[0][1](messageEvent);
            expect(messageHandler).toHaveBeenCalled();
        });
    });
});
