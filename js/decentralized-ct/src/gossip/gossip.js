"use strict";
/**
 * Gossip Protocol for CT Log Synchronization
 *
 * This module implements a gossip protocol for synchronizing CT logs
 * between nodes in a decentralized network. It uses a pull-based approach
 * to minimize network traffic and ensure consistency.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.GossipProtocol = void 0;
const libp2p_1 = require("libp2p");
const tcp_1 = require("@libp2p/tcp");
const noise_1 = require("@libp2p/noise");
const mplex_1 = require("@libp2p/mplex");
const bootstrap_1 = require("@libp2p/bootstrap");
const kad_dht_1 = require("@libp2p/kad-dht");
const events_1 = require("events");
/**
 * Gossip protocol implementation
 */
class GossipProtocol extends events_1.EventEmitter {
    /**
     * Initialize gossip protocol
     *
     * @param config Configuration options
     * @param merkleTree Merkle tree instance
     * @param celoCT Celo CT instance
     */
    constructor(config, merkleTree, celoCT) {
        super();
        this.config = config;
        this.merkleTree = merkleTree;
        this.celoCT = celoCT;
        this.started = false;
    }
    /**
     * Start the gossip protocol
     */
    async start() {
        if (this.started) {
            return;
        }
        try {
            // Create libp2p node
            this.node = await (0, libp2p_1.createLibp2p)({
                addresses: {
                    listen: this.config.listenAddrs,
                    announce: this.config.announceAddrs
                },
                transports: [(0, tcp_1.tcp)()],
                connectionEncryption: [(0, noise_1.noise)()],
                streamMuxers: [(0, mplex_1.mplex)()],
                peerDiscovery: [
                    (0, bootstrap_1.bootstrap)({
                        list: this.config.bootstrapNodes
                    })
                ],
                services: {
                    dht: this.config.dhtServerMode ? () => (0, kad_dht_1.kadDHT)({
                        clientMode: false
                    }) : undefined,
                    relay: this.config.relay ? () => ({
                        enabled: this.config.relay.enabled,
                        hop: this.config.relay.hop
                    }) : undefined
                }
            });
            // Handle peer discovery
            this.node.addEventListener('peer:discovery', (evt) => {
                console.log('Discovered peer:', evt.detail.id.toString());
            });
            // Handle peer connection
            this.node.addEventListener('peer:connect', (evt) => {
                console.log('Connected to peer:', evt.detail.id.toString());
            });
            // Handle peer disconnection
            this.node.addEventListener('peer:disconnect', (evt) => {
                console.log('Disconnected from peer:', evt.detail.id.toString());
            });
            // Start listening
            await this.node.start();
            this.started = true;
            console.log('Gossip protocol started');
            console.log('Listening on:', this.node.getMultiaddrs());
        }
        catch (error) {
            console.error('Failed to start gossip protocol:', error);
            throw error;
        }
    }
    /**
     * Stop the gossip protocol
     */
    async stop() {
        if (!this.started) {
            return;
        }
        try {
            await this.node.stop();
            this.started = false;
            console.log('Gossip protocol stopped');
        }
        catch (error) {
            console.error('Failed to stop gossip protocol:', error);
            throw error;
        }
    }
    /**
     * Broadcast a message to the network
     *
     * @param topic Message topic
     * @param data Message data
     */
    async broadcast(topic, data) {
        if (!this.started) {
            throw new Error('Gossip protocol not started');
        }
        try {
            await this.node.pubsub.publish(topic, data);
        }
        catch (error) {
            console.error('Failed to broadcast message:', error);
            throw error;
        }
    }
    /**
     * Subscribe to a topic
     *
     * @param topic Topic to subscribe to
     * @param handler Message handler (receives raw Uint8Array data)
     *
     * Note: Handler should decode and parse messages as needed.
     * This can be extended to support protocol-specific message types.
     */
    subscribe(topic, handler) {
        if (!this.started) {
            throw new Error('Gossip protocol not started');
        }
        // Subscribe to the topic and register the handler
        // Extend here for protocol-specific message routing if needed
        this.node.pubsub.subscribe(topic, handler);
    }
    /**
     * Unsubscribe from a topic
     *
     * @param topic Topic to unsubscribe from
     *
     * Note: Useful for cleaning up listeners or switching protocols.
     */
    unsubscribe(topic) {
        if (!this.started) {
            throw new Error('Gossip protocol not started');
        }
        this.node.pubsub.unsubscribe(topic);
    }
    /**
     * Get connected peers
     *
     * @returns Array of peer IDs (as strings)
     *
     * Can be used for diagnostics, peer management, or protocol negotiation.
     */
    getPeers() {
        if (!this.started) {
            return [];
        }
        return Array.from(this.node.getPeers()).map((peer) => peer.toString());
    }
    /**
     * Clean up resources and stop the protocol if running.
     *
     * Can be called by integrators to ensure graceful shutdown.
     */
    cleanup() {
        if (this.started) {
            this.stop().catch(console.error);
        }
    }
}
exports.GossipProtocol = GossipProtocol;
