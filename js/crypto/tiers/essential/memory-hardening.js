/**
 * Memory Hardening for Essential Level
 * 
 * Provides memory protection capabilities:
 * - Secure memory allocation and deallocation
 * - Anti-dump protection for sensitive data
 * - Stack canary detection for buffer overflows
 * - Memory zeroing and garbage collection protection
 * - Basic heap protection
 */
class MemoryHardening {
    constructor() {
        // Configuration
        this.config = {
            enabled: true,
            secureAllocate: true,         // Use secure memory allocation
            antiDump: true,               // Prevent memory dumps
            stackCanaries: true,          // Detect buffer overflows
            autoZero: true,               // Auto-zero sensitive memory
            heapProtection: true,         // Basic heap protection
            randomizeLayout: true         // Memory layout randomization
        };

        // Memory management state
        this.secureMemoryPool = [];
        this.allocatedBlocks = new Map();
        this.canaryValues = new Map();
        this.sensitiveObjects = new WeakSet();
        
        // Anti-dump measures
        this.dumpDetectionActive = false;
        this.lastMemoryCheck = 0;
        this.memoryPatterns = [];
        
        // Secure allocation pool
        this.POOL_SIZE = 1024 * 1024; // 1MB pool
        this.BLOCK_SIZE = 1024;       // 1KB blocks
        this.CANARY_VALUE = 0xDEADBEEF;
        
        // Initialize memory pool
        this.initializeSecurePool();
    }

    /**
     * Initialize the memory hardening module
     */
    async initialize() {
        if (!this.config.enabled) {
            return;
        }

        // Start anti-dump monitoring
        if (this.config.antiDump) {
            this.startAntiDumpMonitoring();
        }

        // Initialize heap protection
        if (this.config.heapProtection) {
            this.initializeHeapProtection();
        }

        // Setup memory layout randomization
        if (this.config.randomizeLayout) {
            this.randomizeMemoryLayout();
        }

        console.log('Memory hardening initialized');
    }

    /**
     * Initialize secure memory pool
     */
    initializeSecurePool() {
        const poolBlocks = Math.floor(this.POOL_SIZE / this.BLOCK_SIZE);
        
        for (let i = 0; i < poolBlocks; i++) {
            // Create secure block with random padding
            const block = {
                id: this.generateBlockId(),
                data: new ArrayBuffer(this.BLOCK_SIZE),
                allocated: false,
                canary: this.generateCanary(),
                timestamp: Date.now(),
                accessCount: 0
            };
            
            // Initialize with random data
            const view = new Uint8Array(block.data);
            crypto.getRandomValues(view);
            
            this.secureMemoryPool.push(block);
        }
    }

    /**
     * Securely allocate memory
     */
    secureAllocate(size, type = 'sensitive') {
        if (!this.config.secureAllocate) {
            return new ArrayBuffer(size);
        }

        const blocksNeeded = Math.ceil(size / this.BLOCK_SIZE);
        const allocatedBlocks = [];

        // Find available blocks
        for (let i = 0; i < this.secureMemoryPool.length && allocatedBlocks.length < blocksNeeded; i++) {
            const block = this.secureMemoryPool[i];
            if (!block.allocated) {
                block.allocated = true;
                block.allocatedAt = Date.now();
                block.type = type;
                allocatedBlocks.push(block);
            }
        }

        if (allocatedBlocks.length < blocksNeeded) {
            console.warn('Insufficient secure memory, falling back to regular allocation');
            return new ArrayBuffer(size);
        }

        // Create unified buffer
        const totalSize = allocatedBlocks.length * this.BLOCK_SIZE;
        const unifiedBuffer = new ArrayBuffer(totalSize);
        const unifiedView = new Uint8Array(unifiedBuffer);

        // Copy block data and add canaries
        let offset = 0;
        allocatedBlocks.forEach((block, index) => {
            const blockView = new Uint8Array(block.data);
            unifiedView.set(blockView, offset);
            
            // Add stack canary if enabled
            if (this.config.stackCanaries) {
                this.addStackCanary(unifiedBuffer, offset);
            }
            
            offset += this.BLOCK_SIZE;
        });

        // Track allocation
        const allocationId = this.generateAllocationId();
        this.allocatedBlocks.set(allocationId, {
            blocks: allocatedBlocks,
            size: totalSize,
            buffer: unifiedBuffer,
            type: type,
            allocatedAt: Date.now()
        });

        // Mark as sensitive if needed
        if (type === 'sensitive') {
            this.markSensitive(unifiedBuffer);
        }

        return {
            buffer: unifiedBuffer.slice(0, size), // Return only requested size
            allocationId,
            type
        };
    }

    /**
     * Securely deallocate memory
     */
    secureDeallocate(allocationId) {
        const allocation = this.allocatedBlocks.get(allocationId);
        if (!allocation) {
            console.warn('Invalid allocation ID for deallocation');
            return;
        }

        // Zero out memory before deallocation
        if (this.config.autoZero) {
            this.secureZero(allocation.buffer);
        }

        // Check stack canaries before deallocation
        if (this.config.stackCanaries) {
            this.checkStackCanaries(allocation);
        }

        // Mark blocks as available
        allocation.blocks.forEach(block => {
            block.allocated = false;
            block.deallocatedAt = Date.now();
            
            // Overwrite with random data
            const view = new Uint8Array(block.data);
            crypto.getRandomValues(view);
        });

        // Remove from tracking
        this.allocatedBlocks.delete(allocationId);
    }

    /**
     * Add stack canary to detect buffer overflows
     */
    addStackCanary(buffer, offset) {
        const canaryOffset = offset + this.BLOCK_SIZE - 8; // Last 8 bytes
        const canaryView = new DataView(buffer, canaryOffset, 8);
        
        const canaryValue = this.generateCanary();
        canaryView.setUint32(0, canaryValue);
        canaryView.setUint32(4, canaryValue ^ 0xFFFFFFFF);
        
        this.canaryValues.set(buffer, canaryValue);
    }

    /**
     * Check stack canaries for corruption
     */
    checkStackCanaries(allocation) {
        const expectedCanary = this.canaryValues.get(allocation.buffer);
        if (!expectedCanary) {
            return true; // No canary set
        }

        let canariesIntact = true;
        
        allocation.blocks.forEach((block, index) => {
            const offset = index * this.BLOCK_SIZE;
            const canaryOffset = offset + this.BLOCK_SIZE - 8;
            
            try {
                const canaryView = new DataView(allocation.buffer, canaryOffset, 8);
                const canary1 = canaryView.getUint32(0);
                const canary2 = canaryView.getUint32(4);
                
                if (canary1 !== expectedCanary || canary2 !== (expectedCanary ^ 0xFFFFFFFF)) {
                    console.error('Stack canary corruption detected!', {
                        blockIndex: index,
                        expected: expectedCanary,
                        found: [canary1, canary2]
                    });
                    canariesIntact = false;
                }
            } catch (error) {
                console.error('Error checking stack canary:', error);
                canariesIntact = false;
            }
        });

        return canariesIntact;
    }

    /**
     * Securely zero out memory
     */
    secureZero(buffer) {
        if (!buffer || !buffer.byteLength) {
            return;
        }

        const view = new Uint8Array(buffer);
        
        // Multiple pass zeroing for security
        for (let pass = 0; pass < 3; pass++) {
            const pattern = pass === 0 ? 0x00 : (pass === 1 ? 0xFF : 0xAA);
            view.fill(pattern);
            
            // Force memory write by reading back
            let checksum = 0;
            for (let i = 0; i < view.length; i++) {
                checksum += view[i];
            }
        }
        
        // Final zero pass
        view.fill(0);
    }

    /**
     * Mark object as sensitive for special handling
     */
    markSensitive(obj) {
        this.sensitiveObjects.add(obj);
    }

    /**
     * Check if object is marked as sensitive
     */
    isSensitive(obj) {
        return this.sensitiveObjects.has(obj);
    }

    /**
     * Start anti-dump monitoring
     */
    startAntiDumpMonitoring() {
        this.dumpDetectionActive = true;
        
        // Monitor for suspicious memory access patterns
        setInterval(() => {
            this.checkForMemoryDumping();
        }, 5000);

        // Monitor for debugging tools
        this.detectDebuggingTools();
        
        // Add anti-debugging measures
        this.setupAntiDebugging();
    }

    /**
     * Check for memory dumping attempts
     */
    checkForMemoryDumping() {
        const now = Date.now();
        const memoryInfo = this.getMemoryInfo();
        
        // Check for unusual memory access patterns
        if (memoryInfo.totalJSHeapSize > memoryInfo.usedJSHeapSize * 10) {
            console.warn('Suspicious memory usage detected - possible dump attempt');
            this.triggerAntiDumpMeasures();
        }

        // Monitor allocation rate
        const allocationRate = this.allocatedBlocks.size / ((now - this.lastMemoryCheck) / 1000);
        if (allocationRate > 1000) { // More than 1000 allocations per second
            console.warn('High allocation rate detected - possible memory scanning');
            this.triggerAntiDumpMeasures();
        }

        this.lastMemoryCheck = now;
        this.memoryPatterns.push(memoryInfo);
        
        // Keep only recent patterns
        if (this.memoryPatterns.length > 100) {
            this.memoryPatterns.shift();
        }
    }

    /**
     * Get memory information
     */
    getMemoryInfo() {
        if (window.performance && window.performance.memory) {
            return {
                totalJSHeapSize: window.performance.memory.totalJSHeapSize,
                usedJSHeapSize: window.performance.memory.usedJSHeapSize,
                jsHeapSizeLimit: window.performance.memory.jsHeapSizeLimit,
                timestamp: Date.now()
            };
        }
        
        return {
            totalJSHeapSize: 0,
            usedJSHeapSize: 0,
            jsHeapSizeLimit: 0,
            timestamp: Date.now()
        };
    }

    /**
     * Detect debugging tools
     */
    detectDebuggingTools() {
        // Check for common debugging tools
        const debuggerDetection = () => {
            let detected = false;
            
            // Check for developer tools
            if (window.outerHeight - window.innerHeight > 200 || 
                window.outerWidth - window.innerWidth > 200) {
                detected = true;
            }
            
            // Check for console manipulation
            if (typeof console.log.toString === 'function' && 
                console.log.toString().indexOf('[native code]') === -1) {
                detected = true;
            }
            
            if (detected) {
                console.warn('Development tools detected');
                this.triggerAntiDumpMeasures();
            }
        };

        // Run detection periodically
        setInterval(debuggerDetection, 2000);
    }

    /**
     * Setup anti-debugging measures
     */
    setupAntiDebugging() {
        // Anti-debugging code
        const antiDebug = () => {
            try {
                // Try to detect if debugger is attached
                const start = performance.now();
                debugger; // This will pause execution if debugger is open
                const end = performance.now();
                
                if (end - start > 100) { // If paused for more than 100ms
                    this.triggerAntiDumpMeasures();
                }
            } catch (error) {
                // Debugger detection failed, continue normally
            }
        };

        // Run anti-debug check periodically
        setInterval(antiDebug, 10000);

        // Disable right-click context menu
        document.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            return false;
        });

        // Disable common debugging shortcuts
        document.addEventListener('keydown', (e) => {
            // F12, Ctrl+Shift+I, Ctrl+Shift+C, Ctrl+U
            if (e.key === 'F12' || 
                (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'C')) ||
                (e.ctrlKey && e.key === 'U')) {
                e.preventDefault();
                this.triggerAntiDumpMeasures();
                return false;
            }
        });
    }

    /**
     * Trigger anti-dump countermeasures
     */
    triggerAntiDumpMeasures() {
        // Scramble sensitive memory
        this.scrambleSensitiveMemory();
        
        // Generate false data
        this.generateDecoyMemory();
        
        // Clear important variables
        this.clearSensitiveVariables();
        
        console.warn('Anti-dump measures activated');
    }

    /**
     * Scramble sensitive memory contents
     */
    scrambleSensitiveMemory() {
        this.allocatedBlocks.forEach((allocation) => {
            if (allocation.type === 'sensitive') {
                const view = new Uint8Array(allocation.buffer);
                
                // XOR with random pattern
                const scramblePattern = new Uint8Array(view.length);
                crypto.getRandomValues(scramblePattern);
                
                for (let i = 0; i < view.length; i++) {
                    view[i] ^= scramblePattern[i];
                }
            }
        });
    }

    /**
     * Generate decoy memory to confuse attackers
     */
    generateDecoyMemory() {
        for (let i = 0; i < 10; i++) {
            const decoySize = 1024 + Math.floor(Math.random() * 4096);
            const decoyBuffer = new ArrayBuffer(decoySize);
            const decoyView = new Uint8Array(decoyBuffer);
            
            // Fill with realistic but fake data
            for (let j = 0; j < decoyView.length; j++) {
                decoyView[j] = Math.floor(Math.random() * 256);
            }
            
            // Make it look like sensitive data
            window[`decoyData_${i}`] = decoyBuffer;
        }
    }

    /**
     * Clear sensitive variables from global scope
     */
    clearSensitiveVariables() {
        // Clear known sensitive global variables
        const sensitiveVars = ['password', 'key', 'secret', 'token', 'privateKey'];
        
        sensitiveVars.forEach(varName => {
            if (window[varName]) {
                if (typeof window[varName] === 'object' && window[varName].buffer) {
                    this.secureZero(window[varName].buffer);
                }
                window[varName] = null;
            }
        });
    }

    /**
     * Initialize heap protection
     */
    initializeHeapProtection() {
        // Override array and object constructors for tracking
        this.originalArray = Array;
        this.originalObject = Object;
        
        // Monitor large object allocations
        const originalArrayConstructor = Array;
        Array = function(...args) {
            const arr = new originalArrayConstructor(...args);
            if (arr.length > 1000) {
                console.log('Large array allocation detected:', arr.length);
            }
            return arr;
        };
        
        // Copy static methods
        Object.getOwnPropertyNames(originalArrayConstructor).forEach(prop => {
            if (typeof originalArrayConstructor[prop] === 'function') {
                Array[prop] = originalArrayConstructor[prop];
            }
        });
    }

    /**
     * Randomize memory layout
     */
    randomizeMemoryLayout() {
        // Create random objects to fragment heap
        const fragmentationObjects = [];
        
        for (let i = 0; i < 50; i++) {
            const size = Math.floor(Math.random() * 1000) + 100;
            const obj = new Array(size).fill(Math.random());
            fragmentationObjects.push(obj);
        }
        
        // Randomly deallocate some objects
        for (let i = 0; i < 25; i++) {
            const index = Math.floor(Math.random() * fragmentationObjects.length);
            fragmentationObjects.splice(index, 1);
        }
    }

    /**
     * Generate random block ID
     */
    generateBlockId() {
        return `block_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Generate random allocation ID
     */
    generateAllocationId() {
        return `alloc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Generate random canary value
     */
    generateCanary() {
        return Math.floor(Math.random() * 0xFFFFFFFF);
    }

    /**
     * Get memory statistics
     */
    getStats() {
        const totalBlocks = this.secureMemoryPool.length;
        const allocatedBlocks = this.secureMemoryPool.filter(b => b.allocated).length;
        const freeBlocks = totalBlocks - allocatedBlocks;
        
        return {
            totalBlocks,
            allocatedBlocks,
            freeBlocks,
            totalAllocations: this.allocatedBlocks.size,
            memoryUtilization: (allocatedBlocks / totalBlocks) * 100,
            antiDumpActive: this.dumpDetectionActive,
            config: this.config
        };
    }

    /**
     * Clean up and destroy memory hardening
     */
    async destroy() {
        // Stop anti-dump monitoring
        this.dumpDetectionActive = false;
        
        // Deallocate all secure memory
        for (const [allocationId] of this.allocatedBlocks) {
            this.secureDeallocate(allocationId);
        }
        
        // Clear memory pool
        this.secureMemoryPool.forEach(block => {
            this.secureZero(block.data);
        });
        
        this.secureMemoryPool = [];
        this.allocatedBlocks.clear();
        this.canaryValues.clear();
        
        // Restore original constructors
        if (this.originalArray) {
            Array = this.originalArray;
        }
        
        console.log('Memory hardening destroyed');
    }
}

module.exports = { MemoryHardening }; 