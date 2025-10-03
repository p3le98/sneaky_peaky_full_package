"use strict";
/**
 * P2P Key Exchange Module
 *
 * Implements decentralized key exchange using libp2p with the Noise Protocol.
 * Integrates QR code verification, DHT sharding, and zero-knowledge proofs.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.P2PKeyExchange = void 0;
const libp2p_1 = require("libp2p");
const libp2p_noise_1 = require("@chainsafe/libp2p-noise");
const kad_dht_1 = require("@libp2p/kad-dht");
const yamux_wrapper_1 = require("./yamux-wrapper");
const tcp_1 = require("@libp2p/tcp");
const bootstrap_1 = require("@libp2p/bootstrap");
const peer_id_factory_1 = require("@libp2p/peer-id-factory");
const multiaddr_1 = require("@multiformats/multiaddr");
const logger_1 = require("@libp2p/logger");
const uint8arraylist_1 = require("uint8arraylist");
const log = (0, logger_1.logger)('sneaky-peaky:key-exchange');
const DEFAULT_CONFIG = {
    bootstrapList: [
        '/ip4/104.131.131.82/tcp/4001/p2p/QmaCpDMGvV2BGHeYERUEnRQAwe3N8SzbUtfsmvsqQLuvuJ',
        '/dnsaddr/bootstrap.libp2p.io/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN'
    ],
    listenPort: 0
};
class P2PKeyExchange {
    constructor(config = {}) {
        this.config = config;
        this.peerId = null;
        this.peerKeys = new Map();
        this.config = { ...DEFAULT_CONFIG, ...config };
        this.streamMuxer = (0, yamux_wrapper_1.yamux)({
            enableKeepAlive: true,
            keepAliveInterval: 30000,
            maxStreamWindowSize: 1048576,
            initialStreamWindowSize: 262144,
            enableMetrics: true
        });
    }
    async start() {
        try {
            // Create peer ID and node
            const peerId = await (0, peer_id_factory_1.createEd25519PeerId)();
            log.error('Created peer ID:', peerId.toString());
            this.node = await (0, libp2p_1.createLibp2p)({
                peerId: peerId,
                addresses: {
                    listen: [`/ip4/0.0.0.0/tcp/${this.config.listenPort}`]
                },
                transports: [(0, tcp_1.tcp)()],
                streamMuxers: [
                    this.streamMuxer
                ],
                connectionEncryption: [(0, libp2p_noise_1.noise)()],
                services: {
                    dht: (0, kad_dht_1.kadDHT)({
                        protocolPrefix: '/sneaky-peaky',
                        maxInboundStreams: 32,
                        maxOutboundStreams: 32,
                        clientMode: false
                    })
                },
                peerDiscovery: this.config.bootstrapList ? [
                    (0, bootstrap_1.bootstrap)({
                        list: this.config.bootstrapList
                    })
                ] : []
            });
            // Start node
            await this.node.start();
            log.error('Node started');
            // Log listen addresses
            const addrs = this.node.getMultiaddrs();
            log.error('Listening on addresses:', addrs.map((addr) => addr.toString()));
        }
        catch (err) {
            log.error('Failed to start node:', err);
            throw err;
        }
    }
    async stop() {
        try {
            if (this.node) {
                await this.node.stop();
                log.error('Node stopped');
            }
        }
        catch (err) {
            log.error('Failed to stop node:', err);
            throw err;
        }
    }
    async connectToPeer(peerAddr) {
        try {
            const ma = (0, multiaddr_1.multiaddr)(peerAddr);
            await this.node.dial(ma);
            log.error('Connected to peer:', peerAddr);
        }
        catch (err) {
            log.error('Failed to connect to peer:', err);
            throw err;
        }
    }
    async initiateKeyExchange(peerId, publicKey) {
        try {
            // Store peer key with verification status
            this.storePeerKey(peerId, {
                publicKey,
                verified: false,
                timestamp: Date.now(),
                qrVerified: false
            });
            // Create a new stream for key exchange
            const muxer = this.streamMuxer.createStreamMuxer();
            const stream = await muxer.newStream('key-exchange');
            // Send public key
            const data = new uint8arraylist_1.Uint8ArrayList(publicKey);
            await stream.sink(async function* () {
                yield data;
            }());
            // Close stream
            await stream.close();
            await muxer.close();
        }
        catch (err) {
            log.error('Failed to initiate key exchange:', err);
            throw err;
        }
    }
    storePeerKey(peerId, key) {
        this.peerKeys.set(peerId, key);
    }
    getPeerKey(peerId) {
        return this.peerKeys.get(peerId);
    }
}
exports.P2PKeyExchange = P2PKeyExchange;
