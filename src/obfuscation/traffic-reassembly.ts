import { EventEmitter } from 'events';

interface ReassemblyChunk {
    id: number;
    data: Buffer;
    originalIndex: number;
    timestamp: number;
}

export class TrafficReassembly extends EventEmitter {
    private static readonly MAX_BUFFER_SIZE = 1000;
    private static readonly REASSEMBLY_TIMEOUT = 5000; // 5 seconds
    private static readonly CLEANUP_INTERVAL = 1000; // 1 second

    private chunks: Map<number, ReassemblyChunk>;
    private nextExpectedId: number;
    private cleanupTimer: ReturnType<typeof setInterval> | null;
    private isActive: boolean;

    constructor() {
        super();
        this.chunks = new Map();
        this.nextExpectedId = 0;
        this.cleanupTimer = null;
        this.isActive = false;
    }

    public start(): void {
        if (this.isActive) return;
        this.isActive = true;
        this.startCleanup();
    }

    public stop(): void {
        this.isActive = false;
        if (this.cleanupTimer) {
            clearInterval(this.cleanupTimer);
            this.cleanupTimer = null;
        }
        this.chunks.clear();
        this.nextExpectedId = 0;
    }

    public receiveChunk(chunk: ReassemblyChunk): void {
        if (!this.isActive) return;

        // Check if buffer is full
        if (this.chunks.size >= TrafficReassembly.MAX_BUFFER_SIZE) {
            this.emit('error', new Error('Reassembly buffer overflow'));
            return;
        }

        // Store chunk
        this.chunks.set(chunk.id, chunk);

        // Try to reassemble
        this.tryReassemble();
    }

    private tryReassemble(): void {
        const reassembled: ReassemblyChunk[] = [];

        // Collect consecutive chunks
        while (this.chunks.has(this.nextExpectedId)) {
            const chunk = this.chunks.get(this.nextExpectedId)!;
            reassembled.push(chunk);
            this.chunks.delete(this.nextExpectedId);
            this.nextExpectedId++;
        }

        if (reassembled.length > 0) {
            // Sort by original index to restore order
            reassembled.sort((a, b) => a.originalIndex - b.originalIndex);

            // Concatenate data
            const data = Buffer.concat(reassembled.map(chunk => chunk.data));

            // Emit reassembled data
            this.emit('data', {
                data,
                chunks: reassembled.length,
                firstTimestamp: reassembled[0].timestamp,
                lastTimestamp: reassembled[reassembled.length - 1].timestamp
            });
        }
    }

    private startCleanup(): void {
        this.cleanupTimer = setInterval(() => this.cleanup(), TrafficReassembly.CLEANUP_INTERVAL);
    }

    private cleanup(): void {
        const now = Date.now();
        let expiredCount = 0;

        // Remove expired chunks
        for (const [id, chunk] of this.chunks) {
            if (now - chunk.timestamp > TrafficReassembly.REASSEMBLY_TIMEOUT) {
                this.chunks.delete(id);
                expiredCount++;
            }
        }

        if (expiredCount > 0) {
            this.emit('expired', {
                count: expiredCount,
                remainingChunks: this.chunks.size
            });
        }
    }

    public getStats(): {
        bufferedChunks: number;
        nextExpectedId: number;
        isActive: boolean;
    } {
        return {
            bufferedChunks: this.chunks.size,
            nextExpectedId: this.nextExpectedId,
            isActive: this.isActive
        };
    }
} 