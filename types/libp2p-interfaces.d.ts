// Type declarations for libp2p interfaces
// This file provides type definitions for various libp2p components and modules

// Components module defines the core building blocks of a libp2p node
declare module '@libp2p/interface/components' {
  // Import necessary types from other modules
  import type { PeerId } from '@libp2p/interface/peer-id';
  import type { Registrar } from '@libp2p/interface/registrar';
  import type { ConnectionManager } from '@libp2p/interface/connection-manager';
  import type { AddressManager } from '@libp2p/interface/address-manager';
  import type { PeerStore } from '@libp2p/interface/peer-store';
  import type { Datastore } from 'interface-datastore';
  import type { EventEmitter } from '@libp2p/interface/events';

  // Components interface represents the core services and managers of a libp2p node
  export interface Components {
    peerId: PeerId;                    // Unique identifier for the node
    registrar: Registrar;              // Handles protocol registration
    connectionManager: ConnectionManager; // Manages peer connections
    addressManager: AddressManager;    // Manages node addresses
    peerStore: PeerStore;              // Stores peer information
    datastore: Datastore;              // Persistent storage
    events: EventEmitter;              // Event handling
    services: Record<string, any>;     // Additional services
  }
}

// Registrar module handles protocol registration and stream handling
declare module '@libp2p/interface/registrar' {
  import type { Connection } from '@libp2p/interface/connection';
  import type { Stream } from '@libp2p/interface/connection';
  import type { Protocol } from '@libp2p/interface/connection';

  // StreamHandler defines the function signature for handling incoming streams
  export interface StreamHandler {
    (data: { stream: Stream; connection: Connection; protocol: Protocol }): Promise<void>;
  }

  // Registrar interface defines methods for protocol registration
  export interface Registrar {
    handle(protocol: string, handler: StreamHandler): Promise<void>;
  }
}

// ConnectionManager module manages peer connections
declare module '@libp2p/interface/connection-manager' {
  import type { Connection } from '@libp2p/interface/connection';
  
  export interface ConnectionManager {
    connections: Set<Connection>;  // Set of active connections
  }
}

// AddressManager module handles node addresses
declare module '@libp2p/interface/address-manager' {
  import type { Multiaddr } from '@multiformats/multiaddr';

  export interface AddressManager {
    getListenAddrs(): Multiaddr[];  // Returns listening addresses
  }
}

// PeerStore module manages peer information
declare module '@libp2p/interface/peer-store' {
  import type { PeerId } from '@libp2p/interface/peer-id';
  import type { Multiaddr } from '@multiformats/multiaddr';

  export interface PeerStore {
    addressBook: {
      add(peerId: PeerId, addrs: Multiaddr[]): Promise<void>;  // Adds peer addresses
    };
  }
}

// Events module provides event handling capabilities
declare module '@libp2p/interface/events' {
  export interface EventEmitter {
    on(event: string, handler: (...args: any[]) => void): void;  // Register event handler
    emit(event: string, ...args: any[]): void;                   // Emit event
  }
}

// Errors module defines custom error types
declare module '@libp2p/interface/errors' {
  export class InvalidParametersError extends Error {
    constructor(message: string);
    code: string;  // Error code for identification
  }
}

// Connection module defines stream and connection types
declare module '@libp2p/interface/connection' {
  import type { Source, Sink } from 'it-stream-types';
  import type { Uint8ArrayList } from 'uint8arraylist';

  // Stream interface defines the data flow capabilities
  export interface Stream {
    source: Source<Uint8ArrayList>;  // Source of data
    sink: Sink<Uint8ArrayList>;      // Destination for data
    reset: () => void;               // Reset the stream
    close: () => void;               // Close the stream
  }

  // Connection interface represents a peer connection
  export interface Connection {
    id: string;          // Connection identifier
    remoteAddr: string;  // Remote address
    remotePeer: string;  // Remote peer identifier
  }

  export type Protocol = string;  // Protocol identifier
}

// Main libp2p module definition
declare module 'libp2p' {
  import type { PeerId } from '@libp2p/interface/peer-id';
  import type { Stream, Connection } from '@libp2p/interface/connection';
  import type { Registrar } from '@libp2p/interface/registrar';
  import type { DualKadDHT } from '@libp2p/kad-dht';
  import type { Components } from '@libp2p/interface/components';
  import type { Multiaddr } from '@multiformats/multiaddr';

  // Libp2p interface defines the main node functionality
  export interface Libp2p {
    peerId: PeerId;  // Node identifier
    services: {
      dht?: DualKadDHT;  // Optional DHT service
    };
    handle(protocol: string, handler: (data: { stream: Stream; connection: Connection; protocol: string }) => Promise<void>): Promise<void>;  // Handle protocols
    start(): Promise<void>;  // Start the node
    stop(): Promise<void>;   // Stop the node
    getMultiaddrs(): Multiaddr[];  // Get node addresses
  }

  // Libp2pOptions interface defines configuration options
  export interface Libp2pOptions {
    transports: any[];              // Transport protocols
    streamMuxers: any[];           // Stream multiplexers
    connectionEncryption: any[];   // Encryption methods
    peerDiscovery: any[];          // Peer discovery methods
    services: {
      dht: (components: Components) => DualKadDHT;  // DHT service factory
    };
  }

  // Factory function to create a libp2p node
  export function createLibp2p(options: Libp2pOptions): Promise<Libp2p>;
}

// Re-export libp2p types for backward compatibility
declare module '@libp2p/interface-libp2p' {
  export * from 'libp2p';
} 