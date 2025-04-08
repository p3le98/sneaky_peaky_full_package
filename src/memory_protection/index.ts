import { Buffer } from 'buffer';
import { MemoryProtectionModule } from '../types/memory_protection';

class MemoryProtection {
    private static instance: MemoryProtection;
    private module: MemoryProtectionModule;
    private isInitialized: boolean = false;

    private constructor() {
        this.module = require('../build/Release/memory_protection.node');
    }

    public static getInstance(): MemoryProtection {
        if (!MemoryProtection.instance) {
            MemoryProtection.instance = new MemoryProtection();
        }
        return MemoryProtection.instance;
    }

    public async initialize(): Promise<void> {
        if (!this.isInitialized) {
            const result = this.module.memory_protection_init();
            if (result !== 0) {
                throw new Error('Failed to initialize memory protection');
            }
            this.isInitialized = true;
        }
    }

    public protect(data: Buffer): void {
        if (!this.isInitialized) {
            throw new Error('Memory protection not initialized');
        }
        const result = this.module.memory_protection_protect(data, data.length);
        if (result !== 0) {
            throw new Error('Failed to protect memory region');
        }
    }

    public unprotect(data: Buffer): void {
        if (!this.isInitialized) {
            throw new Error('Memory protection not initialized');
        }
        const result = this.module.memory_protection_unprotect(data);
        if (result !== 0) {
            throw new Error('Failed to unprotect memory region');
        }
    }

    public zeroizeAll(): void {
        if (!this.isInitialized) {
            throw new Error('Memory protection not initialized');
        }
        this.module.memory_protection_zeroize_all();
    }

    public isActive(): boolean {
        if (!this.isInitialized) {
            return false;
        }
        return this.module.memory_protection_is_active() === 1;
    }
}

export { MemoryProtection }; 