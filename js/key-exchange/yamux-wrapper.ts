/**
 * Yamux Stream Multiplexer Wrapper
 * Provides a minimal compatibility layer between @chainsafe/libp2p-yamux and libp2p
 */

import { yamux as createYamux } from '@chainsafe/libp2p-yamux';
import type { StreamMuxerFactory, StreamMuxer, StreamMuxerInit } from '@libp2p/interface-stream-muxer';
import type { Stream } from '@libp2p/interface-connection';
import { logger } from '@libp2p/logger';
import type { SneakyStream, SneakyStreamMuxer, YamuxOptions } from '../../types/wrapped-components';

const log = logger('sneaky-peaky:yamux');

const DEFAULT_CONFIG: Required<YamuxOptions> = {
  enableKeepAlive: true,
  keepAliveInterval: 30000,
  maxStreamWindowSize: 1048576,
  initialStreamWindowSize: 262144,
  enableMetrics: true
};

/**
 * Creates a Yamux stream multiplexer factory with basic compatibility
 */
export function yamux(config: YamuxOptions = {}): StreamMuxerFactory {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };
  const baseFactory = createYamux(finalConfig)();

  return {
    protocol: '/yamux/1.0.0',
    createStreamMuxer: (init?: StreamMuxerInit): StreamMuxer => {
      // Create base muxer
      const muxer = baseFactory.createStreamMuxer(init);
      
      // Cast to access internal properties
      const enhancedMuxer = muxer as unknown as SneakyStreamMuxer;
      
      // Add required properties
      if (!enhancedMuxer.streams) {
        enhancedMuxer.streams = [];
      }
      
      if (!enhancedMuxer.protocol) {
        enhancedMuxer.protocol = '/yamux/1.0.0';
      }

      // Wrap stream creation
      const originalNewStream = enhancedMuxer.newStream.bind(enhancedMuxer);
      enhancedMuxer.newStream = async (name?: string) => {
        try {
          const stream = await originalNewStream(name);
          const enhanced = enhanceStream(stream as unknown as SneakyStream);
          enhancedMuxer.streams.push(enhanced);
          return enhanced;
        } catch (err) {
          log.error('Failed to create stream:', err);
          throw err;
        }
      };

      // Wrap close
      const originalClose = enhancedMuxer.close?.bind(enhancedMuxer);
      enhancedMuxer.close = async () => {
        try {
          for (const stream of enhancedMuxer.streams) {
            await stream.close?.();
          }
          enhancedMuxer.streams = [];
          if (originalClose) {
            await originalClose();
          }
        } catch (err) {
          log.error('Failed to close muxer:', err);
          throw err;
        }
      };

      return enhancedMuxer as unknown as StreamMuxer;
    }
  };
}

/**
 * Adds minimal required properties to a stream
 */
function enhanceStream(stream: SneakyStream): SneakyStream {
  if (!stream.id) {
    stream.id = Math.random().toString(36).substring(2, 15);
  }

  if (!stream.status) {
    stream.status = 'open';
  }

  if (!stream.timeline) {
    stream.timeline = {
      open: Date.now()
    };
  }

  if (!stream.close) {
    stream.close = async () => {
      stream.status = 'closed';
      stream.timeline.close = Date.now();
    };
  }

  return stream;
} 