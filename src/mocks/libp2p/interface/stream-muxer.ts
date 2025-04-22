/**
 * Mock implementation of @libp2p/interface/stream-muxer
 */

import type { Duplex } from 'stream'

export interface AbortOptions {
  signal?: AbortSignal
}

export interface StreamMuxerInit {
  /**
   * Called when a new inbound stream is created by the remote
   */
  onIncomingStream?: (stream: Duplex) => void
  
  /**
   * Called when the muxer has closed or when the stream closes due to an error
   */
  onStreamEnd?: (stream: Duplex) => void
}

export interface CreateStreamOptions extends AbortOptions {}

export interface StreamMuxer {
  /**
   * Create a new stream
   */
  newStream: (options?: CreateStreamOptions) => Promise<Duplex>
  
  /**
   * Close the muxer
   */
  close: () => Promise<void>
}

export interface StreamMuxerFactory {
  /**
   * The protocol that this multiplexer uses
   */
  protocol: string
  
  /**
   * A factory function that creates a stream muxer
   */
  createStreamMuxer: (init?: StreamMuxerInit) => StreamMuxer
}

// Just export the types, not as values
export default {}; 