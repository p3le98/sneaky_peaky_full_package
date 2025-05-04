import { randomBytes } from 'crypto';
import { MarkovChain } from './markov-chain';

export enum TrafficPattern {
    ZOOM_VIDEO,
    HTTPS_BROWSING,
    STREAMING_MEDIA,
    VOIP_CALL,
    TOR_CIRCUIT,
    QUANTUM_CHANNEL
}

interface PatternConfig {
    minChunkSize: number;
    maxChunkSize: number;
    avgChunksPerSecond: number;
    jitterMs: number;
    paddingStrategy: (size: number) => number;
    entropyThreshold: number;
    patternVariance: number;
}

export class TrafficPatternGenerator {
    private static readonly PATTERNS: Record<TrafficPattern, PatternConfig> = {
        [TrafficPattern.ZOOM_VIDEO]: {
            minChunkSize: 800,
            maxChunkSize: 1200,
            avgChunksPerSecond: 30,
            jitterMs: 5,
            paddingStrategy: (size: number) => Math.min(32, randomBytes(1)[0]),
            entropyThreshold: 0.8,
            patternVariance: 0.1
        },
        [TrafficPattern.HTTPS_BROWSING]: {
            minChunkSize: 100,
            maxChunkSize: 1400,
            avgChunksPerSecond: 10,
            jitterMs: 20,
            paddingStrategy: (size: number) => size % 16 === 0 ? 0 : 16 - (size % 16),
            entropyThreshold: 0.9,
            patternVariance: 0.15
        },
        [TrafficPattern.STREAMING_MEDIA]: {
            minChunkSize: 1000,
            maxChunkSize: 1400,
            avgChunksPerSecond: 60,
            jitterMs: 2,
            paddingStrategy: (size: number) => 0,
            entropyThreshold: 0.7,
            patternVariance: 0.05
        },
        [TrafficPattern.VOIP_CALL]: {
            minChunkSize: 160,
            maxChunkSize: 200,
            avgChunksPerSecond: 50,
            jitterMs: 10,
            paddingStrategy: (size: number) => Math.floor(Math.random() * 16),
            entropyThreshold: 0.85,
            patternVariance: 0.2
        },
        [TrafficPattern.TOR_CIRCUIT]: {
            minChunkSize: 512,
            maxChunkSize: 1024,
            avgChunksPerSecond: 20,
            jitterMs: 15,
            paddingStrategy: (size: number) => {
                const padding = Math.floor(Math.random() * 32);
                return size % 32 === 0 ? padding : 32 - (size % 32) + padding;
            },
            entropyThreshold: 0.95,
            patternVariance: 0.25
        },
        [TrafficPattern.QUANTUM_CHANNEL]: {
            minChunkSize: 256,
            maxChunkSize: 512,
            avgChunksPerSecond: 40,
            jitterMs: 5,
            paddingStrategy: (size: number) => {
                const quantumPadding = Math.floor(Math.random() * 64);
                return size % 64 === 0 ? quantumPadding : 64 - (size % 64) + quantumPadding;
            },
            entropyThreshold: 0.98,
            patternVariance: 0.3
        }
    };

    private pattern: TrafficPattern;
    private config: PatternConfig;
    private markovChain: MarkovChain;
    private lastPatternTime: number;
    private patternHistory: number[];

    constructor(pattern: TrafficPattern = TrafficPattern.HTTPS_BROWSING) {
        this.pattern = pattern;
        this.config = TrafficPatternGenerator.PATTERNS[pattern];
        this.markovChain = new MarkovChain();
        this.lastPatternTime = Date.now();
        this.patternHistory = [];
    }

    public generatePattern(): { size: number; delay: number; padding: number } {
        const now = Date.now();
        const timeSinceLast = now - this.lastPatternTime;
        
        // Calculate base delay with jitter
        const baseDelay = 1000 / this.config.avgChunksPerSecond;
        const jitter = (Math.random() - 0.5) * 2 * this.config.jitterMs;
        const delay = Math.max(0, baseDelay + jitter);
        
        // Generate chunk size with pattern variance
        const sizeRange = this.config.maxChunkSize - this.config.minChunkSize;
        const baseSize = this.config.minChunkSize + Math.random() * sizeRange;
        const variance = (Math.random() - 0.5) * 2 * this.config.patternVariance;
        const size = Math.floor(baseSize * (1 + variance));
        
        // Generate padding with entropy check
        let padding = this.config.paddingStrategy(size);
        while (this.calculateEntropy(padding) < this.config.entropyThreshold) {
            padding = this.config.paddingStrategy(size);
        }
        
        // Update pattern history
        this.patternHistory.push(size);
        if (this.patternHistory.length > 100) {
            this.patternHistory.shift();
        }
        
        this.lastPatternTime = now;
        
        return { size, delay, padding };
    }

    private calculateEntropy(value: number): number {
        const binary = value.toString(2);
        const ones = (binary.match(/1/g) || []).length;
        const zeros = (binary.match(/0/g) || []).length;
        const total = ones + zeros;
        
        if (total === 0) return 0;
        
        const p1 = ones / total;
        const p0 = zeros / total;
        
        return -p1 * Math.log2(p1) - p0 * Math.log2(p0);
    }

    public getPatternStats(): {
        pattern: TrafficPattern;
        avgBytesPerSecond: number;
        avgLatency: number;
        paddingRatio: number;
        entropy: number;
        patternVariance: number;
    } {
        const avgChunkSize = (this.config.minChunkSize + this.config.maxChunkSize) / 2;
        const avgPadding = this.config.paddingStrategy(avgChunkSize);
        
        return {
            pattern: this.pattern,
            avgBytesPerSecond: avgChunkSize * this.config.avgChunksPerSecond,
            avgLatency: 1000 / this.config.avgChunksPerSecond,
            paddingRatio: avgPadding / avgChunkSize,
            entropy: this.calculateEntropy(avgPadding),
            patternVariance: this.config.patternVariance
        };
    }
} 