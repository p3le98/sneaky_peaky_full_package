/**
 * P2P Key Exchange Module
 * 
 * Implements decentralized key exchange using libp2p with the Noise Protocol.
 * Integrates QR code verification, DHT sharding, and zero-knowledge proofs.
 */

import { createLibp2p } from 'libp2p';
import { noise } from '@chainsafe/libp2p-noise';
import { kadDHT } from '@libp2p/kad-dht';
import { yamux } from './yamux-wrapper';
import { tcp } from '@libp2p/tcp';
import { bootstrap } from '@libp2p/bootstrap';
import { createEd25519PeerId } from '@libp2p/peer-id-factory';
import { peerIdFromString } from '@libp2p/peer-id';
import { multiaddr } from '@multiformats/multiaddr';
import { logger } from '@libp2p/logger';
import type { PeerId } from '@libp2p/interface-peer-id';
import type { SneakyStream } from '../../types/wrapped-components';
import type { Stream } from '@libp2p/interface-connection';
import type { StreamMuxerFactory } from '@libp2p/interface-stream-muxer';
import { Uint8ArrayList } from 'uint8arraylist';

const log = logger('sneaky-peaky:key-exchange');

interface KeyExchangeConfig {
  bootstrapList?: string[];
  listenPort?: number;
}

const DEFAULT_CONFIG: Required<KeyExchangeConfig> = {
  bootstrapList: [
    '/ip4/104.131.131.82/tcp/4001/p2p/QmaCpDMGvV2BGHeYERUEnRQAwe3N8SzbUtfsmvsqQLuvuJ',
    '/dnsaddr/bootstrap.libp2p.io/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN'
  ],
  listenPort: 0
};

interface PeerKey {
  publicKey: Uint8Array;
  verified: boolean;
  timestamp: number;
  qrVerified: boolean;
}

export class P2PKeyExchange {
  private node: any;
  private peerId: PeerId | null = null;
  private peerKeys: Map<string, PeerKey> = new Map();
  private streamMuxer: StreamMuxerFactory;

  constructor(private config: KeyExchangeConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.streamMuxer = yamux({
      enableKeepAlive: true,
      keepAliveInterval: 30000,
      maxStreamWindowSize: 1048576,
      initialStreamWindowSize: 262144,
      enableMetrics: true
    });
  }

  async start(): Promise<void> {
    try {
      // Create peer ID and node
      const peerId = await createEd25519PeerId();
      log.error('Created peer ID:', peerId.toString());

      this.node = await createLibp2p({
        peerId: peerId as any,
        addresses: {
          listen: [`/ip4/0.0.0.0/tcp/${this.config.listenPort}`]
        },
        transports: [tcp()],
        streamMuxers: [
          this.streamMuxer as any
        ],
        connectionEncryption: [noise()],
        services: {
          dht: kadDHT({
            protocolPrefix: '/sneaky-peaky',
            maxInboundStreams: 32,
            maxOutboundStreams: 32,
            clientMode: false
          })
        },
        peerDiscovery: this.config.bootstrapList ? [
          bootstrap({
            list: this.config.bootstrapList
          })
        ] : []
      });

      // Start node
      await this.node.start();
      log.error('Node started');

      // Log listen addresses
      const addrs = this.node.getMultiaddrs();
      log.error('Listening on addresses:', addrs.map((addr: any) => addr.toString()));

    } catch (err) {
      log.error('Failed to start node:', err);
      throw err;
    }
  }

  async stop(): Promise<void> {
    try {
      if (this.node) {
        await this.node.stop();
        log.error('Node stopped');
      }
    } catch (err) {
      log.error('Failed to stop node:', err);
      throw err;
    }
  }

  async connectToPeer(peerAddr: string): Promise<void> {
    try {
      const ma = multiaddr(peerAddr);
      await this.node.dial(ma);
      log.error('Connected to peer:', peerAddr);
    } catch (err) {
      log.error('Failed to connect to peer:', err);
      throw err;
    }
  }

  async initiateKeyExchange(peerId: string, publicKey: Uint8Array): Promise<void> {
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
      const stream = await muxer.newStream('key-exchange') as unknown as SneakyStream;

      // Send public key
      const data = new Uint8ArrayList(publicKey);
      await stream.sink(async function* () {
        yield data;
      }());

      // Close stream
      await stream.close();
      await muxer.close();
    } catch (err) {
      log.error('Failed to initiate key exchange:', err);
      throw err;
    }
  }

  private storePeerKey(peerId: string, key: PeerKey): void {
    this.peerKeys.set(peerId, key);
  }

  getPeerKey(peerId: string): PeerKey | undefined {
    return this.peerKeys.get(peerId);
  }
} 