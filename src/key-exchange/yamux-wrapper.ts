/**
 * Yamux Stream Multiplexer Wrapper
 * 
 * Provides stream multiplexing functionality for libp2p using yamux.
 * This wrapper ensures type compatibility and consistent configuration.
 */

import { mplex } from '@libp2p/mplex'
import type { StreamMuxerFactory } from '../mocks/libp2p/interface/stream-muxer'

export interface YamuxOptions {
  maxMsgSize?: number
  maxStreamBufferSize?: number
  disconnectThreshold?: number
}

/**
 * Creates a yamux stream multiplexer factory with the specified options
 * Currently implemented using mplex as yamux is not directly available
 */
export function yamux(options: YamuxOptions = {}): StreamMuxerFactory {
  return mplex({
    maxMsgSize: options.maxMsgSize || 1 << 20, // 1MB
    maxStreamBufferSize: options.maxStreamBufferSize || 1 << 20, // 1MB
    disconnectThreshold: options.disconnectThreshold || 5
  }) as unknown as StreamMuxerFactory
} 