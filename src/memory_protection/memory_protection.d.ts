import { Buffer } from 'buffer';

export interface MemoryProtectionModule {
    init(): number;
    protect(buffer: Buffer, size: number): number;
    unprotect(buffer: Buffer): number;
    zeroizeAll(): void;
    isActive(): boolean;
}

declare const memoryProtection: MemoryProtectionModule;
export default memoryProtection; 