import { randomBytes } from 'crypto';

export class SecureMemory {
    private static readonly ZERO_BUFFER = Buffer.alloc(1024 * 1024); // 1MB zero buffer
    private static readonly MEMORY_POOLS = new Map<string, Buffer[]>();
    private static readonly ISOLATED_MEMORY = new Map<string, Buffer>();

    public static allocate(size: number, poolId: string = 'default'): Buffer {
        const buffer = Buffer.alloc(size);
        this.secureFill(buffer);
        
        if (!this.MEMORY_POOLS.has(poolId)) {
            this.MEMORY_POOLS.set(poolId, []);
        }
        this.MEMORY_POOLS.get(poolId)!.push(buffer);
        
        return buffer;
    }

    public static allocateIsolated(size: number, id: string): Buffer {
        const buffer = Buffer.alloc(size);
        this.secureFill(buffer);
        this.ISOLATED_MEMORY.set(id, buffer);
        return buffer;
    }

    public static deallocate(buffer: Buffer, poolId: string = 'default'): void {
        this.zeroize(buffer);
        const pool = this.MEMORY_POOLS.get(poolId);
        if (pool) {
            const index = pool.indexOf(buffer);
            if (index !== -1) {
                pool.splice(index, 1);
            }
        }
    }

    public static deallocateIsolated(id: string): void {
        const buffer = this.ISOLATED_MEMORY.get(id);
        if (buffer) {
            this.zeroize(buffer);
            this.ISOLATED_MEMORY.delete(id);
        }
    }

    public static zeroize(buffer: Buffer): void {
        // Use multiple passes with different patterns
        buffer.fill(0);
        buffer.fill(0xFF);
        buffer.fill(0xAA);
        buffer.fill(0x55);
        buffer.fill(0);
    }

    public static secureFill(buffer: Buffer): void {
        // Fill with cryptographically secure random data
        randomBytes(buffer.length, (err, bytes) => {
            if (!err) {
                bytes.copy(buffer);
            }
        });
    }

    public static clearPool(poolId: string): void {
        const pool = this.MEMORY_POOLS.get(poolId);
        if (pool) {
            for (const buffer of pool) {
                this.zeroize(buffer);
            }
            this.MEMORY_POOLS.delete(poolId);
        }
    }

    public static clearAllPools(): void {
        for (const poolId of this.MEMORY_POOLS.keys()) {
            this.clearPool(poolId);
        }
    }

    public static clearAllIsolated(): void {
        for (const id of this.ISOLATED_MEMORY.keys()) {
            this.deallocateIsolated(id);
        }
    }

    public static getIsolatedMemory(id: string): Buffer | undefined {
        return this.ISOLATED_MEMORY.get(id);
    }

    public static isMemoryIsolated(buffer: Buffer): boolean {
        for (const isolatedBuffer of this.ISOLATED_MEMORY.values()) {
            if (isolatedBuffer === buffer) {
                return true;
            }
        }
        return false;
    }

    public static getMemoryPoolSize(poolId: string): number {
        const pool = this.MEMORY_POOLS.get(poolId);
        return pool ? pool.reduce((total, buffer) => total + buffer.length, 0) : 0;
    }

    public static getTotalAllocatedMemory(): number {
        let total = 0;
        for (const pool of this.MEMORY_POOLS.values()) {
            total += pool.reduce((sum, buffer) => sum + buffer.length, 0);
        }
        for (const buffer of this.ISOLATED_MEMORY.values()) {
            total += buffer.length;
        }
        return total;
    }

    public static getIsolatedMemoryEntries(): IterableIterator<[string, Buffer]> {
        return this.ISOLATED_MEMORY.entries();
    }
} 