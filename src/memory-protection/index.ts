/**
 * Memory Protection Module
 * Prevents cold-boot attacks through memory scrambling and zeroization
 */

// Native module interface
interface NativeMemoryProtection {
    init_memory_protection(addr: number, len: number): number;
    update_memory_protection(): number;
    zeroize_memory(addr: number, len: number): number;
}

// Load native module
const nativeModule: NativeMemoryProtection = require('../../build/Release/memory_scrambler');

export class MemoryProtection {
    private static instance: MemoryProtection;
    private protectedRegions: Map<number, number> = new Map();
    private focusHandler: (() => void) | null = null;

    private constructor() {
        // Initialize focus loss detection
        this.initializeFocusDetection();
    }

    /**
     * Gets the singleton instance of MemoryProtection
     */
    public static getInstance(): MemoryProtection {
        if (!MemoryProtection.instance) {
            MemoryProtection.instance = new MemoryProtection();
        }
        return MemoryProtection.instance;
    }

    /**
     * Allocates a secure memory region
     * @param size Size in bytes to allocate
     */
    public allocateSecure(size: number): Uint8Array {
        const buffer = new Uint8Array(size);
        this.protect(Buffer.from(buffer.buffer));
        return buffer;
    }

    /**
     * Initializes the memory protection system
     */
    public async initialize(): Promise<void> {
        // No async initialization needed yet
        return Promise.resolve();
    }

    /**
     * Protects a memory region from cold-boot attacks
     * @param buffer Buffer to protect
     */
    protect(buffer: Buffer): void {
        // Use the buffer's memory address from a typed array view
        // This is a workaround since Buffer doesn't have an address() method
        const uint8View = new Uint8Array(buffer);
        const addr = uint8View.byteOffset;
        const len = buffer.length;

        if (nativeModule.init_memory_protection(addr, len) !== 0) {
            throw new Error('Failed to initialize memory protection');
        }

        this.protectedRegions.set(addr, len);
    }

    /**
     * Updates memory protection with new poison values
     */
    updateProtection(): void {
        for (const [addr, len] of this.protectedRegions) {
            if (nativeModule.update_memory_protection() !== 0) {
                console.error(`Failed to update protection for region at ${addr}`);
            }
        }
    }

    /**
     * Zeroizes all protected memory regions
     */
    zeroize(): void {
        for (const [addr, len] of this.protectedRegions) {
            if (nativeModule.zeroize_memory(addr, len) !== 0) {
                console.error(`Failed to zeroize region at ${addr}`);
            }
        }
        this.protectedRegions.clear();
    }

    /**
     * Initializes focus loss detection
     */
    private initializeFocusDetection(): void {
        if (typeof window !== 'undefined') {
            this.focusHandler = () => {
                if (!document.hasFocus()) {
                    this.zeroize();
                }
            };

            window.addEventListener('blur', this.focusHandler);
            window.addEventListener('visibilitychange', this.focusHandler);
        }
    }

    /**
     * Cleans up resources
     */
    cleanup(): void {
        this.zeroize();
        
        if (this.focusHandler && typeof window !== 'undefined') {
            window.removeEventListener('blur', this.focusHandler);
            window.removeEventListener('visibilitychange', this.focusHandler);
            this.focusHandler = null;
        }
    }
} 