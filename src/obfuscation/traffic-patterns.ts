import { randomBytes } from 'crypto';

export enum TrafficPattern {
    ZOOM_VIDEO,
    HTTPS_BROWSING,
    STREAMING_MEDIA,
    VOIP_CALL
}

interface PatternConfig {
    minChunkSize: number;
    maxChunkSize: number;
    avgChunksPerSecond: number;
    jitterMs: number;
    paddingStrategy: (size: number) => number;
}

export class TrafficPatternGenerator {
    private static readonly PATTERNS: Record<TrafficPattern, PatternConfig> = {
        [TrafficPattern.ZOOM_VIDEO]: {
            minChunkSize: 800,
            maxChunkSize: 1200,
            avgChunksPerSecond: 30,
            jitterMs: 5,
            paddingStrategy: (size: number) => Math.min(32, randomBytes(1)[0]) // RFC 9380 compliant
        },
        [TrafficPattern.HTTPS_BROWSING]: {
            minChunkSize: 100,
            maxChunkSize: 1400,
            avgChunksPerSecond: 10,
            jitterMs: 20,
            paddingStrategy: (size: number) => size % 16 === 0 ? 0 : 16 - (size % 16) // TLS padding
        },
        [TrafficPattern.STREAMING_MEDIA]: {
            minChunkSize: 1000,
            maxChunkSize: 1400,
            avgChunksPerSecond: 60,
            jitterMs: 2,
            paddingStrategy: (size: number) => 0 // No padding for streaming
        },
        [TrafficPattern.VOIP_CALL]: {
            minChunkSize: 160,
            maxChunkSize: 200,
            avgChunksPerSecond: 50,
            jitterMs: 10,
            paddingStrategy: (size: number) => Math.floor(Math.random() * 16) // Random VoIP padding
        }
    };

    private pattern: TrafficPattern;
    private config: PatternConfig;

    constructor(pattern: TrafficPattern = TrafficPattern.HTTPS_BROWSING) {
        this.pattern = pattern;
        this.config = TrafficPatternGenerator.PATTERNS[pattern];
    }

    public setPattern(pattern: TrafficPattern): void {
        this.pattern = pattern;
        this.config = TrafficPatternGenerator.PATTERNS[pattern];
    }

    public getChunkSize(): number {
        const range = this.config.maxChunkSize - this.config.minChunkSize;
        const baseSize = this.config.minChunkSize + Math.floor(Math.random() * range);
        const padding = this.config.paddingStrategy(baseSize);
        return baseSize + padding;
    }

    public getChunkDelay(): number {
        // Calculate base delay with jitter
        const baseDelay = 1000 / this.config.avgChunksPerSecond;
        const jitter = (Math.random() * 2 - 1) * this.config.jitterMs;
        return Math.max(0, baseDelay + jitter);
    }

    public getPadding(size: number): number {
        return this.config.paddingStrategy(size);
    }

    public getPatternStats(): {
        pattern: TrafficPattern;
        avgBytesPerSecond: number;
        avgLatency: number;
        paddingRatio: number;
    } {
        const avgChunkSize = (this.config.minChunkSize + this.config.maxChunkSize) / 2;
        const avgPadding = this.config.paddingStrategy(avgChunkSize);
        
        return {
            pattern: this.pattern,
            avgBytesPerSecond: avgChunkSize * this.config.avgChunksPerSecond,
            avgLatency: 1000 / this.config.avgChunksPerSecond,
            paddingRatio: avgPadding / avgChunkSize
        };
    }
} 