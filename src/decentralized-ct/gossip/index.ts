import { createLibp2p } from 'libp2p';
import { noise } from '@libp2p/noise';
import { mplex } from '@libp2p/mplex';
import { tcp } from '@libp2p/tcp';
import { bootstrap } from '@libp2p/bootstrap';
import { kadDHT } from '@libp2p/kad-dht';
import { EventEmitter } from 'events';
import type { Libp2p } from 'libp2p';

/**
 * GossipService class handles peer-to-peer communication and message propagation
 * using the libp2p networking stack.
 */
export class GossipService extends EventEmitter {
  private node: Libp2p | null = null;
  private topic = '/ct/v1/log';

  /**
   * Initialize the gossip service
   * @param bootstrapList - List of bootstrap nodes
   */
  async initialize(bootstrapList: string[]): Promise<void> {
    this.node = await createLibp2p({
      addresses: {
        listen: ['/ip4/0.0.0.0/tcp/0']
      },
      transports: [tcp()],
      streamMuxers: [mplex()],
      connectionEncryption: [noise()],
      peerDiscovery: [
        bootstrap({
          list: bootstrapList
        })
      ],
      dht: kadDHT(),
      relay: {
        enabled: true,
        hop: {
          enabled: true
        }
      }
    });

    await this.node.start();

    this.node.pubsub.subscribe(this.topic);

    this.node.pubsub.addEventListener('message', (evt) => {
      if (evt.detail.topic === this.topic) {
        this.emit('message', evt.detail.data);
      }
    });

    this.node.addEventListener('peer:discovery', (evt) => {
      this.emit('peer:discovered', evt.detail.id.toString());
    });
  }

  /**
   * Broadcast a message to the network
   * @param message - Message to broadcast
   */
  async broadcast(message: Uint8Array): Promise<void> {
    if (!this.node) {
      throw new Error('Gossip service not initialized');
    }
    await this.node.pubsub.publish(this.topic, message);
  }

  /**
   * Get the list of connected peers
   * @returns Array of peer IDs
   */
  getPeers(): string[] {
    if (!this.node) {
      throw new Error('Gossip service not initialized');
    }
    return Array.from(this.node.getPeers()).map(peer => peer.toString());
  }

  /**
   * Stop the gossip service
   */
  async stop(): Promise<void> {
    if (this.node) {
      await this.node.stop();
      this.node = null;
    }
  }
} 