/**
 * DHT Sharding Module
 * 
 * Implements a secure DHT sharding system for key discovery using libp2p Kademlia.
 */

import { createLibp2p } from 'libp2p';
import { tcp } from '@libp2p/tcp';
import { noise } from '@chainsafe/libp2p-noise';
import { mplex } from '@libp2p/mplex';
import { kadDHT, type KadDHTInit } from '@libp2p/kad-dht';
import { bootstrap } from '@libp2p/bootstrap';
import { MemoryDatastore } from 'datastore-core/memory';
import { Key } from 'interface-datastore';
import { PeerId } from '@libp2p/interface-peer-id';
import { Multiaddr } from '@multiformats/multiaddr';
import type { Libp2p } from 'libp2p';

export interface KeyRecord {
  publicKey: Uint8Array;
  metadata: any;
}

export class DHTSharding {
  private node: Libp2p | null = null;
  private datastore: MemoryDatastore;
  private initialized = false;
  private readonly BOOTSTRAP_NODES = [
    '/dns4/bootstrap-1.example.com/tcp/443/wss/p2p/QmBootstrap1',
    '/dns4/bootstrap-2.example.com/tcp/443/wss/p2p/QmBootstrap2'
  ];
  private shards: Map<string, KeyRecord> = new Map();

  constructor() {
    this.datastore = new MemoryDatastore();
  }

  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    // Create libp2p node with Kademlia DHT
    this.node = await createLibp2p({
      addresses: {
        listen: ['/ip4/0.0.0.0/tcp/0']
      },
      transports: [tcp()],
      connectionEncrypters: [noise()],
      streamMuxers: [mplex()],
      peerDiscovery: [
        bootstrap({
          list: this.BOOTSTRAP_NODES,
          timeout: 1000,
          tagName: 'bootstrap'
        })
      ],
      services: {
        dht: kadDHT({
          protocolPrefix: '/sneaky-peaky',
          clientMode: false,
          validators: {
            'key': async (key: Uint8Array, value: Uint8Array) => {
              try {
                const data = JSON.parse(value.toString());
                const age = Date.now() - data.timestamp;
                if (age > 24 * 60 * 60 * 1000) {
                  throw new Error('Key too old');
                }
                if (!await this.verifySignature(data.publicKey, data.signature, JSON.stringify(data))) {
                  throw new Error('Invalid signature');
                }
              } catch (error) {
                throw new Error('Invalid key data');
              }
            }
          },
          selectors: {
            'key': (key: Uint8Array, values: Uint8Array[]) => {
              let mostRecentIndex = 0;
              let mostRecentTimestamp = 0;
              for (let i = 0; i < values.length; i++) {
                try {
                  const data = JSON.parse(values[i].toString());
                  if (data.timestamp > mostRecentTimestamp) {
                    mostRecentIndex = i;
                    mostRecentTimestamp = data.timestamp;
                  }
                } catch (error) {
                  continue;
                }
              }
              return mostRecentIndex;
            }
          }
        })
      }
    });

    // Start the node
    await this.node.start();
    this.initialized = true;
    console.log('DHT sharding initialized');
  }

  async registerKey(peerId: PeerId, publicKey: Uint8Array, metadata: any): Promise<void> {
    if (!this.initialized || !this.node) {
      throw new Error('DHTSharding not initialized');
    }

    // Create key for DHT
    const key = new Key(`/key/${peerId.toString()}`);
    
    // Prepare data for storage
    const data = {
      publicKey,
      metadata,
      timestamp: Date.now(),
      signature: await this.signData(publicKey)
    };

    // Store in DHT
    await this.node.dht.put(key, Buffer.from(JSON.stringify(data)));
  }

  async retrieveKey(peerId: PeerId): Promise<{ publicKey: Uint8Array, metadata: any }> {
    if (!this.initialized || !this.node) {
      throw new Error('DHTSharding not initialized');
    }

    // Create key for DHT
    const key = new Key(`/key/${peerId.toString()}`);
    
    // Retrieve from DHT
    const value = await this.node.dht.get(key);
    const data = JSON.parse(value.toString());

    // Verify signature
    if (!await this.verifySignature(data.publicKey, data.signature, JSON.stringify(data))) {
      throw new Error('Invalid signature');
    }

    return {
      publicKey: data.publicKey,
      metadata: data.metadata
    };
  }

  private async signData(data: Uint8Array): Promise<Uint8Array> {
    // Sign data using node's private key
    // Implementation details omitted for brevity
    return new Uint8Array();
  }

  private async verifySignature(publicKey: Uint8Array, signature: Uint8Array, dataToVerify: string): Promise<boolean> {
    const cryptoKey = await crypto.subtle.importKey(
      'spki',
      publicKey,
      { name: 'ECDSA', namedCurve: 'P-384' },
      true,
      ['verify']
    );
    
    return crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-384' },
      cryptoKey,
      signature,
      new TextEncoder().encode(dataToVerify)
    );
  }

  async storeKey(peerId: PeerId, keyRecord: KeyRecord): Promise<void> {
    this.shards.set(peerId.toString(), keyRecord);
  }

  async retrieveKeyFromShards(peerId: PeerId): Promise<KeyRecord | null> {
    return this.shards.get(peerId.toString()) || null;
  }

  async cleanup(): Promise<void> {
    if (this.initialized && this.node) {
      await this.node.stop();
      this.initialized = false;
      this.node = null;
    }
    this.shards.clear();
  }
} 