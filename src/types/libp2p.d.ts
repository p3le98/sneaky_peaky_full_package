import type { Libp2p, Libp2pOptions } from '@libp2p/interface-libp2p';

declare module '@libp2p/interface-libp2p' {
  import type { Multiaddr } from '@multiformats/multiaddr';
  import type { Uint8ArrayList } from 'uint8arraylist';
  
  export interface Stream {
    source: AsyncIterable<Uint8ArrayList>;
    sink: Sink<Uint8ArrayList>;
    reset: () => void;
  }

  export type Sink<T> = (source: Source<T>) => Promise<void>;
  export type Source<T> = AsyncIterable<T>;

  export interface Connection {
    remotePeer: string;
  }

  export interface StreamMuxerFactory {
    protocol: string;
  }

  export interface Components {
    services: {
      dht?: any;
    };
  }

  export interface StreamHandler {
    (params: { stream: Stream; connection: Connection; protocol: string }): Promise<void>;
  }

  export interface Libp2p {
    peerId: {
      toString(): string;
    };
    start(): Promise<void>;
    stop(): Promise<void>;
    handle(protocol: string, handler: StreamHandler): Promise<void>;
    getMultiaddrs(): Multiaddr[];
    services: {
      dht?: any;
      pubsub?: {
        publish(topic: string, data: Uint8Array): Promise<void>;
        subscribe(topic: string): Promise<void>;
        addEventListener(event: string, handler: (event: CustomEvent) => void): void;
      };
    };
  }

  export interface Libp2pOptions {
    transports: any[];
    streamMuxers: any[];
    connectionEncrypters: any[];
    peerDiscovery?: any[];
    services?: {
      dht?: any;
      pubsub?: any;
    };
  }
}

declare module 'libp2p' {
  import type { Libp2p, Libp2pOptions } from '@libp2p/interface-libp2p';
  export { Libp2p };
  export function createLibp2p(options?: Partial<Libp2pOptions>): Promise<Libp2p>;
}

declare module '@chainsafe/libp2p-noise' {
  export function noise(): any;
}

declare module '@libp2p/mplex' {
  export function mplex(): any;
}

declare module '@libp2p/kad-dht' {
  export function kadDHT(options: any): any;
}

declare module 'it-pipe' {
  import type { Source, Sink } from '@libp2p/interface-libp2p';
  
  export function pipe<T>(
    source: Source<T>,
    sink: Sink<T>
  ): Promise<void>;
} 