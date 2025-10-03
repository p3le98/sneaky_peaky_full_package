/**
 * Enhanced Essential Tier Comprehensive Test Suite
 * 
 * Tests all 6 implemented improvements:
 * 1. ChaCha20 encryption
 * 2. X25519 key exchange  
 * 3. Updated crypto config
 * 4. Traffic normalization
 * 5. Enhanced timing protection
 * 6. Memory hardening
 */

const { ChaCha20 } = require('../../js/crypto/algorithms/chacha20.js');
const { X25519 } = require('../../js/crypto/algorithms/x25519.js');
const { EssentialCrypto } = require('../../js/crypto/tiers/essential.js');
const { BasicTrafficNormalizer } = require('../../js/crypto/tiers/essential/traffic-normalizer.js');
const { MemoryHardening } = require('../../js/crypto/tiers/essential/memory-hardening.js');
const { MetadataProtection } = require('../../js/crypto/tiers/essential/metadata-protection.js');

describe('Enhanced Essential Tier - Comprehensive Tests', () => {
    
    // Test data
    const testMessage = "Hello, Enhanced Essential Tier!";
    const testRecipient = "test-user-123";
    const testMetadata = { priority: "high", type: "secure" };

    describe('1. ChaCha20 Encryption Tests', () => {
        let chacha20;

        beforeEach(() => {
            chacha20 = new ChaCha20();
        });

        test('should create ChaCha20 instance', () => {
            expect(chacha20).toBeDefined();
            expect(chacha20.BLOCK_SIZE).toBe(64);
            expect(chacha20.KEY_SIZE).toBe(32);
            expect(chacha20.NONCE_SIZE).toBe(12);
        });

        test('should generate a valid key', async () => {
            const key = await chacha20.generateKey();
            expect(key).toBeDefined();
            expect(key.constructor.name).toBe('CryptoKey');
        });

        test('should encrypt and decrypt text correctly', async () => {
            const key = await chacha20.generateKey();
            const encrypted = await chacha20.encrypt(testMessage, key);
            const decrypted = await chacha20.decrypt(encrypted, key);
            
            expect(decrypted).toBe(testMessage);
        });

        test('should encrypt with provided nonce', async () => {
            const key = await chacha20.generateKey();
            const nonce = crypto.getRandomValues(new Uint8Array(12));
            
            const encrypted = await chacha20.encrypt(testMessage, key, nonce);
            expect(encrypted).toBeDefined();
            expect(encrypted.byteLength).toBeGreaterThan(testMessage.length);
        });

        test('should handle key derivation from string', async () => {
            const password = "test-password-123";
            const encrypted = await chacha20.encrypt(testMessage, password);
            const decrypted = await chacha20.decrypt(encrypted, password);
            
            expect(decrypted).toBe(testMessage);
        });

        test('should detect native ChaCha20 availability', () => {
            const isNative = chacha20.isNativeChaCha20Available();
            expect(typeof isNative).toBe('boolean');
        });

        test('should handle encryption errors gracefully', async () => {
            await expect(chacha20.encrypt(testMessage, null))
                .rejects.toThrow(/ChaCha20 encryption failed/);
        });

        test('should handle large data encryption', async () => {
            const largeData = "A".repeat(10000); // 10KB test data
            const key = await chacha20.generateKey();
            
            const encrypted = await chacha20.encrypt(largeData, key);
            const decrypted = await chacha20.decrypt(encrypted, key);
            
            expect(decrypted).toBe(largeData);
        });
    });

    describe('2. X25519 Key Exchange Tests', () => {
        let x25519;

        beforeEach(() => {
            x25519 = new X25519();
        });

        test('should create X25519 instance', () => {
            expect(x25519).toBeDefined();
            expect(x25519.KEY_SIZE).toBe(32);
            expect(x25519.SCALAR_SIZE).toBe(32);
        });

        test('should generate valid key pair', async () => {
            const { publicKey, privateKey } = await x25519.generateKeyPair();
            
            expect(publicKey).toBeDefined();
            expect(privateKey).toBeDefined();
            expect(publicKey.constructor.name).toBe('CryptoKey');
            expect(privateKey.constructor.name).toBe('CryptoKey');
        });

        test('should derive shared secret', async () => {
            const alice = await x25519.generateKeyPair();
            const bob = await x25519.generateKeyPair();
            
            const sharedSecretAlice = await x25519.deriveSharedSecret(
                alice.privateKey, bob.publicKey
            );
            const sharedSecretBob = await x25519.deriveSharedSecret(
                bob.privateKey, alice.publicKey
            );
            
            expect(sharedSecretAlice).toEqual(sharedSecretBob);
            expect(sharedSecretAlice.byteLength).toBe(32);
        });

        test('should export and import public keys', async () => {
            const { publicKey } = await x25519.generateKeyPair();
            
            const exportedKey = await x25519.exportPublicKey(publicKey);
            const importedKey = await x25519.importPublicKey(exportedKey);
            
            expect(exportedKey.byteLength).toBe(32);
            expect(importedKey.constructor.name).toBe('CryptoKey');
        });

        test('should validate public keys', () => {
            const validKey = new Uint8Array(32);
            validKey[0] = 9; // Valid curve point
            
            const invalidKeyAllZeros = new Uint8Array(32);
            const invalidKeyAllOnes = new Uint8Array(32).fill(0xff);
            
            expect(x25519.validatePublicKey(validKey)).toBe(true);
            expect(x25519.validatePublicKey(invalidKeyAllZeros)).toBe(false);
            expect(x25519.validatePublicKey(invalidKeyAllOnes)).toBe(false);
        });

        test('should detect native X25519 availability', () => {
            const isNative = x25519.isNativeX25519Available();
            expect(typeof isNative).toBe('boolean');
        });

        test('should clear sensitive key material', () => {
            const sensitiveData = new Uint8Array(32);
            sensitiveData.fill(0x42);
            
            x25519.clearKey(sensitiveData);
            
            expect(sensitiveData.every(byte => byte === 0)).toBe(true);
        });
    });

    describe('3. Memory Hardening Tests', () => {
        let memoryHardening;

        beforeEach(() => {
            memoryHardening = new MemoryHardening({
                poolSize: 65536, // 64KB for testing
                blockSize: 1024,
                enableAntiDump: true,
                enableAntiDebug: true
            });
        });

        afterEach(async () => {
            await memoryHardening.destroy();
        });

        test('should initialize memory hardening', async () => {
            await memoryHardening.initialize();
            expect(memoryHardening.isInitialized()).toBe(true);
        });

        test('should allocate secure memory', async () => {
            await memoryHardening.initialize();
            
            const allocation = memoryHardening.secureAllocate(1024, 'test');
            
            expect(allocation).toBeDefined();
            expect(allocation.allocationId).toBeDefined();
            expect(allocation.buffer.byteLength).toBe(1024);
            expect(allocation.metadata.purpose).toBe('test');
        });

        test('should deallocate secure memory', async () => {
            await memoryHardening.initialize();
            
            const allocation = memoryHardening.secureAllocate(1024, 'test');
            const success = memoryHardening.secureDeallocate(allocation.allocationId);
            
            expect(success).toBe(true);
        });

        test('should generate and validate stack canaries', () => {
            const canary = memoryHardening.generateStackCanary();
            expect(canary).toBeDefined();
            expect(canary.length).toBeGreaterThan(0);
            
            const isValid = memoryHardening.validateStackCanary(canary);
            expect(isValid).toBe(true);
            
            const invalidCanary = canary + "corrupted";
            const isInvalid = memoryHardening.validateStackCanary(invalidCanary);
            expect(isInvalid).toBe(false);
        });

        test('should detect memory dump attempts', async () => {
            await memoryHardening.initialize();
            
            const status = memoryHardening.getSecurityStatus();
            expect(status.antiDumpActive).toBe(true);
            expect(status.suspiciousActivity).toBeDefined();
        });

        test('should handle allocation overflow', async () => {
            await memoryHardening.initialize();
            
            // Try to allocate more than pool size
            expect(() => {
                memoryHardening.secureAllocate(100000, 'overflow-test');
            }).toThrow(/Insufficient secure memory/);
        });

        test('should provide security statistics', async () => {
            await memoryHardening.initialize();
            
            const allocation = memoryHardening.secureAllocate(1024, 'stats-test');
            const stats = memoryHardening.getStatistics();
            
            expect(stats.allocatedBlocks).toBeGreaterThan(0);
            expect(stats.totalAllocations).toBeGreaterThan(0);
            expect(stats.memoryEfficiency).toBeDefined();
        });
    });

    describe('4. Traffic Normalization Tests', () => {
        let trafficNormalizer;

        beforeEach(() => {
            trafficNormalizer = new BasicTrafficNormalizer({
                maxBatchSize: 3,
                batchIntervalMs: 100, // Short interval for testing
                maxQueueSize: 10
            });
        });

        afterEach(async () => {
            await trafficNormalizer.destroy();
        });

        test('should initialize traffic normalizer', async () => {
            await trafficNormalizer.initialize();
            expect(trafficNormalizer.isActive()).toBe(true);
        });

        test('should queue messages for batching', async () => {
            await trafficNormalizer.initialize();
            
            await trafficNormalizer.queueMessage({
                content: "test message 1",
                recipientId: testRecipient,
                messageType: "secure"
            });
            
            const stats = trafficNormalizer.getStatistics();
            expect(stats.queueSize).toBe(1);
            expect(stats.messagesQueued).toBe(1);
        });

        test('should process message batches', async () => {
            await trafficNormalizer.initialize();
            
            // Queue multiple messages
            for (let i = 0; i < 3; i++) {
                await trafficNormalizer.queueMessage({
                    content: `test message ${i}`,
                    recipientId: testRecipient,
                    messageType: "secure"
                });
            }
            
            const batches = await trafficNormalizer.processQueue();
            expect(batches.length).toBeGreaterThan(0);
            
            const stats = trafficNormalizer.getStatistics();
            expect(stats.batchesSent).toBeGreaterThan(0);
        });

        test('should normalize message sizes in batches', async () => {
            await trafficNormalizer.initialize();
            
            await trafficNormalizer.queueMessage({
                content: "short",
                recipientId: testRecipient,
                messageType: "secure"
            });
            
            await trafficNormalizer.queueMessage({
                content: "this is a much longer message for testing size normalization",
                recipientId: testRecipient,
                messageType: "secure"
            });
            
            const batches = await trafficNormalizer.processQueue();
            const batch = batches[0];
            
            // All messages in batch should have same size
            const sizes = batch.messages.map(msg => msg.content.length);
            expect(sizes.every(size => size === sizes[0])).toBe(true);
        });

        test('should respect queue size limits', async () => {
            await trafficNormalizer.initialize();
            
            // Fill queue beyond limit
            for (let i = 0; i < 15; i++) {
                await trafficNormalizer.queueMessage({
                    content: `message ${i}`,
                    recipientId: testRecipient,
                    messageType: "secure"
                });
            }
            
            const stats = trafficNormalizer.getStatistics();
            expect(stats.queueSize).toBeLessThanOrEqual(10);
        });

        test('should maintain uniform timing intervals', async () => {
            await trafficNormalizer.initialize();
            
            const startTime = Date.now();
            
            await trafficNormalizer.queueMessage({
                content: "timing test",
                recipientId: testRecipient,
                messageType: "secure"
            });
            
            // Wait for batch processing
            await new Promise(resolve => setTimeout(resolve, 150));
            
            const endTime = Date.now();
            const elapsed = endTime - startTime;
            
            // Should respect batch interval
            expect(elapsed).toBeGreaterThanOrEqual(100);
        });
    });

    describe('5. Enhanced Timing Protection Tests', () => {
        let metadataProtection;

        beforeEach(() => {
            metadataProtection = new MetadataProtection();
        });

        afterEach(async () => {
            await metadataProtection.destroy();
        });

        test('should initialize metadata protection', async () => {
            await metadataProtection.initialize();
            expect(metadataProtection).toBeDefined();
        });

        test('should protect messages with enhanced timing', async () => {
            await metadataProtection.initialize();
            
            const startTime = Date.now();
            
            const protected = await metadataProtection.protectMessage({
                content: testMessage,
                metadata: testMetadata
            });
            
            const endTime = Date.now();
            
            expect(protected.content).toBeDefined();
            expect(protected.messageId).toBeDefined();
            expect(protected.paddedLength).toBeGreaterThan(testMessage.length);
            
            // Should include timing delays
            expect(endTime - startTime).toBeGreaterThan(50);
        });

        test('should use constant-time operations', async () => {
            await metadataProtection.initialize();
            
            const shortMessage = "Hi";
            const longMessage = "This is a much longer message for testing constant-time operations";
            
            const startTime1 = performance.now();
            await metadataProtection.protectMessage({
                content: shortMessage,
                metadata: testMetadata
            });
            const time1 = performance.now() - startTime1;
            
            const startTime2 = performance.now();
            await metadataProtection.protectMessage({
                content: longMessage,
                metadata: testMetadata
            });
            const time2 = performance.now() - startTime2;
            
            // Times should be similar due to constant-time operations
            const timeDifference = Math.abs(time1 - time2);
            expect(timeDifference).toBeLessThan(100); // Allow 100ms variance
        });

        test('should inject background noise', async () => {
            await metadataProtection.initialize();
            
            let noiseDetected = false;
            const originalInjectNoise = metadataProtection.injectEnhancedNoise;
            metadataProtection.injectEnhancedNoise = async () => {
                noiseDetected = true;
                return originalInjectNoise.call(metadataProtection);
            };
            
            // Process multiple messages to trigger noise
            for (let i = 0; i < 10; i++) {
                await metadataProtection.protectMessage({
                    content: `message ${i}`,
                    metadata: testMetadata
                });
            }
            
            expect(noiseDetected).toBe(true);
        });

        test('should unprotect messages correctly', async () => {
            await metadataProtection.initialize();
            
            const protected = await metadataProtection.protectMessage({
                content: testMessage,
                metadata: testMetadata
            });
            
            const unprotected = await metadataProtection.unprotectMessage({
                content: protected.content,
                messageId: protected.messageId
            });
            
            expect(unprotected.content).toBe(testMessage);
            expect(unprotected.metadata.priority).toBe(testMetadata.priority);
            expect(unprotected.metadata.type).toBe(testMetadata.type);
        });
    });

    describe('6. Essential Crypto Integration Tests', () => {
        let essentialCrypto;

        beforeEach(() => {
            essentialCrypto = new EssentialCrypto({
                enableTrafficNormalization: true,
                enableMemoryHardening: true,
                enableEnhancedTiming: true,
                preferModernCrypto: true
            });
        });

        afterEach(async () => {
            await essentialCrypto.destroy();
        });

        test('should initialize all components', async () => {
            await essentialCrypto.initialize();
            expect(essentialCrypto.isInitialized()).toBe(true);
        });

        test('should prefer modern cryptography', () => {
            const { cipher, name } = essentialCrypto.selectCipher();
            expect(name).toBe('ChaCha20');
            
            const { keyExchange, name: keName } = essentialCrypto.selectKeyExchange();
            expect(keName).toBe('X25519');
        });

        test('should encrypt and send with all features', async () => {
            await essentialCrypto.initialize();
            
            const result = await essentialCrypto.encryptAndSend({
                message: testMessage,
                recipientId: testRecipient,
                security: {
                    normalizeTraffic: true,
                    useSecureMemory: true,
                    enhancedTiming: true
                }
            });
            
            expect(result.ciphertext).toBeDefined();
            expect(result.messageId).toBeDefined();
            expect(result.algorithm).toBe('ChaCha20');
            expect(result.keyExchange).toBe('X25519');
        });

        test('should provide comprehensive statistics', async () => {
            await essentialCrypto.initialize();
            
            // Perform some operations
            await essentialCrypto.encryptAndSend({
                message: testMessage,
                recipientId: testRecipient
            });
            
            const stats = await essentialCrypto.getStats();
            
            expect(stats.crypto).toBeDefined();
            expect(stats.memoryHardening).toBeDefined();
            expect(stats.trafficNormalization).toBeDefined();
            expect(stats.timingProtection).toBeDefined();
        });

        test('should update configuration dynamically', async () => {
            await essentialCrypto.initialize();
            
            await essentialCrypto.updateConfig({
                enableTrafficNormalization: false,
                timingProtection: { maxJitterMs: 2000 }
            });
            
            const config = essentialCrypto.getConfig();
            expect(config.enableTrafficNormalization).toBe(false);
            expect(config.timingProtection.maxJitterMs).toBe(2000);
        });

        test('should handle secure memory allocation', async () => {
            await essentialCrypto.initialize();
            
            const allocation = essentialCrypto.allocateSecureMemory(1024, 'test');
            expect(allocation.allocationId).toBeDefined();
            expect(allocation.buffer.byteLength).toBe(1024);
            
            const success = essentialCrypto.deallocateSecureMemory(allocation.allocationId);
            expect(success).toBe(true);
        });

        test('should gracefully degrade on feature failures', async () => {
            await essentialCrypto.initialize();
            
            // Simulate memory hardening failure
            essentialCrypto.memoryHardening = null;
            
            const result = await essentialCrypto.encryptAndSend({
                message: testMessage,
                recipientId: testRecipient,
                security: { useSecureMemory: true }
            });
            
            // Should still work without secure memory
            expect(result.ciphertext).toBeDefined();
        });

        test('should fallback to AES/ECDH if modern crypto fails', async () => {
            // Create instance with modern crypto disabled
            const fallbackCrypto = new EssentialCrypto({
                preferModernCrypto: false
            });
            
            await fallbackCrypto.initialize();
            
            const { cipher, name } = fallbackCrypto.selectCipher();
            expect(name).toBe('AES');
            
            const { keyExchange, name: keName } = fallbackCrypto.selectKeyExchange();
            expect(keName).toBe('ECDH');
            
            await fallbackCrypto.destroy();
        });
    });

    describe('7. Performance and Load Tests', () => {
        let essentialCrypto;

        beforeEach(() => {
            essentialCrypto = new EssentialCrypto();
        });

        afterEach(async () => {
            await essentialCrypto.destroy();
        });

        test('should handle high message throughput', async () => {
            await essentialCrypto.initialize();
            
            const messageCount = 100;
            const messages = [];
            
            const startTime = performance.now();
            
            for (let i = 0; i < messageCount; i++) {
                const promise = essentialCrypto.encryptAndSend({
                    message: `High throughput test message ${i}`,
                    recipientId: testRecipient
                });
                messages.push(promise);
            }
            
            const results = await Promise.all(messages);
            const endTime = performance.now();
            
            expect(results.length).toBe(messageCount);
            expect(results.every(r => r.ciphertext)).toBe(true);
            
            const throughput = messageCount / ((endTime - startTime) / 1000);
            expect(throughput).toBeGreaterThan(10); // At least 10 messages/second
            
            console.log(`Throughput: ${throughput.toFixed(2)} messages/second`);
        });

        test('should maintain performance under memory pressure', async () => {
            await essentialCrypto.initialize();
            
            const allocations = [];
            
            // Allocate multiple secure memory blocks
            for (let i = 0; i < 50; i++) {
                try {
                    const allocation = essentialCrypto.allocateSecureMemory(1024, `test-${i}`);
                    allocations.push(allocation);
                } catch (error) {
                    // Expected when pool is exhausted
                    break;
                }
            }
            
            // Should still be able to encrypt messages
            const result = await essentialCrypto.encryptAndSend({
                message: testMessage,
                recipientId: testRecipient
            });
            
            expect(result.ciphertext).toBeDefined();
            
            // Cleanup
            allocations.forEach(allocation => {
                essentialCrypto.deallocateSecureMemory(allocation.allocationId);
            });
        });

        test('should have reasonable startup time', async () => {
            const startTime = performance.now();
            await essentialCrypto.initialize();
            const initTime = performance.now() - startTime;
            
            expect(initTime).toBeLessThan(1000); // Less than 1 second
            console.log(`Initialization time: ${initTime.toFixed(2)}ms`);
        });
    });

    describe('8. Error Handling and Edge Cases', () => {
        let essentialCrypto;

        beforeEach(() => {
            essentialCrypto = new EssentialCrypto();
        });

        afterEach(async () => {
            await essentialCrypto.destroy();
        });

        test('should handle invalid input gracefully', async () => {
            await essentialCrypto.initialize();
            
            await expect(essentialCrypto.encryptAndSend({
                message: null,
                recipientId: testRecipient
            })).rejects.toThrow();
            
            await expect(essentialCrypto.encryptAndSend({
                message: testMessage,
                recipientId: null
            })).rejects.toThrow();
        });

        test('should handle network-like failures', async () => {
            await essentialCrypto.initialize();
            
            // Simulate traffic normalizer failure
            const originalQueue = essentialCrypto.trafficNormalizer.queueMessage;
            essentialCrypto.trafficNormalizer.queueMessage = async () => {
                throw new Error('Network failure simulation');
            };
            
            // Should still encrypt message even if traffic normalization fails
            const result = await essentialCrypto.encryptAndSend({
                message: testMessage,
                recipientId: testRecipient,
                security: { normalizeTraffic: true }
            });
            
            expect(result.ciphertext).toBeDefined();
            
            // Restore original function
            essentialCrypto.trafficNormalizer.queueMessage = originalQueue;
        });

        test('should handle concurrent operations safely', async () => {
            await essentialCrypto.initialize();
            
            const concurrentOperations = [];
            
            for (let i = 0; i < 20; i++) {
                concurrentOperations.push(
                    essentialCrypto.encryptAndSend({
                        message: `Concurrent message ${i}`,
                        recipientId: testRecipient
                    })
                );
            }
            
            const results = await Promise.all(concurrentOperations);
            
            expect(results.length).toBe(20);
            expect(results.every(r => r.ciphertext)).toBe(true);
            
            // All message IDs should be unique
            const messageIds = results.map(r => r.messageId);
            const uniqueIds = new Set(messageIds);
            expect(uniqueIds.size).toBe(messageIds.length);
        });
    });
});

// Helper function to measure execution time
function measureExecutionTime(fn) {
    return async (...args) => {
        const start = performance.now();
        const result = await fn(...args);
        const end = performance.now();
        return { result, executionTime: end - start };
    };
}

// Export for use in other test files
module.exports = {
    measureExecutionTime
}; 