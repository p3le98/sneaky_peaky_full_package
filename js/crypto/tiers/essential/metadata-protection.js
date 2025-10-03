"use strict";
// import { randomBytes, subtle } from 'crypto';
// import { v4 as uuidv4 } from 'uuid';
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetadataProtection = void 0;
/**
 * Metadata Protection for Essential Level
 *
 * Provides traffic analysis prevention through:
 * - Advanced message padding with variable block sizes
 * - Exponential distribution padding for non-uniform patterns
 * - Enhanced timing obfuscation with jitter and constant-time operations
 * - Metadata encryption with better key derivation
 * - Background noise generation for timing attack resistance
 */
class MetadataProtection {
    constructor() {
        // Enhanced padding configuration
        this.PADDING_STRATEGIES = {
            basic: {
                blockSizes: [256],
                minPadding: 50,
                maxPadding: 1024,
                distribution: 'uniform'
            },
            enhanced: {
                blockSizes: [256, 512, 1024],
                minPadding: 100,
                maxPadding: 2048,
                distribution: 'exponential'
            }
        };
        
        // Current strategy (can be upgraded)
        this.currentStrategy = this.PADDING_STRATEGIES.enhanced;
        
        // Enhanced timing protection configuration
        this.TIMING_CONFIG = {
            constantTime: true,                // Force constant-time operations
            baseDelayMs: 100,                 // Increased base delay
            maxJitterMs: 1000,                // Larger jitter range (was 750)
            adaptiveDelay: true,
            noiseFrequency: 0.15,             // 15% chance of noise (was 10%)
            backgroundNoise: true,            // Enable background noise
            backgroundNoiseInterval: 5000,   // Background noise every 5 seconds
            constantTimeOpsEnabled: true      // Enable constant-time string operations
        };
        
        // Traffic analysis countermeasures
        this.lastMessageTime = 0;
        this.messagePattern = [];
        this.patternMaxLength = 20;
        
        // Background noise management
        this.backgroundNoiseTimer = null;
        this.constantTimeBuffer = new Array(1000).fill(0); // For constant-time operations
    }
    /**
     * Initialize the metadata protection module
     */
    async initialize() {
        // Initialize pattern tracking
        this.resetTrafficPattern();
        
        // Start background noise if enabled
        if (this.TIMING_CONFIG.backgroundNoise) {
            this.startBackgroundNoise();
        }
    }
    /**
     * Protect a message by padding and adding metadata protection
     */
    async protectMessage(options) {
        const startTime = this.getHighResTime();
        
        // Generate a unique message ID
        const messageId = this.generateUUID();
        
        // Encrypt and embed metadata with constant-time operations
        const embeddedContent = await this.embedMetadataConstantTime(
            options.content, 
            options.metadata || {}, 
            messageId
        );
        
        // Apply enhanced padding strategy
        const { paddedContent, paddedLength, strategy } = this.applyEnhancedPadding(embeddedContent);
        
        // Calculate enhanced timing delay with larger jitter
        const delay = this.calculateEnhancedDelay();
        
        // Update traffic pattern
        this.updateTrafficPattern(paddedLength, delay);
        
        // Constant-time delay normalization
        if (this.TIMING_CONFIG.constantTime) {
            await this.constantTimeDelay(delay, startTime);
        } else {
            // Apply timing delay if necessary
            if (delay > 0) {
                await this.applyTimingDelay(delay);
            }
        }
        
        // Enhanced noise injection with background operations
        if (Math.random() < this.TIMING_CONFIG.noiseFrequency) {
            await this.injectEnhancedNoise();
        }
        
        return {
            content: paddedContent,
            paddedLength,
            messageId,
            paddingStrategy: strategy
        };
    }
    /**
     * Unprotect a message by removing padding and extracting metadata
     */
    async unprotectMessage(options) {
        // Remove padding
        const unpaddedContent = this.removePadding(options.content);
        // Extract metadata
        const { originalContent, metadata } = await this.extractMetadata(unpaddedContent, options.messageId);
        return {
            content: originalContent,
            metadata
        };
    }
    /**
     * Embed metadata with constant-time operations to prevent timing attacks
     */
    async embedMetadataConstantTime(content, metadata, messageId) {
        // Always perform the same number of operations regardless of input size
        const normalizedContent = this.normalizeStringLength(content, 1024);
        const normalizedMetadata = this.normalizeObjectSize(metadata);
        
        // Serialize metadata with constant-time string operations
        const metadataStr = this.constantTimeStringify({
            ...normalizedMetadata,
            _mid: messageId,
            _ts: Date.now()
        });
        
        // Encrypt metadata with timing-attack-resistant operations
        const metadataKey = await this.deriveMetadataKeyConstantTime(messageId);
        const iv = this.getRandomBytes(12);
        const encryptedMetadata = await this.encryptMetadataConstantTime(metadataStr, metadataKey, iv);
        
        // Encode IV and encrypted metadata in base64 with constant-time encoding
        const encodedIV = this.constantTimeBase64Encode(iv);
        const encodedMetadata = this.constantTimeBase64Encode(new Uint8Array(encryptedMetadata));
        
        // Format: content + separator + IV + separator + encrypted metadata
        return `${normalizedContent}|METADATA|${encodedIV}|${encodedMetadata}`;
    }
    /**
     * Normalize string length for constant-time operations
     */
    normalizeStringLength(str, targetLength) {
        const currentLength = str.length;
        
        if (currentLength >= targetLength) {
            return str.substring(0, targetLength);
        }
        
        // Pad with random characters to target length
        const padding = this.generateSecurePadding(targetLength - currentLength);
        return str + '|NORM|' + padding;
    }
    /**
     * Normalize object size for constant-time operations
     */
    normalizeObjectSize(obj) {
        const normalized = { ...obj };
        
        // Ensure we always have the same number of properties
        const requiredProps = ['type', 'priority', 'timestamp', 'extra1', 'extra2'];
        requiredProps.forEach(prop => {
            if (!(prop in normalized)) {
                normalized[prop] = this.generateRandomProperty();
            }
        });
        
        return normalized;
    }
    /**
     * Generate a random property value for normalization
     */
    generateRandomProperty() {
        const types = ['string', 'number', 'boolean'];
        const type = types[Math.floor(Math.random() * types.length)];
        
        switch (type) {
            case 'string':
                return this.generateRandomPadding(16);
            case 'number':
                return Math.floor(Math.random() * 1000);
            case 'boolean':
                return Math.random() > 0.5;
            default:
                return null;
        }
    }
    /**
     * Constant-time JSON stringify
     */
    constantTimeStringify(obj) {
        // Perform consistent number of operations
        const keys = Object.keys(obj).sort(); // Always sort for consistency
        const pairs = [];
        
        // Always process exactly 10 keys (pad or truncate)
        for (let i = 0; i < 10; i++) {
            const key = keys[i] || `dummy_${i}`;
            const value = obj[key] || this.generateRandomProperty();
            pairs.push(`"${key}":${JSON.stringify(value)}`);
        }
        
        return `{${pairs.join(',')}}`;
    }
    /**
     * Constant-time base64 encoding
     */
    constantTimeBase64Encode(data) {
        // Normalize data length
        const normalizedData = new Uint8Array(128); // Fixed size buffer
        const actualLength = Math.min(data.length, 128);
        
        // Copy data and fill remainder with random
        normalizedData.set(data.slice(0, actualLength));
        for (let i = actualLength; i < 128; i++) {
            normalizedData[i] = Math.floor(Math.random() * 256);
        }
        
        // Encode with consistent operations
        let result = '';
        for (let i = 0; i < normalizedData.length; i += 3) {
            // Always process 3 bytes at a time
            const byte1 = normalizedData[i] || 0;
            const byte2 = normalizedData[i + 1] || 0;
            const byte3 = normalizedData[i + 2] || 0;
            
            const combined = (byte1 << 16) | (byte2 << 8) | byte3;
            
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
            result += chars[(combined >> 18) & 63];
            result += chars[(combined >> 12) & 63];
            result += chars[(combined >> 6) & 63];
            result += chars[combined & 63];
        }
        
        return result.substring(0, Math.ceil(actualLength * 4 / 3));
    }
    /**
     * Derive metadata key with constant-time operations
     */
    async deriveMetadataKeyConstantTime(messageId) {
        // Normalize message ID length
        const normalizedId = this.normalizeStringLength(messageId, 64);
        
        const encoder = new TextEncoder();
        const keyMaterial = encoder.encode(normalizedId + Date.now().toString().padStart(13, '0'));
        
        // Import as raw key material
        const baseKey = await window.crypto.subtle.importKey(
            'raw',
            keyMaterial,
            { name: 'PBKDF2' },
            false,
            ['deriveBits', 'deriveKey']
        );
        
        // Derive the actual encryption key with consistent iterations
        return window.crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: encoder.encode('metadata-protection-salt-v2'.padEnd(32, '0')),
                iterations: 10000, // Fixed iterations for timing consistency
                hash: 'SHA-256'
            },
            baseKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    }
    /**
     * Encrypt metadata with constant-time operations
     */
    async encryptMetadataConstantTime(metadataStr, key, iv) {
        const encoder = new TextEncoder();
        
        // Normalize data length for consistent timing
        const normalizedStr = metadataStr.padEnd(512, ' ');
        const data = encoder.encode(normalizedStr);
        
        return window.crypto.subtle.encrypt({
            name: 'AES-GCM',
            iv
        }, key, data);
    }
    /**
     * Calculate enhanced timing delay with larger jitter and constant-time elements
     */
    calculateEnhancedDelay() {
        const now = Date.now();
        const timeSinceLastMessage = now - this.lastMessageTime;
        
        let baseDelay = this.TIMING_CONFIG.baseDelayMs;
        
        // Enhanced adaptive delay with more sophisticated logic
        if (this.TIMING_CONFIG.adaptiveDelay) {
            if (timeSinceLastMessage < 500) {
                // Very rapid messages - significant delay increase
                baseDelay *= 3;
            } else if (timeSinceLastMessage < 1000) {
                // Rapid messages - moderate delay increase
                baseDelay *= 2;
            } else if (timeSinceLastMessage > 30000) {
                // Very long gaps - reduce delay more aggressively
                baseDelay *= 0.3;
            } else if (timeSinceLastMessage > 10000) {
                // Long gaps - reduce delay
                baseDelay *= 0.6;
            }
        }
        
        // Enhanced jitter with wider range
        const jitterRange = this.TIMING_CONFIG.maxJitterMs;
        const jitter = Math.floor(Math.random() * jitterRange);
        
        // Add pattern-based noise
        const patternNoise = this.calculatePatternNoise();
        
        this.lastMessageTime = now;
        return Math.floor(baseDelay + jitter + patternNoise);
    }
    /**
     * Calculate noise based on message patterns to confuse analysis
     */
    calculatePatternNoise() {
        if (this.messagePattern.length < 3) {
            return 0;
        }
        
        // Analyze recent pattern
        const recentPattern = this.messagePattern.slice(-3);
        const avgDelay = recentPattern.reduce((sum, p) => sum + p.delay, 0) / recentPattern.length;
        const avgSize = recentPattern.reduce((sum, p) => sum + p.size, 0) / recentPattern.length;
        
        // Add inversely correlated noise
        const sizeNoise = (1000 - avgSize) * 0.1;
        const delayNoise = (500 - avgDelay) * 0.2;
        
        return Math.max(0, Math.floor(sizeNoise + delayNoise));
    }
    /**
     * Constant-time delay that normalizes operation duration
     */
    async constantTimeDelay(targetDelay, operationStartTime) {
        const operationDuration = this.getHighResTime() - operationStartTime;
        const minOperationTime = 100; // Minimum 100ms for all operations
        
        // Calculate normalized delay
        const normalizedDelay = Math.max(targetDelay, minOperationTime - operationDuration);
        
        if (normalizedDelay > 0) {
            await this.applyTimingDelay(normalizedDelay);
        }
        
        // Additional constant-time operation to mask timing
        await this.performConstantTimeOperation();
    }
    /**
     * Perform a constant-time operation to mask timing variations
     */
    async performConstantTimeOperation() {
        // Perform consistent computation regardless of other factors
        let dummy = 0;
        for (let i = 0; i < this.constantTimeBuffer.length; i++) {
            this.constantTimeBuffer[i] = (this.constantTimeBuffer[i] + i) % 256;
            dummy += this.constantTimeBuffer[i];
        }
        
        // Small random delay to add entropy
        await this.applyTimingDelay(5 + Math.floor(Math.random() * 10));
        
        return dummy; // Return value to prevent optimization
    }
    /**
     * Inject enhanced noise with background computational operations
     */
    async injectEnhancedNoise() {
        const operations = [
            () => this.performCryptoNoise(),
            () => this.performMemoryNoise(),
            () => this.performNetworkNoise(),
            () => this.performComputationalNoise()
        ];
        
        // Randomly select 1-3 operations
        const numOps = 1 + Math.floor(Math.random() * 3);
        const selectedOps = [];
        
        for (let i = 0; i < numOps; i++) {
            const opIndex = Math.floor(Math.random() * operations.length);
            selectedOps.push(operations[opIndex]);
        }
        
        // Execute operations in parallel
        await Promise.all(selectedOps.map(op => op()));
    }
    /**
     * Generate cryptographic noise operations
     */
    async performCryptoNoise() {
        // Generate some random keys to create crypto timing noise
        const noiseData = crypto.getRandomValues(new Uint8Array(32));
        const noiseKey = await crypto.subtle.importKey(
            'raw',
            noiseData,
            { name: 'AES-GCM' },
            false,
            ['encrypt']
        );
        
        // Perform dummy encryption
        const dummyData = crypto.getRandomValues(new Uint8Array(64));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        
        try {
            await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, noiseKey, dummyData);
        } catch (error) {
            // Ignore errors, this is just noise
        }
    }
    /**
     * Generate memory access noise
     */
    async performMemoryNoise() {
        // Create memory access patterns
        const noiseBuffer = new Array(500);
        for (let i = 0; i < noiseBuffer.length; i++) {
            noiseBuffer[i] = Math.random() * 1000;
        }
        
        // Random memory access pattern
        let sum = 0;
        for (let i = 0; i < 100; i++) {
            const index = Math.floor(Math.random() * noiseBuffer.length);
            sum += noiseBuffer[index];
            noiseBuffer[index] = sum % 1000;
        }
        
        await this.applyTimingDelay(10 + Math.floor(Math.random() * 20));
    }
    /**
     * Generate network-like noise
     */
    async performNetworkNoise() {
        // Simulate network operations without actual network calls
        const simulatedLatency = 50 + Math.floor(Math.random() * 100);
        const simulatedData = new Array(200).fill(0).map(() => Math.random());
        
        // Process "data"
        let processed = 0;
        for (const value of simulatedData) {
            processed += Math.sin(value) * Math.cos(value);
        }
        
        await this.applyTimingDelay(simulatedLatency);
        return processed;
    }
    /**
     * Generate computational noise
     */
    async performComputationalNoise() {
        // Perform mathematical operations with random complexity
        const iterations = 500 + Math.floor(Math.random() * 1000);
        let result = Math.PI;
        
        for (let i = 0; i < iterations; i++) {
            result = Math.sin(result) + Math.cos(result * 0.1);
            if (i % 100 === 0) {
                result = Math.abs(result);
            }
        }
        
        await this.applyTimingDelay(Math.floor(result * 10) % 50);
        return result;
    }
    /**
     * Start background noise generation
     */
    startBackgroundNoise() {
        this.backgroundNoiseTimer = setInterval(async () => {
            if (Math.random() < 0.7) { // 70% chance of background noise
                await this.performConstantTimeOperation();
            }
        }, this.TIMING_CONFIG.backgroundNoiseInterval);
    }
    /**
     * Stop background noise generation
     */
    stopBackgroundNoise() {
        if (this.backgroundNoiseTimer) {
            clearInterval(this.backgroundNoiseTimer);
            this.backgroundNoiseTimer = null;
        }
    }
    /**
     * Get high resolution timestamp
     */
    getHighResTime() {
        return performance.now();
    }
    /**
     * Apply enhanced padding with variable block sizes and exponential distribution
     */
    applyEnhancedPadding(content) {
        const contentLength = content.length;
        const strategy = this.currentStrategy;
        
        // Select random block size from available sizes
        const blockSize = strategy.blockSizes[
            Math.floor(Math.random() * strategy.blockSizes.length)
        ];
        
        // Calculate base target length
        const baseTargetLength = Math.ceil(contentLength / blockSize) * blockSize;
        
        // Add additional padding based on distribution
        let additionalPadding;
        if (strategy.distribution === 'exponential') {
            // Exponential distribution for non-uniform padding
            additionalPadding = this.exponentialRandom(
                strategy.minPadding, 
                strategy.maxPadding
            );
        } else {
            // Uniform distribution (fallback)
            additionalPadding = Math.floor(
                Math.random() * (strategy.maxPadding - strategy.minPadding) + strategy.minPadding
            );
        }
        
        const targetLength = Math.min(
            baseTargetLength + additionalPadding,
            contentLength + strategy.maxPadding
        );
        
        const paddingLength = targetLength - contentLength;
        
        // Generate cryptographically secure random padding
        const padding = this.generateSecurePadding(paddingLength);
        
        // Format: content + separator + padding_info + separator + padding
        const paddingInfo = JSON.stringify({
            length: paddingLength,
            blockSize: blockSize,
            distribution: strategy.distribution,
            timestamp: Date.now()
        });
        
        return {
            paddedContent: `${content}|EPAD|${paddingInfo}|${padding}`,
            paddedLength: targetLength,
            strategy: strategy.distribution
        };
    }
    /**
     * Generate exponentially distributed random number
     */
    exponentialRandom(min, max) {
        // Lambda parameter for exponential distribution (adjust for desired skew)
        const lambda = 0.5;
        
        // Generate exponential random number
        const u = Math.random();
        const exponential = -Math.log(u) / lambda;
        
        // Scale to desired range
        const scaled = min + (exponential / 10) * (max - min);
        
        // Clamp to range
        return Math.max(min, Math.min(max, Math.floor(scaled)));
    }
    /**
     * Generate cryptographically secure padding
     */
    generateSecurePadding(length) {
        if (length <= 0) return '';
        
        // Use crypto-secure random bytes for padding
        const randomBytes = crypto.getRandomValues(new Uint8Array(length));
        
        // Convert to base64 for text compatibility
        return btoa(String.fromCharCode(...randomBytes));
    }
    /**
     * Remove enhanced padding from padded content
     */
    removePadding(paddedContent) {
        // Check for enhanced padding format
        const enhancedParts = paddedContent.split('|EPAD|');
        if (enhancedParts.length >= 2) {
            return enhancedParts[0]; // Return original content
        }
        
        // Fallback to legacy padding format
        const legacyParts = paddedContent.split('|PAD|');
        if (legacyParts.length >= 2) {
            return legacyParts[0];
        }
        
        // No padding found, return original content
        return paddedContent;
    }
    /**
     * Calculate adaptive message delivery delay
     */
    calculateAdaptiveDelay() {
        const now = Date.now();
        const timeSinceLastMessage = now - this.lastMessageTime;
        
        let baseDelay = this.TIMING_CONFIG.baseDelayMs;
        
        // Adaptive delay based on message frequency
        if (this.TIMING_CONFIG.adaptiveDelay) {
            if (timeSinceLastMessage < 1000) {
                // Rapid messages - add more delay
                baseDelay *= 2;
            } else if (timeSinceLastMessage > 10000) {
                // Long gaps - reduce delay
                baseDelay *= 0.5;
            }
        }
        
        // Add random jitter
        const jitter = Math.floor(Math.random() * this.TIMING_CONFIG.maxJitterMs);
        
        this.lastMessageTime = now;
        return Math.floor(baseDelay + jitter);
    }
    /**
     * Update traffic pattern for analysis
     */
    updateTrafficPattern(messageSize, delay) {
        const pattern = {
            size: messageSize,
            delay: delay,
            timestamp: Date.now()
        };
        
        this.messagePattern.push(pattern);
        
        // Keep pattern history limited
        if (this.messagePattern.length > this.patternMaxLength) {
            this.messagePattern.shift();
        }
    }
    /**
     * Reset traffic pattern tracking
     */
    resetTrafficPattern() {
        this.messagePattern = [];
        this.lastMessageTime = Date.now();
    }
    /**
     * Inject random noise to confuse traffic analysis
     */
    async injectRandomNoise() {
        const noiseDelay = Math.floor(Math.random() * 200) + 50; // 50-250ms
        return new Promise(resolve => {
            setTimeout(() => {
                // Perform a small computation to create timing noise
                let dummy = 0;
                for (let i = 0; i < 1000; i++) {
                    dummy += Math.random();
                }
                resolve(dummy);
            }, noiseDelay);
        });
    }
    /**
     * Apply timing delay for message delivery
     */
    async applyTimingDelay(delayMs) {
        return new Promise(resolve => setTimeout(resolve, delayMs));
    }
    /**
     * Extract and decrypt metadata from the message
     */
    async extractMetadata(content, messageId) {
        // Split content and metadata
        const parts = content.split('|METADATA|');
        if (parts.length < 3) {
            // No metadata found, return original content
            return {
                originalContent: content,
                metadata: {}
            };
        }
        const originalContent = parts[0];
        const encodedIV = parts[1];
        const encodedMetadata = parts[2];
        // Decode IV and encrypted metadata
        const iv = this.base64ToArrayBuffer(encodedIV);
        const encryptedMetadata = this.base64ToArrayBuffer(encodedMetadata);
        // Derive metadata key
        const metadataKey = await this.deriveMetadataKey(messageId);
        // Decrypt metadata
        const metadataStr = await this.decryptMetadata(encryptedMetadata, metadataKey, iv);
        // Parse metadata
        const metadata = JSON.parse(metadataStr);
        // Remove internal properties
        delete metadata._mid;
        delete metadata._ts;
        return {
            originalContent,
            metadata
        };
    }
    /**
     * Derive a stronger key for metadata encryption
     */
    async deriveMetadataKey(messageId) {
        // Use message ID as the base for the key with enhanced derivation
        const encoder = new TextEncoder();
        const keyMaterial = encoder.encode(messageId + Date.now().toString());
        
        // Import as raw key material
        const baseKey = await window.crypto.subtle.importKey(
            'raw',
            keyMaterial,
            { name: 'PBKDF2' },
            false,
            ['deriveBits', 'deriveKey']
        );
        
        // Derive the actual encryption key with higher iterations
        return window.crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: encoder.encode('metadata-protection-salt-v2'),
                iterations: 10000, // Increased from 1000
                hash: 'SHA-256'
            },
            baseKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    }
    /**
     * Encrypt metadata with AES-GCM
     */
    async encryptMetadata(metadataStr, key, iv) {
        const encoder = new TextEncoder();
        const data = encoder.encode(metadataStr);
        return window.crypto.subtle.encrypt({
            name: 'AES-GCM',
            iv
        }, key, data);
    }
    /**
     * Decrypt metadata with AES-GCM
     */
    async decryptMetadata(encryptedMetadata, key, iv) {
        const decrypted = await window.crypto.subtle.decrypt({
            name: 'AES-GCM',
            iv
        }, key, encryptedMetadata);
        const decoder = new TextDecoder();
        return decoder.decode(decrypted);
    }
    /**
     * Generate a random UUID
     */
    generateUUID() {
        // Simple UUID v4 implementation
        const bytes = this.getRandomBytes(16);
        bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
        bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant
        return [
            this.byteToHex(bytes, 0, 4),
            this.byteToHex(bytes, 4, 6),
            this.byteToHex(bytes, 6, 8),
            this.byteToHex(bytes, 8, 10),
            this.byteToHex(bytes, 10, 16)
        ].join('-');
    }
    /**
     * Convert bytes to hex string
     */
    byteToHex(bytes, start, end) {
        const hexChars = [];
        for (let i = start; i < end; i++) {
            const byte = bytes[i];
            hexChars.push((byte >>> 4).toString(16));
            hexChars.push((byte & 0xF).toString(16));
        }
        return hexChars.join('');
    }
    /**
     * Get random bytes using the Web Crypto API
     */
    getRandomBytes(length) {
        return window.crypto.getRandomValues(new Uint8Array(length));
    }
    /**
     * Convert ArrayBuffer to Base64 string
     */
    arrayBufferToBase64(buffer) {
        const bytes = new Uint8Array(buffer);
        let binary = '';
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return window.btoa(binary);
    }
    /**
     * Convert Base64 string to ArrayBuffer
     */
    base64ToArrayBuffer(base64) {
        const binary_string = window.atob(base64);
        const len = binary_string.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
            bytes[i] = binary_string.charCodeAt(i);
        }
        return bytes.buffer;
    }
    /**
     * Clean up resources
     */
    async destroy() {
        // Stop background noise generation
        this.stopBackgroundNoise();
        
        // Reset traffic pattern tracking
        this.resetTrafficPattern();
        
        // Clear timing configurations
        this.lastMessageTime = 0;
        this.messagePattern = [];
        
        console.log('Metadata protection destroyed');
    }
}
exports.MetadataProtection = MetadataProtection;
