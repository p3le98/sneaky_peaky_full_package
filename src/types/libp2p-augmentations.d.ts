/**
 * Type augmentations for libp2p interfaces
 * References:
 * - RFC-0001: https://github.com/libp2p/specs/blob/master/connections/README.md
 * - RFC-0002: https://github.com/libp2p/specs/blob/master/stream-muxing/README.md
 */

import type { PeerId } from '@libp2p/interface-peer-id'
import type { Stream, Connection, Timeline, Metadata } from '@libp2p/interface-connection'
import type { StreamMuxerFactory as BaseStreamMuxerFactory } from '@libp2p/interface-stream-muxer'
import type { Metrics } from '@libp2p/interface-metrics'
import type { Uint8ArrayList } from 'uint8arraylist'
import type { DualKadDHT } from '@libp2p/kad-dht'
import type { Libp2p } from '@libp2p/interface-libp2p'
import type { StreamHandler, StreamHandlerOptions } from '@libp2p/interface-registrar'
import type { Components } from '@libp2p/interface-components'
import type { Multiaddr } from '@multiformats/multiaddr'
import type { PeerInfo } from '@libp2p/interface-peer-info'
import type { RoutingTable } from '@libp2p/interface-routing-table'
import type { Providers } from '@libp2p/interface-providers'
import type { PeerStore } from '@libp2p/interface-peer-store'
import type { ConnectionEncrypter } from '@libp2p/interface-connection-encrypter'
import type { ConnectionManager } from '@libp2p/interface-connection-manager'
import type { TransportManager } from '@libp2p/interface-transport-manager'
import type { Counter, CounterOptions, Gauge, GaugeOptions, Histogram, HistogramOptions, Registry, Summary, SummaryOptions } from '@libp2p/interface-metrics'

// Common types
export type ConnectionStatus = 'open' | 'closing' | 'closed'
export type StreamStatus = 'open' | 'closing' | 'closed'
export type Direction = 'inbound' | 'outbound'

export interface Components {
  readonly peerId: PeerId
  readonly metrics?: Metrics
  readonly registrar: StreamHandler
  readonly connectionManager: ConnectionManager
  readonly transportManager: TransportManager
  readonly streamMuxer: StreamMuxerFactory
  readonly connectionEncryption: ConnectionEncrypter
  readonly peerStore: PeerStore
  readonly dht?: DualKadDHT
}

export interface StreamMuxerFactory extends BaseStreamMuxerFactory {
  readonly protocol: string
  createStreamMuxer(init?: StreamMuxerInit): StreamMuxer
}

declare module '@libp2p/interface-connection' {
  /**
   * Extended statistics for connection monitoring
   */
  interface ConnectionStat extends Metrics {
    timeline: Timeline
    status: ConnectionStatus
    direction: Direction
    multiplexer?: string
    encryption?: string
    remoteAddr: Multiaddr
    remotePeer: PeerId
    streams: Stream[]
    tags: string[]
    metadata: Metadata
    transient: boolean
  }

  /**
   * Registry for managing active streams
   */
  interface StreamRegistry {
    streams: Stream[]
    addStream(stream: Stream): void
    removeStream(id: string): void
    getStream(id: string): Stream | undefined
  }

  /**
   * Augmented Connection interface with required properties
   */
  interface Connection {
    readonly status: ConnectionStatus
    readonly timeline: Timeline
    readonly direction: Direction
    readonly multiplexer?: string
    readonly encryption?: string
    readonly remoteAddr: Multiaddr
    readonly remotePeer: PeerId
    readonly stat: ConnectionStat
    readonly streams: Stream[]
    readonly tags: string[]
    readonly metadata: Metadata
    readonly transient: boolean
    close(): Promise<void>
    abort(err: Error): void
    newStream(protocols: string | string[]): Promise<Stream>
    addStream(stream: Stream): void
    removeStream(id: string): void
  }

  /**
   * Augmented Stream interface with required properties
   */
  interface Stream {
    readonly id: string
    readonly protocol?: string
    readonly stat: StreamStat
    readonly timeline: Timeline
    readonly direction: Direction
    readonly status: StreamStatus
    readonly metadata: Metadata
    readonly tags: string[]
    readonly source: AsyncIterable<Uint8ArrayList>
    readonly sink: (source: AsyncIterable<Uint8ArrayList>) => Promise<void>
    readonly connection: Connection
    reset(): void
    close(): Promise<void>
    abort(err: Error): void
  }
}

declare module '@libp2p/interface-stream-muxer' {
  interface StreamMuxerInit {
    readonly direction: Direction
    readonly onIncomingStream?: (stream: Stream) => void
    readonly onStreamEnd?: (stream: Stream) => void
    readonly onStreamError?: (err: Error) => void
    readonly onStreamClose?: (stream: Stream) => void
    readonly onStreamReset?: (stream: Stream) => void
    readonly onStreamAbort?: (stream: Stream) => void
    readonly onStreamData?: (stream: Stream, data: Uint8ArrayList) => void
  }

  interface StreamMuxerFactory {
    readonly protocol: string
    createStreamMuxer(init?: StreamMuxerInit): StreamMuxer
  }

  interface StreamMuxer {
    readonly source: AsyncIterable<Uint8ArrayList>
    readonly sink: (source: AsyncIterable<Uint8ArrayList>) => Promise<void>
    readonly protocol: string
    readonly direction: Direction
    readonly timeline: Timeline
    readonly stat: StreamMuxerStat
    readonly streams: Stream[]
    readonly status: StreamStatus
    readonly metadata: Metadata
    readonly tags: string[]
    newStream(protocol?: string): Stream
    close(): Promise<void>
    abort(err: Error): void
  }
}

declare module '@libp2p/interface-components' {
  interface Components {
    readonly peerId: PeerId
    readonly metrics?: Metrics
    readonly registrar: StreamHandler
    readonly connectionManager: ConnectionManager
    readonly transportManager: TransportManager
    readonly streamMuxer: StreamMuxerFactory
    readonly connectionEncryption: ConnectionEncrypter
    readonly peerStore: PeerStore
    readonly dht?: DualKadDHT
  }
}

declare module '@libp2p/interface-metrics' {
  interface Metrics {
    readonly enabled: boolean
    readonly global: boolean
    readonly prefix: string
    readonly registry: Registry
    readonly counter: (name: string, options?: CounterOptions) => Counter
    readonly gauge: (name: string, options?: GaugeOptions) => Gauge
    readonly histogram: (name: string, options?: HistogramOptions) => Histogram
    readonly summary: (name: string, options?: SummaryOptions) => Summary
  }
}

declare module '@libp2p/kad-dht' {
  interface DualKadDHT {
    readonly protocol: string
    readonly routingTable: RoutingTable
    readonly providers: Providers
    readonly peerStore: PeerStore
    readonly metrics?: Metrics
    readonly started: boolean
    start(): Promise<void>
    stop(): Promise<void>
    put(key: Uint8Array, value: Uint8Array): Promise<void>
    get(key: Uint8Array): Promise<Uint8Array | undefined>
    findPeer(peerId: PeerId): Promise<PeerInfo>
    findProviders(key: Uint8Array): AsyncIterable<PeerInfo>
    provide(key: Uint8Array): Promise<void>
    getClosestPeers(key: Uint8Array): AsyncIterable<PeerInfo>
    refreshRoutingTable(): Promise<void>
  }

  interface KadDHTComponents {
    metrics?: Metrics
    registrar: {
      handle(protocol: string, handler: StreamHandler, options?: StreamHandlerOptions): Promise<void>
    }
  }

  interface KadDHTInit {
    protocolPrefix?: string
    maxInboundStreams?: number
    maxOutboundStreams?: number
    clientMode?: boolean
  }

  export function kadDHT(init: KadDHTInit): (components: KadDHTComponents) => DualKadDHT
}

// Type assertions for compatibility
export type WrappedStream = Stream
export type WrappedStreamMuxer = StreamMuxer
export type Libp2pNode = Libp2p<{ dht: DualKadDHT }> & {
  readonly peerId: PeerId
  readonly services: {
    dht: DualKadDHT
  }
}

declare module '@libp2p/interface/peer-id' {
  export interface PeerId {
    toString(): string;
  }
}

declare module '@libp2p/interface/connection' {
  export interface Stream {
    source: AsyncIterable<Uint8ArrayList>;
    sink: (source: AsyncIterable<Uint8ArrayList>) => Promise<void>;
    reset: () => void;
  }

  export interface Connection {
    remotePeer: string;
  }
}

declare module '@libp2p/interface/stream-muxer' {
  export interface StreamMuxerFactory {
    protocol: string;
  }
}

declare module '@libp2p/interface/components' {
  export interface Components {
    services: {
      dht?: any;
    };
  }
}

declare module '@libp2p/interface/registrar' {
  export interface StreamHandler {
    (params: { stream: Stream; connection: Connection; protocol: string }): Promise<void>;
  }
}

declare module '@libp2p/webrtc-star' {
  export function webRTC(): any;
}

export interface WrappedStream extends Stream {
  source: AsyncIterable<Uint8Array>;
  sink: (source: AsyncIterable<Uint8Array>) => Promise<void>;
}

export interface DualKadDHT {
  put(key: Uint8Array, value: Uint8Array): Promise<void>;
  get(key: Uint8Array): Promise<Uint8Array | null>;
} 