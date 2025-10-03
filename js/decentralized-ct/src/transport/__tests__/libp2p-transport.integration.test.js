"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const libp2p_transport_1 = require("../libp2p-transport");
const p2p_transport_1 = require("../p2p-transport");
const libp2p_1 = require("libp2p");
const tcp_1 = require("@libp2p/tcp");
const noise_1 = require("@libp2p/noise");
const mplex_1 = require("@libp2p/mplex");
const bootstrap_1 = require("@libp2p/bootstrap");
const kad_dht_1 = require("@libp2p/kad-dht");
/**
 * Test helper class to manage libp2p nodes
 */
class TestNode {
    constructor(port) {
        this.port = port;
        this.transport = new libp2p_transport_1.Libp2pTransport();
    }
    async start() {
        // Create libp2p node
        this.node = await (0, libp2p_1.createLibp2p)({
            addresses: {
                listen: [`/ip4/127.0.0.1/tcp/${this.port}`]
            },
            transports: [(0, tcp_1.tcp)()],
            connectionEncryption: [(0, noise_1.noise)()],
            streamMuxers: [(0, mplex_1.mplex)()],
            peerDiscovery: [
                (0, bootstrap_1.bootstrap)({
                    list: []
                })
            ],
            services: {
                dht: () => (0, kad_dht_1.kadDHT)(),
                pubsub: () => ({
                    enabled: true
                })
            }
        });
        // Initialize transport
        await this.transport.initialize({
            type: 'libp2p',
            listenAddrs: [`/ip4/127.0.0.1/tcp/${this.port}`],
            bootstrapNodes: []
        });
        await this.transport.start();
        this.peerId = this.node.peerId;
    }
    async stop() {
        await this.transport.stop();
        await this.node.stop();
    }
    getMultiaddr() {
        return `/ip4/127.0.0.1/tcp/${this.node.getMultiaddrs()[0].toOptions().port}/p2p/${this.peerId.toString()}`;
    }
}
describe('Libp2pTransport Integration', () => {
    let node1;
    let node2;
    let node3;
    beforeEach(async () => {
        // Create test nodes
        node1 = new TestNode(0); // Random port
        node2 = new TestNode(0);
        node3 = new TestNode(0);
        // Start nodes
        await node1.start();
        await node2.start();
        await node3.start();
    });
    afterEach(async () => {
        // Stop nodes
        await node1.stop();
        await node2.stop();
        await node3.stop();
    });
    describe('peer discovery and connection', () => {
        it('should discover and connect to peers', async () => {
            const discoveryPromises = [
                new Promise(resolve => {
                    node1.transport.on(p2p_transport_1.TransportEvent.PEER_DISCOVERED, resolve);
                }),
                new Promise(resolve => {
                    node2.transport.on(p2p_transport_1.TransportEvent.PEER_DISCOVERED, resolve);
                })
            ];
            // Connect node1 to node2
            await node1.transport.connect(node2.getMultiaddr());
            // Wait for discovery events
            const [discoveredPeer1, discoveredPeer2] = await Promise.all(discoveryPromises);
            expect(discoveredPeer1).toBe(node2.peerId.toString());
            expect(discoveredPeer2).toBe(node1.peerId.toString());
            // Verify connection
            const peers1 = node1.transport.getPeers();
            const peers2 = node2.transport.getPeers();
            expect(peers1).toHaveLength(1);
            expect(peers2).toHaveLength(1);
            expect(peers1[0].id).toBe(node2.peerId.toString());
            expect(peers2[0].id).toBe(node1.peerId.toString());
        });
        it('should maintain connection across multiple peers', async () => {
            // Connect all nodes in a mesh
            await node1.transport.connect(node2.getMultiaddr());
            await node2.transport.connect(node3.getMultiaddr());
            await node3.transport.connect(node1.getMultiaddr());
            // Wait for connections to establish
            await new Promise(resolve => setTimeout(resolve, 1000));
            // Verify all nodes are connected
            expect(node1.transport.getPeers()).toHaveLength(2);
            expect(node2.transport.getPeers()).toHaveLength(2);
            expect(node3.transport.getPeers()).toHaveLength(2);
        });
    });
    describe('message exchange', () => {
        it('should exchange messages between peers', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up message handler
            const receivedMessages = [];
            node2.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (message) => {
                receivedMessages.push(message);
            });
            // Send message
            const message = {
                type: 'test',
                content: { data: 'test message' },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'test-message-id'
            };
            await node1.transport.sendMessage(node2.peerId.toString(), message);
            // Wait for message to be received
            await new Promise(resolve => setTimeout(resolve, 1000));
            expect(receivedMessages).toHaveLength(1);
            expect(receivedMessages[0].content).toEqual(message.content);
        });
        it('should handle message broadcasting', async () => {
            // Connect all nodes
            await node1.transport.connect(node2.getMultiaddr());
            await node1.transport.connect(node3.getMultiaddr());
            // Set up message handlers
            const receivedMessages2 = [];
            const receivedMessages3 = [];
            node2.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (message) => {
                receivedMessages2.push(message);
            });
            node3.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (message) => {
                receivedMessages3.push(message);
            });
            // Broadcast message
            const message = {
                type: 'broadcast',
                content: { data: 'broadcast message' },
                from: node1.peerId.toString(),
                to: '*',
                timestamp: Date.now(),
                id: 'broadcast-message-id'
            };
            await node1.transport.broadcast(message);
            // Wait for messages to be received
            await new Promise(resolve => setTimeout(resolve, 1000));
            expect(receivedMessages2).toHaveLength(1);
            expect(receivedMessages3).toHaveLength(1);
            expect(receivedMessages2[0].content).toEqual(message.content);
            expect(receivedMessages3[0].content).toEqual(message.content);
        });
    });
    describe('session management', () => {
        it('should maintain session state across reconnections', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Send initial message
            const message1 = {
                type: 'test',
                content: { data: 'message 1' },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'message-1'
            };
            await node1.transport.sendMessage(node2.peerId.toString(), message1);
            // Disconnect and reconnect
            await node1.transport.disconnect(node2.peerId.toString());
            await node1.transport.connect(node2.getMultiaddr());
            // Send another message
            const message2 = {
                type: 'test',
                content: { data: 'message 2' },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'message-2'
            };
            await node1.transport.sendMessage(node2.peerId.toString(), message2);
            // Wait for session recovery
            await new Promise(resolve => setTimeout(resolve, 1000));
            // Verify session state
            const sessionState = await node1.transport['sessionStates'].get(node2.peerId.toString());
            expect(sessionState).toBeDefined();
            expect(sessionState?.messageCount).toBe(2);
        });
        it('should handle offline message queuing', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Disconnect node2
            await node2.transport.stop();
            // Send message to offline peer
            const message = {
                type: 'test',
                content: { data: 'offline message' },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'offline-message'
            };
            await node1.transport.sendMessage(node2.peerId.toString(), message);
            // Restart node2
            await node2.start();
            // Set up message handler
            const receivedMessages = [];
            node2.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (message) => {
                receivedMessages.push(message);
            });
            // Reconnect
            await node1.transport.connect(node2.getMultiaddr());
            // Wait for queued message to be delivered
            await new Promise(resolve => setTimeout(resolve, 2000));
            expect(receivedMessages).toHaveLength(1);
            expect(receivedMessages[0].content).toEqual(message.content);
        });
    });
    describe('error recovery', () => {
        it('should recover from connection loss', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up error handler
            const errors = [];
            node1.transport.on(p2p_transport_1.TransportEvent.ERROR, (error) => {
                errors.push(error);
            });
            // Simulate connection loss
            await node2.transport.stop();
            // Wait for error detection
            await new Promise(resolve => setTimeout(resolve, 1000));
            // Restart node2
            await node2.start();
            // Wait for reconnection
            await new Promise(resolve => setTimeout(resolve, 2000));
            // Verify recovery
            expect(node1.transport.getPeers()).toHaveLength(1);
            expect(node1.transport.getPeers()[0].id).toBe(node2.peerId.toString());
        });
        it('should handle message retry on failure', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up message handler
            const receivedMessages = [];
            node2.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (message) => {
                receivedMessages.push(message);
            });
            // Send message
            const message = {
                type: 'test',
                content: { data: 'retry message' },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'retry-message'
            };
            // Simulate temporary failure
            await node2.transport.stop();
            await node1.transport.sendMessage(node2.peerId.toString(), message);
            await node2.start();
            // Wait for retry and delivery
            await new Promise(resolve => setTimeout(resolve, 2000));
            expect(receivedMessages).toHaveLength(1);
            expect(receivedMessages[0].content).toEqual(message.content);
        });
    });
    describe('network partitions', () => {
        it('should handle network partition and recovery', async () => {
            // Create a mesh network
            await node1.transport.connect(node2.getMultiaddr());
            await node2.transport.connect(node3.getMultiaddr());
            await node3.transport.connect(node1.getMultiaddr());
            // Set up message handlers
            const messages1 = [];
            const messages2 = [];
            const messages3 = [];
            node1.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (msg) => messages1.push(msg));
            node2.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (msg) => messages2.push(msg));
            node3.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (msg) => messages3.push(msg));
            // Simulate network partition by stopping node2
            await node2.transport.stop();
            // Send messages during partition
            const message1 = {
                type: 'test',
                content: { data: 'during partition' },
                from: node1.peerId.toString(),
                to: node3.peerId.toString(),
                timestamp: Date.now(),
                id: 'partition-message-1'
            };
            const message2 = {
                type: 'test',
                content: { data: 'queued for node2' },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'partition-message-2'
            };
            await node1.transport.sendMessage(node3.peerId.toString(), message1);
            await node1.transport.sendMessage(node2.peerId.toString(), message2);
            // Restore network by restarting node2
            await node2.start();
            await node1.transport.connect(node2.getMultiaddr());
            await node3.transport.connect(node2.getMultiaddr());
            // Wait for recovery
            await new Promise(resolve => setTimeout(resolve, 2000));
            // Verify message delivery
            expect(messages3).toHaveLength(1);
            expect(messages3[0].content).toEqual(message1.content);
            expect(messages2).toHaveLength(1);
            expect(messages2[0].content).toEqual(message2.content);
        });
        it('should handle split-brain scenario', async () => {
            // Create initial connections
            await node1.transport.connect(node2.getMultiaddr());
            await node2.transport.connect(node3.getMultiaddr());
            // Simulate split-brain by stopping node2
            await node2.transport.stop();
            // Create new connection between node1 and node3
            await node1.transport.connect(node3.getMultiaddr());
            // Send messages in both partitions
            const message1 = {
                type: 'test',
                content: { data: 'from node1' },
                from: node1.peerId.toString(),
                to: node3.peerId.toString(),
                timestamp: Date.now(),
                id: 'split-brain-1'
            };
            const message2 = {
                type: 'test',
                content: { data: 'from node3' },
                from: node3.peerId.toString(),
                to: node1.peerId.toString(),
                timestamp: Date.now(),
                id: 'split-brain-2'
            };
            await node1.transport.sendMessage(node3.peerId.toString(), message1);
            await node3.transport.sendMessage(node1.peerId.toString(), message2);
            // Restore network
            await node2.start();
            await node1.transport.connect(node2.getMultiaddr());
            await node3.transport.connect(node2.getMultiaddr());
            // Wait for network stabilization
            await new Promise(resolve => setTimeout(resolve, 2000));
            // Verify all nodes have consistent state
            const peers1 = node1.transport.getPeers();
            const peers2 = node2.transport.getPeers();
            const peers3 = node3.transport.getPeers();
            expect(peers1).toHaveLength(2);
            expect(peers2).toHaveLength(2);
            expect(peers3).toHaveLength(2);
        });
    });
    describe('message ordering and concurrency', () => {
        it('should maintain message order under concurrent load', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up message handler
            const receivedMessages = [];
            node2.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (message) => {
                receivedMessages.push(message);
            });
            // Send multiple messages concurrently
            const messages = Array.from({ length: 10 }, (_, i) => ({
                type: 'test',
                content: { data: `message ${i}`, sequence: i },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: `concurrent-message-${i}`
            }));
            // Send messages concurrently
            await Promise.all(messages.map(msg => node1.transport.sendMessage(node2.peerId.toString(), msg)));
            // Wait for all messages to be received
            await new Promise(resolve => setTimeout(resolve, 2000));
            // Verify message order
            expect(receivedMessages).toHaveLength(10);
            for (let i = 0; i < 10; i++) {
                expect(receivedMessages[i].content.sequence).toBe(i);
            }
        });
        it('should handle message race conditions', async () => {
            // Connect all nodes
            await node1.transport.connect(node2.getMultiaddr());
            await node2.transport.connect(node3.getMultiaddr());
            // Set up message handlers
            const messages2 = [];
            const messages3 = [];
            node2.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (msg) => messages2.push(msg));
            node3.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (msg) => messages3.push(msg));
            // Create race condition by sending messages simultaneously
            const message1 = {
                type: 'test',
                content: { data: 'race message 1' },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'race-1'
            };
            const message2 = {
                type: 'test',
                content: { data: 'race message 2' },
                from: node2.peerId.toString(),
                to: node3.peerId.toString(),
                timestamp: Date.now(),
                id: 'race-2'
            };
            // Send messages simultaneously
            await Promise.all([
                node1.transport.sendMessage(node2.peerId.toString(), message1),
                node2.transport.sendMessage(node3.peerId.toString(), message2)
            ]);
            // Wait for message processing
            await new Promise(resolve => setTimeout(resolve, 1000));
            // Verify both messages were delivered
            expect(messages2).toHaveLength(1);
            expect(messages3).toHaveLength(1);
            expect(messages2[0].content).toEqual(message1.content);
            expect(messages3[0].content).toEqual(message2.content);
        });
    });
    describe('session state synchronization', () => {
        it('should synchronize session state after reconnection', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Send initial messages
            const messages = Array.from({ length: 5 }, (_, i) => ({
                type: 'test',
                content: { data: `message ${i}` },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: `sync-message-${i}`
            }));
            for (const msg of messages) {
                await node1.transport.sendMessage(node2.peerId.toString(), msg);
            }
            // Disconnect and reconnect
            await node1.transport.disconnect(node2.peerId.toString());
            await node1.transport.connect(node2.getMultiaddr());
            // Wait for session synchronization
            await new Promise(resolve => setTimeout(resolve, 1000));
            // Verify session states are synchronized
            const state1 = await node1.transport['sessionStates'].get(node2.peerId.toString());
            const state2 = await node2.transport['sessionStates'].get(node1.peerId.toString());
            expect(state1).toBeDefined();
            expect(state2).toBeDefined();
            expect(state1?.messageCount).toBe(5);
            expect(state2?.messageCount).toBe(5);
            expect(state1?.sequenceNumber).toBe(state2?.sequenceNumber);
        });
        it('should handle session state conflicts', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Send messages to create different states
            const message1 = {
                type: 'test',
                content: { data: 'from node1' },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'conflict-1'
            };
            const message2 = {
                type: 'test',
                content: { data: 'from node2' },
                from: node2.peerId.toString(),
                to: node1.peerId.toString(),
                timestamp: Date.now(),
                id: 'conflict-2'
            };
            // Simulate network partition
            await node1.transport.disconnect(node2.peerId.toString());
            // Send messages in both partitions
            await node1.transport.sendMessage(node2.peerId.toString(), message1);
            await node2.transport.sendMessage(node1.peerId.toString(), message2);
            // Reconnect and wait for conflict resolution
            await node1.transport.connect(node2.getMultiaddr());
            await new Promise(resolve => setTimeout(resolve, 2000));
            // Verify final state
            const state1 = await node1.transport['sessionStates'].get(node2.peerId.toString());
            const state2 = await node2.transport['sessionStates'].get(node1.peerId.toString());
            expect(state1).toBeDefined();
            expect(state2).toBeDefined();
            expect(state1?.messageCount).toBe(state2?.messageCount);
        });
    });
    describe('performance and stress testing', () => {
        it('should handle high message throughput', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up message handler
            const receivedMessages = [];
            node2.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (message) => {
                receivedMessages.push(message);
            });
            // Send a large number of messages
            const messageCount = 100;
            const messages = Array.from({ length: messageCount }, (_, i) => ({
                type: 'test',
                content: { data: `high-throughput-${i}` },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: `throughput-${i}`
            }));
            const startTime = Date.now();
            await Promise.all(messages.map(msg => node1.transport.sendMessage(node2.peerId.toString(), msg)));
            const endTime = Date.now();
            // Wait for all messages to be received
            await new Promise(resolve => setTimeout(resolve, 2000));
            // Verify all messages were delivered
            expect(receivedMessages).toHaveLength(messageCount);
            // Calculate throughput
            const duration = endTime - startTime;
            const throughput = messageCount / (duration / 1000); // messages per second
            console.log(`Message throughput: ${throughput.toFixed(2)} messages/second`);
        });
        it('should handle multiple concurrent connections', async () => {
            // Create additional nodes
            const nodes = Array.from({ length: 10 }, (_, i) => new TestNode(0));
            await Promise.all(nodes.map(node => node.start()));
            // Connect all nodes to node1
            await Promise.all(nodes.map(node => node1.transport.connect(node.getMultiaddr())));
            // Wait for connections to establish
            await new Promise(resolve => setTimeout(resolve, 2000));
            // Verify all connections are established
            const peers = node1.transport.getPeers();
            expect(peers).toHaveLength(10);
            // Clean up
            await Promise.all(nodes.map(node => node.stop()));
        });
    });
    describe('message size and limits', () => {
        it('should handle large messages', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up message handler
            const receivedMessages = [];
            node2.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (message) => {
                receivedMessages.push(message);
            });
            // Create a large message (1MB)
            const largeData = Buffer.alloc(1024 * 1024, 'x').toString();
            const message = {
                type: 'test',
                content: { data: largeData },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'large-message'
            };
            // Send and verify
            await node1.transport.sendMessage(node2.peerId.toString(), message);
            await new Promise(resolve => setTimeout(resolve, 2000));
            expect(receivedMessages).toHaveLength(1);
            expect(receivedMessages[0].content.data.length).toBe(largeData.length);
        });
        it('should handle message size limits', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Create an oversized message (10MB)
            const oversizedData = Buffer.alloc(10 * 1024 * 1024, 'x').toString();
            const message = {
                type: 'test',
                content: { data: oversizedData },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'oversized-message'
            };
            // Attempt to send and expect error
            await expect(node1.transport.sendMessage(node2.peerId.toString(), message))
                .rejects.toThrow('Message size exceeds limit');
        });
    });
    describe('connection timeouts and retries', () => {
        it('should handle connection timeouts', async () => {
            // Create a node with invalid address
            const invalidNode = new TestNode(0);
            await invalidNode.start();
            const invalidAddr = `/ip4/127.0.0.1/tcp/99999/p2p/${invalidNode.peerId.toString()}`;
            // Attempt to connect and expect timeout
            await expect(node1.transport.connect(invalidAddr))
                .rejects.toThrow('Connection timeout');
            await invalidNode.stop();
        });
        it('should retry failed connections', async () => {
            // Start node2 with delay
            const startPromise = node2.start();
            const connectPromise = node1.transport.connect(node2.getMultiaddr());
            // Wait for node2 to start
            await new Promise(resolve => setTimeout(resolve, 1000));
            await startPromise;
            // Connection should succeed after retries
            await expect(connectPromise).resolves.not.toThrow();
        });
    });
    describe('invalid message handling', () => {
        it('should handle malformed messages', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up error handler
            const errors = [];
            node2.transport.on(p2p_transport_1.TransportEvent.ERROR, (error) => {
                errors.push(error);
            });
            // Send malformed message using the transport's sendMessage method
            const malformedMessage = {
                type: 'test',
                content: {},
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'malformed-message'
            };
            await node1.transport.sendMessage(node2.peerId.toString(), malformedMessage);
            await new Promise(resolve => setTimeout(resolve, 1000));
            expect(errors).toHaveLength(1);
            expect(errors[0].message).toContain('Invalid message format');
        });
        it('should handle invalid message types', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up error handler
            const errors = [];
            node2.transport.on(p2p_transport_1.TransportEvent.ERROR, (error) => {
                errors.push(error);
            });
            // Send message with invalid type
            const message = {
                type: 'invalid_type',
                content: { data: 'test' },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'invalid-type-message'
            };
            await node1.transport.sendMessage(node2.peerId.toString(), message);
            await new Promise(resolve => setTimeout(resolve, 1000));
            expect(errors).toHaveLength(1);
            expect(errors[0].message).toContain('Unsupported message type');
        });
    });
    describe('protocol-specific behaviors', () => {
        it('should handle protocol version mismatches', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up error handler
            const errors = [];
            node2.transport.on(p2p_transport_1.TransportEvent.ERROR, (error) => {
                errors.push(error);
            });
            // Send message with different protocol version
            const message = {
                type: 'test',
                content: {
                    data: 'test',
                    protocolVersion: '2.0.0' // Different from current version
                },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'version-mismatch-message'
            };
            await node1.transport.sendMessage(node2.peerId.toString(), message);
            await new Promise(resolve => setTimeout(resolve, 1000));
            expect(errors).toHaveLength(1);
            expect(errors[0].message).toContain('Protocol version mismatch');
        });
        it('should handle protocol upgrades', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up message handler
            const receivedMessages = [];
            node2.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (message) => {
                receivedMessages.push(message);
            });
            // Send protocol upgrade message
            const upgradeMessage = {
                type: 'protocol_upgrade',
                content: {
                    newVersion: '2.0.0',
                    upgradeRequired: true
                },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'upgrade-message'
            };
            await node1.transport.sendMessage(node2.peerId.toString(), upgradeMessage);
            await new Promise(resolve => setTimeout(resolve, 1000));
            expect(receivedMessages).toHaveLength(1);
            expect(receivedMessages[0].type).toBe('protocol_upgrade');
            expect(receivedMessages[0].content.upgradeRequired).toBe(true);
        });
    });
    describe('security and validation', () => {
        it('should validate message signatures', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up error handler
            const errors = [];
            node2.transport.on(p2p_transport_1.TransportEvent.ERROR, (error) => {
                errors.push(error);
            });
            // Send message with invalid signature
            const message = {
                type: 'test',
                content: { data: 'test' },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'invalid-signature-message',
                signature: 'invalid_signature'
            };
            await node1.transport.sendMessage(node2.peerId.toString(), message);
            await new Promise(resolve => setTimeout(resolve, 1000));
            expect(errors).toHaveLength(1);
            expect(errors[0].message).toContain('Invalid message signature');
        });
        it('should handle message replay attacks', async () => {
            // Connect nodes
            await node1.transport.connect(node2.getMultiaddr());
            // Set up message handler
            const receivedMessages = [];
            node2.transport.on(p2p_transport_1.TransportEvent.MESSAGE_RECEIVED, (message) => {
                receivedMessages.push(message);
            });
            // Send original message
            const message = {
                type: 'test',
                content: { data: 'test' },
                from: node1.peerId.toString(),
                to: node2.peerId.toString(),
                timestamp: Date.now(),
                id: 'replay-message'
            };
            await node1.transport.sendMessage(node2.peerId.toString(), message);
            // Attempt to replay the same message
            await node1.transport.sendMessage(node2.peerId.toString(), message);
            await new Promise(resolve => setTimeout(resolve, 1000));
            // Should only receive the message once
            expect(receivedMessages).toHaveLength(1);
        });
    });
});
