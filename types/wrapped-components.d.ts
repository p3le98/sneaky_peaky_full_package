/**
 * Type declarations for wrapped libp2p components used in Sneaky Peaky
 * These types extend the base libp2p interfaces with additional properties
 * needed for the Yamux compatibility wrapper
 */

import type { Stream, Connection, Timeline, Metadata } from '@libp2p/interface-connection';
import type { StreamMuxer } from '@libp2p/interface-stream-muxer';
import type { Uint8ArrayList } from 'uint8arraylist';

export type ConnectionStatus = 'OPEN' | 'CLOSING' | 'CLOSED';
export type StreamStatus = 'open' | 'closing' | 'closed';
export type Direction = 'inbound' | 'outbound';

export interface StreamStats {
  timeline: {
    open: number;
    close?: number;
  };
  status: ConnectionStatus;
  direction: Direction;
  trackMultiaddrConnection?: () => void;
  trackProtocolStream?: () => void;
  registerMetric?: () => void;
  registerMetricGroup?: () => void;
}

export interface StreamState {
  readStatus: 'ready' | 'flowing' | 'paused' | 'ended';
  writeStatus: 'ready' | 'writing' | 'ended';
}

export interface SneakyStream extends Stream {
  id: string;
  stat: StreamStats;
  connection: Connection & {
    metadata: Map<string, Metadata>;
  };
  status: StreamStatus;
  direction: Direction;
  state: StreamState;
  source: AsyncIterable<Uint8ArrayList>;
  sink: (source: AsyncIterable<Uint8ArrayList>) => Promise<void>;
}

export interface SneakyStreamMuxer extends StreamMuxer {
  protocol: string;
  streams: SneakyStream[];
  newStream(name?: string): Promise<SneakyStream>;
  closeStream(id: string): Promise<void>;
  close(): Promise<void>;
}

export interface YamuxOptions {
  enableKeepAlive?: boolean;
  keepAliveInterval?: number;
  maxStreamWindowSize?: number;
  initialStreamWindowSize?: number;
  enableMetrics?: boolean;
} 