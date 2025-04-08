/**
 * Type augmentations for libp2p interfaces
 * References:
 * - RFC-0001: https://github.com/libp2p/specs/blob/master/connections/README.md
 * - RFC-0002: https://github.com/libp2p/specs/blob/master/stream-muxing/README.md
 */

import type { PeerId } from '@libp2p/interface-peer-id';
import type { Stream, Connection, Timeline, Metadata } from '@libp2p/interface-connection';
import type { StreamMuxerFactory, StreamMuxer, StreamMuxerInit } from '@libp2p/interface-stream-muxer';
import type { Metrics } from '@libp2p/interface-metrics';
import type { Uint8ArrayList } from 'uint8arraylist';
import type { DualKadDHT } from '@libp2p/kad-dht';

// Common types
type ConnectionStatus = 'OPEN' | 'CLOSING' | 'CLOSED';
type StreamStatus = 'open' | 'closing' | 'closed';
type Direction = 'inbound' | 'outbound';

declare module '@libp2p/interface-connection' {
  /**
   * Extended statistics for connection monitoring
   */
  interface ConnectionStat extends Metrics {
    timeline: Timeline;
    status: ConnectionStatus;
    direction: Direction;
    multiplexer?: string;
    encryption?: string;
  }

  /**
   * Registry for managing active streams
   */
  interface StreamRegistry {
    streams: Map<string, Stream>;
    addStream(id: string, stream: Stream): void;
    removeStream(id: string): void;
    getStream(id: string): Stream | undefined;
    getAllStreams(): Stream[];
  }

  /**
   * Augmented Connection interface with required properties
   */
  interface Connection {
    stat: ConnectionStat;
    metadata: Map<string, Metadata>;
    registry: StreamRegistry;
    addStream(stream: Stream): void;
    removeStream(stream: Stream): void;
  }

  /**
   * Augmented Stream interface with required properties
   */
  interface Stream {
    id: string;
    stat: ConnectionStat;
    connection: Connection;
    timeline: Timeline;
    status: StreamStatus;
    readStatus: 'ready' | 'flowing' | 'paused' | 'ended';
    writeStatus: 'ready' | 'writing' | 'ended';
    direction: Direction;
    source: AsyncIterable<Uint8ArrayList>;
    sink: (source: AsyncIterable<Uint8ArrayList>) => Promise<void>;
    reset(): void;
  }
}

declare module '@libp2p/interface-stream-muxer' {
  interface StreamMuxerInit {
    onIncomingStream?: (stream: Stream) => void;
    onStreamEnd?: (stream: Stream) => void;
    onStreamReset?: (stream: Stream) => void;
    onStreamError?: (stream: Stream, err: Error) => void;
  }

  interface StreamMuxerFactory {
    protocol: string;
    createStreamMuxer(init?: StreamMuxerInit): StreamMuxer;
  }

  interface StreamMuxer {
    protocol: string;
    streams: Stream[];
    newStream(name?: string): Promise<Stream>;
    closeStream(id: string): Promise<void>;
    close(): Promise<void>;
  }
}

declare module '@libp2p/interface-components' {
  interface Components {
    metrics?: Metrics;
    registrar: {
      handle(protocol: string, handler: (data: { connection: Connection; stream: Stream }) => void): Promise<void>;
    };
  }
}

declare module '@libp2p/kad-dht' {
  interface KadDHTComponents {
    metrics?: Metrics;
    registrar: {
      handle(protocol: string, handler: (data: { connection: Connection; stream: Stream }) => void): Promise<void>;
    };
  }

  interface KadDHTInit {
    protocolPrefix?: string;
    maxInboundStreams?: number;
    maxOutboundStreams?: number;
    clientMode?: boolean;
  }

  export function kadDHT(init: KadDHTInit): (components: KadDHTComponents) => DualKadDHT;
}

declare module '@sneaky-peaky/decentralized-ct' {
  interface KeyStoreOptions {
    verified: boolean;
    timestamp: number;
    qrVerified: boolean;
  }

  interface KeyStore {
    storePeerKey(peerId: string, publicKey: Uint8Array, options: KeyStoreOptions): Promise<void>;
  }
}

// Type assertions for compatibility
export type WrappedStream = Stream & {
  id: string;
  stat: {
    timeline: Timeline;
    status: ConnectionStatus;
    direction: Direction;
  };
  connection: Connection & {
    metadata: Map<string, Metadata>;
  };
  timeline: Timeline;
  status: StreamStatus;
  readStatus: 'ready' | 'flowing' | 'paused' | 'ended';
  writeStatus: 'ready' | 'writing' | 'ended';
  direction: Direction;
  source: AsyncIterable<Uint8ArrayList>;
  sink: (source: AsyncIterable<Uint8ArrayList>) => Promise<void>;
};

export type WrappedStreamMuxer = StreamMuxer & {
  protocol: string;
  streams: Map<string, WrappedStream>;
  newStream(name?: string): Promise<WrappedStream>;
  closeStream(id: string): Promise<void>;
  close(): Promise<void>;
}; 