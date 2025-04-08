import { Buffer } from 'buffer';

export interface MemoryProtectionModule {
    memory_protection_init(): number;
    memory_protection_protect(ptr: Buffer, size: number): number;
    memory_protection_unprotect(ptr: Buffer): number;
    memory_protection_zeroize_all(): void;
    memory_protection_is_active(): number;
}

declare module '../memory_protection' {
    export interface MemoryProtectionModule {
        init(): number;
        protect(buffer: Buffer, size: number): number;
        unprotect(buffer: Buffer): number;
        zeroizeAll(): void;
        isActive(): boolean;
    }

    const memoryProtection: MemoryProtectionModule;
    export default memoryProtection;
} 