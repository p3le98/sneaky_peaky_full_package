import { createHash } from 'crypto';

export class BloomFilter {
    private readonly size: number;
    private readonly hashCount: number;
    private readonly bits: Uint8Array;
    private readonly falsePositiveRate: number;

    constructor(size: number, falsePositiveRate: number = 0.001) {
        this.size = size;
        this.falsePositiveRate = falsePositiveRate;
        this.hashCount = Math.ceil(-Math.log2(falsePositiveRate));
        this.bits = new Uint8Array(Math.ceil(size / 8));
    }

    public add(hash: Uint8Array): void {
        for (let i = 0; i < this.hashCount; i++) {
            const position = this.getPosition(hash, i);
            const byteIndex = Math.floor(position / 8);
            const bitIndex = position % 8;
            this.bits[byteIndex] |= (1 << bitIndex);
        }
    }

    public mightContain(hash: Uint8Array): boolean {
        for (let i = 0; i < this.hashCount; i++) {
            const position = this.getPosition(hash, i);
            const byteIndex = Math.floor(position / 8);
            const bitIndex = position % 8;
            if ((this.bits[byteIndex] & (1 << bitIndex)) === 0) {
                return false;
            }
        }
        return true;
    }

    private getPosition(hash: Uint8Array, seed: number): number {
        // Create a unique hash for this position
        const hashObj = createHash('sha256');
        hashObj.update(hash);
        hashObj.update(Buffer.from([seed]));
        const digest = hashObj.digest();
        
        // Convert first 4 bytes to a number
        let position = 0;
        for (let i = 0; i < 4; i++) {
            position = (position << 8) | digest[i];
        }
        
        return position % this.size;
    }

    public getFalsePositiveRate(): number {
        return this.falsePositiveRate;
    }

    public getSize(): number {
        return this.size;
    }

    public getHashCount(): number {
        return this.hashCount;
    }
} 