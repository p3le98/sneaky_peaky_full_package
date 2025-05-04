import { describe, it, expect } from 'vitest';
import { Discv5 } from '@chainsafe/discv5';
import { PubSub } from '@libp2p/pubsub';
import { createLibp2p } from 'libp2p';
import { tcp } from '@libp2p/tcp';
import { noise } from '@chainsafe/libp2p-noise';
import { mplex } from '@libp2p/mplex';
import { bootstrap } from '@libp2p/bootstrap';
import { kadDHT } from '@libp2p/kad-dht';
import { multiaddr } from '@multiformats/multiaddr';

describe('P2P Networking Dependencies Test', () => {
  it('should properly import @chainsafe/discv5', () => {
    // Just testing import, not functionality since it requires network access
    expect(Discv5).toBeDefined();
    expect(typeof Discv5).toBe('function');
  });

  it('should properly import @libp2p/pubsub', () => {
    // Just testing import, not functionality since it's an abstract class
    expect(PubSub).toBeDefined();
    expect(typeof PubSub).toBe('function');
  });

  it('should properly import and use libp2p core components', async () => {
    // Create a minimal libp2p node configuration
    const node = await createLibp2p({
      addresses: {
        listen: ['/ip4/127.0.0.1/tcp/0']
      },
      transports: [tcp()],
      connectionEncryption: [noise()],
      streamMuxers: [mplex()],
      services: {
        dht: kadDHT()
      },
      peerDiscovery: [
        bootstrap({
          list: [
            '/dnsaddr/bootstrap.libp2p.io/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN'
          ]
        })
      ]
    });

    // Just testing that the node was created successfully
    expect(node).toBeDefined();
    expect(typeof node.start).toBe('function');
    expect(typeof node.stop).toBe('function');
    
    // Clean up
    await node.stop();
  });

  it('should properly import and use @multiformats/multiaddr', () => {
    const addr = multiaddr('/ip4/127.0.0.1/tcp/8080');
    expect(addr).toBeDefined();
    
    // Test basic operations
    expect(addr.toString()).toBe('/ip4/127.0.0.1/tcp/8080');
    expect(addr.protos()[0].name).toBe('ip4');
    expect(addr.protos()[1].name).toBe('tcp');
    
    // Test address manipulation
    const withP2p = addr.encapsulate('/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN');
    expect(withP2p.toString()).toBe('/ip4/127.0.0.1/tcp/8080/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN');
  });
}); 