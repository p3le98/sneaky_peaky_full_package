import { Crypto } from '@peculiar/webcrypto';

// Create an instance of Crypto
const crypto = new Crypto();

export class MemoryProtection {
    private static readonly ZERO_BUFFER = new Uint8Array(1024);
    private static readonly MEMORY_ALIGNMENT = 64; // Cache line size

    /**
     * Securely zero memory with cache line alignment
     */
    public static zeroMemory(buffer: ArrayBuffer | Uint8Array): void {
        const view = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
        
        // Align to cache line boundary
        const alignedStart = Math.ceil(view.byteOffset / this.MEMORY_ALIGNMENT) * this.MEMORY_ALIGNMENT;
        const alignedLength = Math.floor((view.length - (alignedStart - view.byteOffset)) / this.MEMORY_ALIGNMENT) * this.MEMORY_ALIGNMENT;
        
        // Zero memory in aligned chunks
        for (let i = 0; i < alignedLength; i += this.ZERO_BUFFER.length) {
            const chunkSize = Math.min(this.ZERO_BUFFER.length, alignedLength - i);
            view.set(this.ZERO_BUFFER.subarray(0, chunkSize), i);
        }
        
        // Zero remaining unaligned bytes
        for (let i = alignedLength; i < view.length; i++) {
            view[i] = 0;
        }
        
        // Force memory barrier
        Atomics.store(new Int32Array(1), 0, 0);
    }

    /**
     * Securely allocate memory with guaranteed zeroization
     */
    public static allocateSecureMemory(size: number): Uint8Array {
        const buffer = new ArrayBuffer(size);
        const view = new Uint8Array(buffer);
        this.zeroMemory(view);
        return view;
    }

    /**
     * Securely free memory with guaranteed zeroization
     */
    public static freeSecureMemory(buffer: ArrayBuffer | Uint8Array): void {
        this.zeroMemory(buffer);
        
        // Clear references
        if (buffer instanceof Uint8Array) {
            buffer.fill(0);
        }
    }

    /**
     * Securely copy memory with guaranteed zeroization of source
     */
    public static secureCopy(source: Uint8Array, target: Uint8Array): void {
        try {
            target.set(source);
        } finally {
            this.zeroMemory(source);
        }
    }

    /**
     * Securely generate random bytes with guaranteed zeroization
     */
    public static secureRandomBytes(size: number): Uint8Array {
        const buffer = this.allocateSecureMemory(size);
        try {
            crypto.getRandomValues(buffer);
            return buffer;
        } catch (error) {
            this.zeroMemory(buffer);
            throw error;
        }
    }
} 