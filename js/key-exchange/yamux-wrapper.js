"use strict";
/**
 * Yamux Stream Multiplexer Wrapper
 * Provides a minimal compatibility layer between @chainsafe/libp2p-yamux and libp2p
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.yamux = void 0;
const libp2p_yamux_1 = require("@chainsafe/libp2p-yamux");
const logger_1 = require("@libp2p/logger");
const log = (0, logger_1.logger)('sneaky-peaky:yamux');
const DEFAULT_CONFIG = {
    enableKeepAlive: true,
    keepAliveInterval: 30000,
    maxStreamWindowSize: 1048576,
    initialStreamWindowSize: 262144,
    enableMetrics: true
};
/**
 * Creates a Yamux stream multiplexer factory with basic compatibility
 */
function yamux(config = {}) {
    const finalConfig = { ...DEFAULT_CONFIG, ...config };
    const baseFactory = (0, libp2p_yamux_1.yamux)(finalConfig)();
    return {
        protocol: '/yamux/1.0.0',
        createStreamMuxer: (init) => {
            // Create base muxer
            const muxer = baseFactory.createStreamMuxer(init);
            // Cast to access internal properties
            const enhancedMuxer = muxer;
            // Add required properties
            if (!enhancedMuxer.streams) {
                enhancedMuxer.streams = [];
            }
            if (!enhancedMuxer.protocol) {
                enhancedMuxer.protocol = '/yamux/1.0.0';
            }
            // Wrap stream creation
            const originalNewStream = enhancedMuxer.newStream.bind(enhancedMuxer);
            enhancedMuxer.newStream = async (name) => {
                try {
                    const stream = await originalNewStream(name);
                    const enhanced = enhanceStream(stream);
                    enhancedMuxer.streams.push(enhanced);
                    return enhanced;
                }
                catch (err) {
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
                }
                catch (err) {
                    log.error('Failed to close muxer:', err);
                    throw err;
                }
            };
            return enhancedMuxer;
        }
    };
}
exports.yamux = yamux;
/**
 * Adds minimal required properties to a stream
 */
function enhanceStream(stream) {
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
