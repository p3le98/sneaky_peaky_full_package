# Gossip Protocol Module

This module implements a gossip protocol for synchronizing Certificate Transparency (CT) logs and other data between nodes in a decentralized network using libp2p. It provides a robust, event-driven pubsub and peer discovery system suitable for secure, distributed messaging and state synchronization.

## Main Classes & Interfaces

- **GossipProtocol**: Core class managing libp2p node lifecycle, pubsub messaging, peer discovery, and event handling.
- **GossipConfig**: Configuration interface for bootstrapping, listening addresses, DHT, and relay options.
- **Peer**: Interface describing peer metadata and sync state.

## Features
- Libp2p-based pubsub messaging (broadcast, subscribe, unsubscribe)
- Peer discovery and DHT support
- Event-driven peer connection/disconnection
- Topic-based message routing
- Pluggable for CT log sync, messaging, or other decentralized protocols

## Example Usage

```typescript
import { GossipProtocol, GossipConfig } from './gossip';
import { SparseMerkle } from '../merkle/sparse_merkle';
import { CeloCT } from '../blockchain/celo-ct';

const config: GossipConfig = {
  bootstrapNodes: [
    '/dnsaddr/bootstrap.libp2p.io/p2p/QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN'
  ],
  listenAddrs: ['/ip4/0.0.0.0/tcp/0'],
  dhtServerMode: true
};

const merkleTree = new SparseMerkle();
const celoCT = new CeloCT();
const gossip = new GossipProtocol(config, merkleTree, celoCT);

await gossip.start();

gossip.subscribe('ct-log', (data) => {
  const msg = new TextDecoder().decode(data);
  console.log('Received:', msg);
});

await gossip.broadcast('ct-log', new TextEncoder().encode('hello world'));

// ...
await gossip.stop();
```

## Integration Points
- Can be wrapped by a transport adapter (e.g., `Libp2pTransport`) to provide a drop-in replacement for existing P2P transport layers.
- Exposes event-driven API for peer and message events.
- Designed to be extended for control messages, offline sync, and protocol-specific flows.

## Extending & Customizing
- Add new topics for custom message types.
- Extend event handling for advanced peer management or protocol negotiation.
- Integrate with session management, cryptographic handshakes, or application-level logic.

## Maintainers
- Please keep docstrings and inline comments up to date.
- See `docs/PQC_SESSION_ORCHESTRATION_15-05-2025.md` for cryptographic session orchestration guidance. 