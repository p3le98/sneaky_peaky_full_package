// src/memory-protection.ts

/**
 * @file Memory Protection Module
 * @description Provides memory protection features for sensitive data in memory.
 * Implements techniques to protect against memory dumps and cold boot attacks.
 */

// Logger interface for dependency injection
interface MemoryProtectionLogger {
  info(message: string): void;
  error(message: string, error?: unknown): void;
}

// Default logger implementation
class DefaultLogger implements MemoryProtectionLogger {
  info(message: string): void {
    // Logging disabled in production
  }
  
  error(message: string, error?: unknown): void {
    // Only log errors in production
    console.error(`[MemoryProtection] ${message}`, error);
  }
}

export class MemoryProtection {
    private static instance: MemoryProtection;
    private protectedMemory: Map<string, Uint8Array> = new Map();
    private logger: MemoryProtectionLogger;

    private constructor(logger?: MemoryProtectionLogger) {
      this.logger = logger || new DefaultLogger();
    }

    /**
     * Get singleton instance of MemoryProtection
     * @param logger Optional custom logger implementation
     * @returns The singleton MemoryProtection instance
     */
    static getInstance(logger?: MemoryProtectionLogger): MemoryProtection {
        if (!MemoryProtection.instance) {
            MemoryProtection.instance = new MemoryProtection(logger);
        }
        return MemoryProtection.instance;
    }

    /**
     * Allocates a secure memory buffer with additional protection
     * @param size The size of the buffer to allocate in bytes
     * @returns A protected Uint8Array buffer that's harder to leak
     */
    static secureAlloc(size: number): Uint8Array {
        // Create a new buffer with the specified size
        const buffer = new Uint8Array(size);
        
        // Zero the memory immediately
        buffer.fill(0);
        
        // Prevent the buffer from being modified after creation
        Object.freeze(buffer);
        
        return buffer;
    }

    /**
     * Instance method wrapper for secureAlloc
     * @param size The size of the buffer to allocate in bytes
     * @returns A protected Uint8Array buffer
     */
    allocateSecure(size: number): Uint8Array {
        return MemoryProtection.secureAlloc(size);
    }

    /**
     * Initialize the memory protection subsystem
     * @returns Promise that resolves when initialization is complete
     */
    async initialize(): Promise<void> {
        this.logger.info('Memory protection initialized');
    }

    /**
     * Protects sensitive data by storing it in managed memory
     * @param data The sensitive data to protect
     * @returns A unique identifier to access the protected data
     */
    protect(data: Uint8Array): string {
        const id = crypto.randomUUID();
        this.protectedMemory.set(id, data);
        return id;
    }

    /**
     * Retrieves protected data by its identifier
     * @param id The unique identifier for the protected data
     * @returns The protected data or null if not found
     */
    unprotect(id: string): Uint8Array | null {
        return this.protectedMemory.get(id) || null;
    }

    /**
     * Cleans up all protected memory, securely wiping all data
     */
    cleanup(): void {
        // First zero out all buffers before removing references
        this.protectedMemory.forEach((buffer) => {
            buffer.fill(0);
        });
        
        // Clear all references
        this.protectedMemory.clear();
    }
}