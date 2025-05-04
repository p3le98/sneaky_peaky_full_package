import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TorService } from '../../src/tor/latency';
import { ZeroKnowledgeProof } from '../../src/zero-knowledge-proof/index';
import { ThresholdCrypto } from '../../src/crypto/threshold-crypto';
import { SecureMemory } from '../../src/crypto/secure-memory';

// Performance test utility function that measures execution time
async function measureExecutionTime(fn: () => Promise<any>, iterations: number = 1): Promise<number> {
  const start = performance.now();
  
  for (let i = 0; i < iterations; i++) {
    await fn();
  }
  
  const end = performance.now();
  return (end - start) / iterations; // Average time per iteration in ms
}

describe('Performance Tests for Critical Components', () => {
  // Mock implementations and services
  let zkp: ZeroKnowledgeProof;
  let torService: TorService;
  let thresholdCrypto: ThresholdCrypto;
  let secureMemory: SecureMemory;
  
  // Reference benchmarks (to compare against)
  const benchmarks = {
    zkpGeneration: 50, // ms
    zkpVerification: 10, // ms
    circuitCreation: 100, // ms
    dataTransmission: 20, // ms per KB
    memoryAllocation: 5, // ms for 1MB
    thresholdEncryption: 80, // ms
    thresholdDecryption: 60 // ms
  };
  
  beforeEach(() => {
    // Reset mocks for each test
    vi.restoreAllMocks();
    
    // Initialize components
    zkp = new ZeroKnowledgeProof();
    
    torService = new TorService({
      transport: 'meek',
      useBridges: true,
      circuitRotationThreshold: 10,
      stealthMode: true
    });
    
    // @ts-ignore - Ignoring constructor parameter type issues
    thresholdCrypto = new ThresholdCrypto({
      threshold: 3,
      totalShares: 5
    });
    
    secureMemory = new SecureMemory();
    
    // Mock some slow operations
    vi.spyOn(global.crypto, 'getRandomValues').mockImplementation((array) => {
      // Fill with predictable values
      const buffer = new Uint8Array(array.buffer);
      for (let i = 0; i < buffer.length; i++) {
        buffer[i] = i % 256;
      }
      return array;
    });
    
    // Mock child_process.exec for TorService
    vi.mock('child_process', () => ({
      exec: (cmd: string, callback: any) => {
        setTimeout(() => callback(null, { stdout: '', stderr: '' }), 5);
      }
    }));
    
    vi.mock('util', () => ({
      promisify: vi.fn().mockImplementation((fn) => {
        return async () => {
          await new Promise(resolve => setTimeout(resolve, 5));
          return { stdout: '', stderr: '' };
        };
      })
    }));
  });
  
  afterEach(() => {
    vi.clearAllMocks();
  });
  
  describe('Zero Knowledge Proof Performance', () => {
    it('should generate proofs within performance thresholds', async () => {
      const privateKey = 'test-private-key';
      const publicKey = 'test-public-key';
      
      // Warm up to avoid initialization costs
      await zkp.generateProof(privateKey, publicKey);
      
      // Measure the execution time for multiple iterations
      const avgTime = await measureExecutionTime(
        () => zkp.generateProof(privateKey, publicKey),
        10 // 10 iterations
      );
      
      console.log(`ZKP Proof Generation: ${avgTime.toFixed(2)}ms`);
      
      // Assert that performance is within expected range
      expect(avgTime).toBeLessThanOrEqual(benchmarks.zkpGeneration);
    });
    
    it('should verify proofs within performance thresholds', async () => {
      const privateKey = 'test-private-key';
      const publicKey = 'test-public-key';
      const proof = await zkp.generateProof(privateKey, publicKey);
      
      // Warm up
      await zkp.verifyProof(proof, publicKey);
      
      // Measure verification time
      const avgTime = await measureExecutionTime(
        () => zkp.verifyProof(proof, publicKey),
        50 // 50 iterations as verification should be fast
      );
      
      console.log(`ZKP Proof Verification: ${avgTime.toFixed(2)}ms`);
      
      // Verification should be faster than generation
      expect(avgTime).toBeLessThanOrEqual(benchmarks.zkpVerification);
    });
    
    it('should scale linearly with key size', async () => {
      // Test with different key sizes
      const keySizes = [16, 32, 64, 128, 256];
      const times: number[] = [];
      
      for (const size of keySizes) {
        const privateKey = 'x'.repeat(size);
        const publicKey = 'y'.repeat(size);
        
        const time = await measureExecutionTime(
          () => zkp.generateProof(privateKey, publicKey),
          5
        );
        
        times.push(time);
      }
      
      console.log(`ZKP Scaling: ${keySizes.map((s, i) => `${s}:${times[i].toFixed(2)}ms`).join(', ')}`);
      
      // There should be some increase with size, but it should be roughly linear
      // Calculate slope between smallest and largest
      const slope = (times[times.length - 1] - times[0]) / (keySizes[keySizes.length - 1] - keySizes[0]);
      
      // Slope should be reasonable (not exponential)
      expect(slope).toBeLessThan(1); // Less than 1ms extra per byte
    });
  });
  
  describe('Tor Circuit Performance', () => {
    it('should create circuits within performance thresholds', async () => {
      // Override timing-dependent functions
      vi.spyOn(torService as any, 'setupTorConfig').mockResolvedValue(undefined);
      
      // Initialize (do this outside measurement to avoid including one-time setup)
      await torService.initialize();
      
      const avgTime = await measureExecutionTime(
        () => torService.createCircuit(['relay1', 'relay2', 'relay3']),
        5
      );
      
      console.log(`Tor Circuit Creation: ${avgTime.toFixed(2)}ms`);
      
      expect(avgTime).toBeLessThanOrEqual(benchmarks.circuitCreation);
    });
    
    it('should transmit data within performance thresholds', async () => {
      // Create a circuit first
      vi.spyOn(torService as any, 'setupTorConfig').mockResolvedValue(undefined);
      await torService.initialize();
      const circuit = await torService.createCircuit(['relay1', 'relay2', 'relay3']);
      
      // Test with different data sizes
      const dataSizes = [1, 10, 100]; // KB
      const times: number[] = [];
      
      for (const size of dataSizes) {
        // Create data of specified size
        const data = 'x'.repeat(size * 1024); // Convert KB to bytes
        
        const time = await measureExecutionTime(
          () => torService.sendData(circuit.id, data),
          3
        );
        
        times.push(time);
      }
      
      console.log(`Tor Data Transmission: ${dataSizes.map((s, i) => `${s}KB:${times[i].toFixed(2)}ms`).join(', ')}`);
      
      // Check throughput for largest size
      const throughput = (dataSizes[dataSizes.length - 1] * 1024) / times[times.length - 1]; // bytes per ms = KB/s
      console.log(`Tor Throughput: ${throughput.toFixed(2)} KB/s`);
      
      // Data transmission rate should be reasonable
      expect(times[0]).toBeLessThanOrEqual(benchmarks.dataTransmission); // 1KB baseline
    });
    
    it('should measure circuit latency efficiently', async () => {
      vi.spyOn(torService as any, 'setupTorConfig').mockResolvedValue(undefined);
      await torService.initialize();
      const circuit = await torService.createCircuit(['relay1', 'relay2', 'relay3']);
      
      const avgTime = await measureExecutionTime(
        () => torService.measureLatency(circuit.id),
        10
      );
      
      console.log(`Tor Latency Measurement: ${avgTime.toFixed(2)}ms`);
      
      // Latency measurement should be fast
      expect(avgTime).toBeLessThanOrEqual(20); // ms
    });
  });
  
  describe('Secure Memory Performance', () => {
    it('should allocate memory efficiently', async () => {
      // Test with different allocation sizes
      const sizes = [64, 256, 1024, 4096, 16384]; // bytes
      const times: number[] = [];
      
      for (const size of sizes) {
        const time = await measureExecutionTime(
          () => {
            const buffer = secureMemory.allocate(size);
            return Promise.resolve(buffer);
          },
          10
        );
        
        times.push(time);
      }
      
      console.log(`Memory Allocation: ${sizes.map((s, i) => `${s}B:${times[i].toFixed(2)}ms`).join(', ')}`);
      
      // Allocating 1MB should be within threshold
      expect(times[2]).toBeLessThanOrEqual(benchmarks.memoryAllocation); // 1KB allocation
    });
    
    it('should store and retrieve data efficiently', async () => {
      const dataSize = 1024; // 1KB
      const data = new Uint8Array(dataSize);
      
      // Fill with random-ish data
      for (let i = 0; i < dataSize; i++) {
        data[i] = i % 256;
      }
      
      // Measure store time
      const storeTime = await measureExecutionTime(
        () => {
          const ref = secureMemory.store(`key-${Math.random()}`, data);
          return Promise.resolve(ref);
        },
        20
      );
      
      console.log(`Secure Memory Store (${dataSize}B): ${storeTime.toFixed(2)}ms`);
      
      // Store a value for retrieval test
      const reference = secureMemory.store('test-key', data);
      
      // Measure retrieve time
      const retrieveTime = await measureExecutionTime(
        () => {
          const retrieved = secureMemory.retrieve(reference);
          return Promise.resolve(retrieved);
        },
        100
      );
      
      console.log(`Secure Memory Retrieve (${dataSize}B): ${retrieveTime.toFixed(2)}ms`);
      
      // Storage should be reasonably fast
      expect(storeTime).toBeLessThanOrEqual(10); // ms
      // Retrieval should be very fast
      expect(retrieveTime).toBeLessThanOrEqual(1); // ms
    });
  });
  
  describe('Threshold Crypto Performance', () => {
    it('should split and reconstruct secrets efficiently', async () => {
      // Create a test secret
      const secret = new Uint8Array(32); // 32-byte secret
      for (let i = 0; i < secret.length; i++) {
        secret[i] = i % 256;
      }
      
      // Measure split time
      const splitTime = await measureExecutionTime(
        async () => {
          // @ts-ignore - Method may not exist on mock
          const shares = await thresholdCrypto.splitSecret(secret);
          return shares;
        },
        10
      );
      
      console.log(`Threshold Split (${secret.length}B): ${splitTime.toFixed(2)}ms`);
      
      // Generate shares for reconstruction test
      // @ts-ignore - Method may not exist on mock
      const shares = await thresholdCrypto.splitSecret(secret);
      
      // Measure reconstruction time
      const reconstructTime = await measureExecutionTime(
        async () => {
          // @ts-ignore - Method may not exist on mock
          const reconstructed = await thresholdCrypto.reconstructSecret(shares.slice(0, 3));
          return reconstructed;
        },
        10
      );
      
      console.log(`Threshold Reconstruct: ${reconstructTime.toFixed(2)}ms`);
      
      // Operations should be within reasonable time
      expect(splitTime).toBeLessThanOrEqual(benchmarks.thresholdEncryption);
      expect(reconstructTime).toBeLessThanOrEqual(benchmarks.thresholdDecryption);
    });
    
    it('should encrypt and decrypt data efficiently', async () => {
      // Create test data
      const data = new TextEncoder().encode('test data for threshold encryption');
      
      // Measure encryption time
      const encryptTime = await measureExecutionTime(
        async () => {
          // @ts-ignore - Method may not exist on mock
          const encrypted = await thresholdCrypto.encryptWithThreshold(data);
          return encrypted;
        },
        5
      );
      
      console.log(`Threshold Encrypt (${data.length}B): ${encryptTime.toFixed(2)}ms`);
      
      // Generate encrypted data for decryption test
      // @ts-ignore - Method may not exist on mock
      const encrypted = await thresholdCrypto.encryptWithThreshold(data);
      
      // Measure decryption time
      const decryptTime = await measureExecutionTime(
        async () => {
          // @ts-ignore - Method may not exist on mock
          const decrypted = await thresholdCrypto.decryptWithThreshold(
            encrypted.ciphertext,
            encrypted.iv,
            encrypted.keyShares.slice(0, 3)
          );
          return decrypted;
        },
        5
      );
      
      console.log(`Threshold Decrypt: ${decryptTime.toFixed(2)}ms`);
      
      // Operations should be within reasonable time
      expect(encryptTime).toBeLessThanOrEqual(benchmarks.thresholdEncryption);
      expect(decryptTime).toBeLessThanOrEqual(benchmarks.thresholdDecryption);
    });
  });
  
  describe('Integrated Performance Tests', () => {
    it('should maintain performance when combining crypto operations', async () => {
      // Create a complex operation that combines multiple crypto operations
      const complexOperation = async () => {
        // 1. Create a Tor circuit
        vi.spyOn(torService as any, 'setupTorConfig').mockResolvedValue(undefined);
        await torService.initialize();
        const circuit = await torService.createCircuit(['relay1', 'relay2', 'relay3']);
        
        // 2. Generate a ZKP
        const proof = await zkp.generateProof('secret-key', 'public-key');
        
        // 3. Encrypt the proof with threshold crypto
        // @ts-ignore - Method may not exist on mock
        const proofBytes = Buffer.concat([
          proof.commitment,
          proof.challenge,
          proof.response,
          proof.salt
        ]);
        
        // @ts-ignore - Method may not exist on mock
        const encrypted = await thresholdCrypto.encryptWithThreshold(proofBytes);
        
        // 4. Store encrypted data in secure memory
        const reference = secureMemory.store('encrypted-proof', encrypted.ciphertext);
        
        // 5. Send data through Tor
        await torService.sendData(circuit.id, JSON.stringify({
          id: reference.id,
          iv: Array.from(encrypted.iv),
          keyShares: encrypted.keyShares.map(share => Array.from(share))
        }));
        
        return circuit.id;
      };
      
      // Measure the execution time of the complex operation
      const time = await measureExecutionTime(complexOperation, 1);
      
      console.log(`Complex Crypto Operation: ${time.toFixed(2)}ms`);
      
      // The complex operation should not be significantly slower than the sum of individual operations
      // due to potential parallelization and optimization
      const expectedTime = benchmarks.circuitCreation + 
                          benchmarks.zkpGeneration + 
                          benchmarks.thresholdEncryption + 
                          20 + // memory store
                          benchmarks.dataTransmission; // data transmission
      
      // Add 20% buffer for integration overhead
      expect(time).toBeLessThanOrEqual(expectedTime * 1.2);
    });
  });
}); 