import { randomBytes } from 'crypto';
import { EventEmitter } from 'events';

interface Chunk {
    id: number;
    data: Buffer;
    timestamp: number;
    originalIndex: number;
}

export class ObfuscationEngine extends EventEmitter {
    private static readonly DEFAULT_MTU = 1400; // Standard MTU minus overhead
    private static readonly MIN_CHUNK_SIZE = 64;
    private static readonly MAX_PAD_SIZE = 32;
    private static readonly POISSON_LAMBDA = 2.0; // Average chunks per batch
    private static readonly MAX_LATENCY = 100; // Maximum artificial latency in ms

    private mtu: number;
    private chunkQueue: Chunk[];
    private chunkCounter: number;
    private isActive: boolean;
    private processingInterval: ReturnType<typeof setInterval> | null;

    constructor(mtu: number = ObfuscationEngine.DEFAULT_MTU) {
        super();
        this.mtu = mtu;
        this.chunkQueue = [];
        this.chunkCounter = 0;
        this.isActive = false;
        this.processingInterval = null;
    }

    public start(): void {
        if (this.isActive) return;
        this.isActive = true;
        this.startProcessing();
    }

    public stop(): void {
        this.isActive = false;
        if (this.processingInterval) {
            clearInterval(this.processingInterval);
            this.processingInterval = null;
        }
    }

    public async obfuscateData(data: Buffer): Promise<void> {
        // Fragment data into MTU-sized chunks with padding
        const chunks = this.fragmentData(data);
        
        // Add chunks to queue
        this.chunkQueue.push(...chunks);
        
        // Trigger processing if not already started
        if (!this.processingInterval) {
            this.startProcessing();
        }
    }

    private fragmentData(data: Buffer): Chunk[] {
        const chunks: Chunk[] = [];
        let offset = 0;

        while (offset < data.length) {
            // Calculate remaining data size
            const remainingData = data.length - offset;
            
            // Calculate random chunk size between MIN_CHUNK_SIZE and MTU
            const maxChunkSize = Math.min(this.mtu, remainingData);
            const minChunkSize = Math.min(ObfuscationEngine.MIN_CHUNK_SIZE, maxChunkSize);
            const chunkSize = minChunkSize + Math.floor(Math.random() * (maxChunkSize - minChunkSize + 1));
            
            // Create chunk with random padding
            const chunk = Buffer.alloc(chunkSize);
            data.copy(chunk, 0, offset, offset + Math.min(chunkSize, remainingData));
            
            // Add random padding if there's space
            if (chunkSize > remainingData) {
                const padSize = Math.min(
                    ObfuscationEngine.MAX_PAD_SIZE,
                    chunkSize - remainingData
                );
                randomBytes(padSize).copy(chunk, remainingData);
            }
            
            chunks.push({
                id: this.chunkCounter++,
                data: chunk,
                timestamp: Date.now(),
                originalIndex: chunks.length
            });
            
            offset += chunkSize;
        }

        return chunks;
    }

    private startProcessing(): void {
        this.processingInterval = setInterval(() => this.processChunks(), this.getPoissonInterval());
    }

    private processChunks(): void {
        if (!this.isActive || this.chunkQueue.length === 0) {
            return;
        }

        // Get random number of chunks based on Poisson distribution
        const numChunks = this.getPoissonRandom();
        const chunks = this.chunkQueue.splice(0, numChunks);

        if (chunks.length === 0) {
            return;
        }

        // Reorder chunks randomly
        chunks.sort(() => Math.random() - 0.5);

        // Add random latency to each chunk
        chunks.forEach(chunk => {
            const latency = Math.random() * ObfuscationEngine.MAX_LATENCY;
            setTimeout(() => {
                this.emit('chunk', chunk);
            }, latency);
        });
    }

    private getPoissonRandom(): number {
        let L = Math.exp(-ObfuscationEngine.POISSON_LAMBDA);
        let k = 0;
        let p = 1.0;

        do {
            k++;
            p *= Math.random();
        } while (p > L);

        return k - 1;
    }

    private getPoissonInterval(): number {
        // Generate random interval based on Poisson distribution
        return -Math.log(Math.random()) * 1000 / ObfuscationEngine.POISSON_LAMBDA;
    }

    public getStats(): {
        queueLength: number;
        mtu: number;
        isActive: boolean;
        processedChunks: number;
    } {
        return {
            queueLength: this.chunkQueue.length,
            mtu: this.mtu,
            isActive: this.isActive,
            processedChunks: this.chunkCounter
        };
    }
} 