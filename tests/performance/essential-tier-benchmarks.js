/**
 * Enhanced Essential Tier Performance Benchmarks
 * 
 * Validates performance targets:
 * - ChaCha20: ~2x faster than AES on mobile
 * - X25519: ~3x faster than ECDH P-256
 * - Memory hardening: <5% overhead
 * - Traffic normalization: <200ms delay
 * - Startup time: <1000ms
 * - Throughput: >10 messages/second
 */

const { ChaCha20 } = require('../../js/crypto/algorithms/chacha20.js');
const { X25519 } = require('../../js/crypto/algorithms/x25519.js');
const { EssentialCrypto } = require('../../js/crypto/tiers/essential.js');

// Mock AES and ECDH for comparison
class MockAES {
    async generateKey() {
        return await crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt', 'decrypt']
        );
    }

    async encrypt(data, key) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encoded = new TextEncoder().encode(data);
        const encrypted = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv },
            key,
            encoded
        );
        return encrypted;
    }

    async decrypt(ciphertext, key, iv) {
        const decrypted = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv },
            key,
            ciphertext
        );
        return new TextDecoder().decode(decrypted);
    }
}

class MockECDH {
    async generateKeyPair() {
        return await crypto.subtle.generateKey(
            { name: 'ECDH', namedCurve: 'P-256' },
            true,
            ['deriveKey', 'deriveBits']
        );
    }

    async deriveSharedSecret(privateKey, publicKey) {
        return await crypto.subtle.deriveBits(
            { name: 'ECDH', public: publicKey },
            privateKey,
            256
        );
    }
}

describe('Enhanced Essential Tier - Performance Benchmarks', () => {
    
    const testMessage = "Performance benchmark test message for encryption comparison";
    const iterations = 100;
    const warmupIterations = 10;

    // Utility function to measure performance
    async function measurePerformance(operation, iterations = 10) {
        // Warmup
        for (let i = 0; i < Math.min(iterations / 10, 5); i++) {
            await operation();
        }

        // Actual measurement
        const startTime = performance.now();
        for (let i = 0; i < iterations; i++) {
            await operation();
        }
        const endTime = performance.now();

        return {
            totalTime: endTime - startTime,
            averageTime: (endTime - startTime) / iterations,
            operationsPerSecond: iterations / ((endTime - startTime) / 1000)
        };
    }

    describe('1. ChaCha20 vs AES Performance', () => {
        let chacha20, aes;

        beforeEach(() => {
            chacha20 = new ChaCha20();
            aes = new MockAES();
        });

        test('ChaCha20 should be significantly faster than AES', async () => {
            // Prepare keys
            const chachaKey = await chacha20.generateKey();
            const aesKey = await aes.generateKey();

            // Benchmark ChaCha20
            const chachaPerf = await measurePerformance(async () => {
                await chacha20.encrypt(testMessage, chachaKey);
            }, iterations);

            // Benchmark AES
            const aesPerf = await measurePerformance(async () => {
                await aes.encrypt(testMessage, aesKey);
            }, iterations);

            console.log(`ChaCha20: ${chachaPerf.averageTime.toFixed(2)}ms avg, ${chachaPerf.operationsPerSecond.toFixed(2)} ops/sec`);
            console.log(`AES: ${aesPerf.averageTime.toFixed(2)}ms avg, ${aesPerf.operationsPerSecond.toFixed(2)} ops/sec`);

            const speedupRatio = aesPerf.averageTime / chachaPerf.averageTime;
            console.log(`ChaCha20 speedup: ${speedupRatio.toFixed(2)}x`);

            // ChaCha20 should be at least 1.5x faster (target is 2x)
            expect(speedupRatio).toBeGreaterThan(1.5);

            // Both should be reasonably fast
            expect(chachaPerf.averageTime).toBeLessThan(10); // <10ms per operation
            expect(chachaPerf.operationsPerSecond).toBeGreaterThan(100); // >100 ops/sec
        });

        test('ChaCha20 large data performance', async () => {
            const largeData = "X".repeat(10000); // 10KB
            const key = await chacha20.generateKey();

            const perf = await measurePerformance(async () => {
                await chacha20.encrypt(largeData, key);
            }, 50);

            console.log(`ChaCha20 (10KB): ${perf.averageTime.toFixed(2)}ms avg, ${(10000 / perf.averageTime).toFixed(2)} KB/ms`);

            // Should handle 10KB in reasonable time
            expect(perf.averageTime).toBeLessThan(50); // <50ms for 10KB
        });
    });

    describe('2. X25519 vs ECDH Performance', () => {
        let x25519, ecdh;

        beforeEach(() => {
            x25519 = new X25519();
            ecdh = new MockECDH();
        });

        test('X25519 should be significantly faster than ECDH P-256', async () => {
            // Benchmark X25519 key generation
            const x25519KeyGenPerf = await measurePerformance(async () => {
                await x25519.generateKeyPair();
            }, iterations);

            // Benchmark ECDH P-256 key generation
            const ecdhKeyGenPerf = await measurePerformance(async () => {
                await ecdh.generateKeyPair();
            }, iterations);

            console.log(`X25519 key gen: ${x25519KeyGenPerf.averageTime.toFixed(2)}ms avg`);
            console.log(`ECDH key gen: ${ecdhKeyGenPerf.averageTime.toFixed(2)}ms avg`);

            const keyGenSpeedup = ecdhKeyGenPerf.averageTime / x25519KeyGenPerf.averageTime;
            console.log(`X25519 key generation speedup: ${keyGenSpeedup.toFixed(2)}x`);

            // X25519 should be at least 2x faster (target is 3x)
            expect(keyGenSpeedup).toBeGreaterThan(2);

            // Test shared secret derivation
            const x25519Alice = await x25519.generateKeyPair();
            const x25519Bob = await x25519.generateKeyPair();
            const ecdhAlice = await ecdh.generateKeyPair();
            const ecdhBob = await ecdh.generateKeyPair();

            const x25519DHPerf = await measurePerformance(async () => {
                await x25519.deriveSharedSecret(x25519Alice.privateKey, x25519Bob.publicKey);
            }, iterations);

            const ecdhDHPerf = await measurePerformance(async () => {
                await ecdh.deriveSharedSecret(ecdhAlice.privateKey, ecdhBob.publicKey);
            }, iterations);

            console.log(`X25519 DH: ${x25519DHPerf.averageTime.toFixed(2)}ms avg`);
            console.log(`ECDH DH: ${ecdhDHPerf.averageTime.toFixed(2)}ms avg`);

            const dhSpeedup = ecdhDHPerf.averageTime / x25519DHPerf.averageTime;
            console.log(`X25519 DH speedup: ${dhSpeedup.toFixed(2)}x`);

            expect(dhSpeedup).toBeGreaterThan(2);
        });
    });

    describe('3. Memory Hardening Overhead', () => {
        let essentialWithMemory, essentialWithoutMemory;

        beforeEach(() => {
            essentialWithMemory = new EssentialCrypto({
                enableMemoryHardening: true,
                enableTrafficNormalization: false,
                enableEnhancedTiming: false
            });

            essentialWithoutMemory = new EssentialCrypto({
                enableMemoryHardening: false,
                enableTrafficNormalization: false,
                enableEnhancedTiming: false
            });
        });

        afterEach(async () => {
            await essentialWithMemory.destroy();
            await essentialWithoutMemory.destroy();
        });

        test('Memory hardening should add <5% overhead', async () => {
            await essentialWithMemory.initialize();
            await essentialWithoutMemory.initialize();

            // Benchmark with memory hardening
            const withMemoryPerf = await measurePerformance(async () => {
                await essentialWithMemory.encryptAndSend({
                    message: testMessage,
                    recipientId: "benchmark-test",
                    security: { useSecureMemory: true }
                });
            }, iterations);

            // Benchmark without memory hardening
            const withoutMemoryPerf = await measurePerformance(async () => {
                await essentialWithoutMemory.encryptAndSend({
                    message: testMessage,
                    recipientId: "benchmark-test",
                    security: { useSecureMemory: false }
                });
            }, iterations);

            console.log(`With memory hardening: ${withMemoryPerf.averageTime.toFixed(2)}ms avg`);
            console.log(`Without memory hardening: ${withoutMemoryPerf.averageTime.toFixed(2)}ms avg`);

            const overheadPercentage = ((withMemoryPerf.averageTime - withoutMemoryPerf.averageTime) / withoutMemoryPerf.averageTime) * 100;
            console.log(`Memory hardening overhead: ${overheadPercentage.toFixed(2)}%`);

            // Should be less than 5% overhead
            expect(overheadPercentage).toBeLessThan(5);
        });
    });

    describe('4. Traffic Normalization Delay', () => {
        let essentialCrypto;

        beforeEach(() => {
            essentialCrypto = new EssentialCrypto({
                enableTrafficNormalization: true,
                trafficNormalization: {
                    batchIntervalMs: 100 // Short interval for testing
                }
            });
        });

        afterEach(async () => {
            await essentialCrypto.destroy();
        });

        test('Traffic normalization should add <200ms delay', async () => {
            await essentialCrypto.initialize();

            const startTime = performance.now();

            await essentialCrypto.encryptAndSend({
                message: testMessage,
                recipientId: "delay-test",
                security: { normalizeTraffic: true }
            });

            const endTime = performance.now();
            const totalDelay = endTime - startTime;

            console.log(`Traffic normalization delay: ${totalDelay.toFixed(2)}ms`);

            // Should be less than 200ms (including batch interval)
            expect(totalDelay).toBeLessThan(200);
        });
    });

    describe('5. Startup Performance', () => {
        test('Essential tier should initialize in <1000ms', async () => {
            const essentialCrypto = new EssentialCrypto({
                enableTrafficNormalization: true,
                enableMemoryHardening: true,
                enableEnhancedTiming: true
            });

            const startTime = performance.now();
            await essentialCrypto.initialize();
            const initTime = performance.now() - startTime;

            console.log(`Initialization time: ${initTime.toFixed(2)}ms`);

            expect(initTime).toBeLessThan(1000);

            await essentialCrypto.destroy();
        });

        test('Multiple initialization should be consistent', async () => {
            const initTimes = [];

            for (let i = 0; i < 5; i++) {
                const essentialCrypto = new EssentialCrypto();
                
                const startTime = performance.now();
                await essentialCrypto.initialize();
                const initTime = performance.now() - startTime;
                
                initTimes.push(initTime);
                await essentialCrypto.destroy();
            }

            const avgInitTime = initTimes.reduce((a, b) => a + b) / initTimes.length;
            const maxInitTime = Math.max(...initTimes);
            const minInitTime = Math.min(...initTimes);

            console.log(`Init times - Avg: ${avgInitTime.toFixed(2)}ms, Min: ${minInitTime.toFixed(2)}ms, Max: ${maxInitTime.toFixed(2)}ms`);

            expect(avgInitTime).toBeLessThan(1000);
            expect(maxInitTime).toBeLessThan(1500); // Allow some variance
        });
    });

    describe('6. Throughput Performance', () => {
        let essentialCrypto;

        beforeEach(() => {
            essentialCrypto = new EssentialCrypto({
                enableTrafficNormalization: false // Disable for pure throughput test
            });
        });

        afterEach(async () => {
            await essentialCrypto.destroy();
        });

        test('Should achieve >10 messages/second throughput', async () => {
            await essentialCrypto.initialize();

            const messageCount = 100;
            const messages = [];

            const startTime = performance.now();

            for (let i = 0; i < messageCount; i++) {
                messages.push(
                    essentialCrypto.encryptAndSend({
                        message: `Throughput test message ${i}`,
                        recipientId: "throughput-test"
                    })
                );
            }

            await Promise.all(messages);
            const endTime = performance.now();

            const totalTime = (endTime - startTime) / 1000; // Convert to seconds
            const throughput = messageCount / totalTime;

            console.log(`Throughput: ${throughput.toFixed(2)} messages/second`);
            console.log(`Total time for ${messageCount} messages: ${totalTime.toFixed(2)}s`);

            expect(throughput).toBeGreaterThan(10);
        });

        test('Should handle burst traffic efficiently', async () => {
            await essentialCrypto.initialize();

            // Simulate burst of messages
            const burstSize = 50;
            const burstCount = 3;

            const burstTimes = [];

            for (let burst = 0; burst < burstCount; burst++) {
                const messages = [];
                const startTime = performance.now();

                for (let i = 0; i < burstSize; i++) {
                    messages.push(
                        essentialCrypto.encryptAndSend({
                            message: `Burst ${burst} message ${i}`,
                            recipientId: "burst-test"
                        })
                    );
                }

                await Promise.all(messages);
                const burstTime = performance.now() - startTime;
                burstTimes.push(burstTime);

                console.log(`Burst ${burst + 1}: ${burstTime.toFixed(2)}ms for ${burstSize} messages`);
            }

            // Performance should be consistent across bursts
            const avgBurstTime = burstTimes.reduce((a, b) => a + b) / burstTimes.length;
            const maxBurstTime = Math.max(...burstTimes);
            const minBurstTime = Math.min(...burstTimes);

            console.log(`Burst performance - Avg: ${avgBurstTime.toFixed(2)}ms, Range: ${minBurstTime.toFixed(2)}-${maxBurstTime.toFixed(2)}ms`);

            // Variance should be reasonable
            const variance = (maxBurstTime - minBurstTime) / avgBurstTime;
            expect(variance).toBeLessThan(0.3); // <30% variance
        });
    });

    describe('7. Memory Usage Performance', () => {
        test('Should maintain stable memory usage under load', async () => {
            const essentialCrypto = new EssentialCrypto();
            await essentialCrypto.initialize();

            // Baseline memory measurement
            if (performance.memory) {
                const initialMemory = performance.memory.usedJSHeapSize;
                
                // Process many messages
                for (let i = 0; i < 200; i++) {
                    await essentialCrypto.encryptAndSend({
                        message: `Memory test message ${i}`,
                        recipientId: "memory-test"
                    });
                }

                const finalMemory = performance.memory.usedJSHeapSize;
                const memoryGrowth = finalMemory - initialMemory;

                console.log(`Memory growth: ${(memoryGrowth / 1024 / 1024).toFixed(2)}MB`);

                // Memory growth should be reasonable
                expect(memoryGrowth).toBeLessThan(10 * 1024 * 1024); // <10MB growth
            }

            await essentialCrypto.destroy();
        });
    });

    describe('8. Battery Usage Simulation', () => {
        test('Should minimize CPU-intensive operations', async () => {
            const essentialCrypto = new EssentialCrypto();
            await essentialCrypto.initialize();

            // Measure CPU time for typical usage pattern
            const startTime = performance.now();
            let cpuIntensiveOps = 0;

            for (let i = 0; i < 50; i++) {
                const opStart = performance.now();
                
                await essentialCrypto.encryptAndSend({
                    message: `Battery test message ${i}`,
                    recipientId: "battery-test"
                });

                const opTime = performance.now() - opStart;
                if (opTime > 20) { // Operations taking >20ms are considered CPU-intensive
                    cpuIntensiveOps++;
                }
            }

            const totalTime = performance.now() - startTime;
            const avgOpTime = totalTime / 50;

            console.log(`Average operation time: ${avgOpTime.toFixed(2)}ms`);
            console.log(`CPU-intensive operations: ${cpuIntensiveOps}/50`);

            // Most operations should be fast
            expect(avgOpTime).toBeLessThan(15); // <15ms average
            expect(cpuIntensiveOps).toBeLessThan(5); // <10% CPU-intensive ops

            await essentialCrypto.destroy();
        });
    });
});

// Export performance utilities
module.exports = {
    measurePerformance
}; 