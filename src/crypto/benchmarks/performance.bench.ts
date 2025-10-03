import { EncryptionService, SecurityLevel } from '../encryption-service';
import { SecureStorage } from '../secure-storage';
import { HybridQuantumSessionManager } from '../hybrid-quantum-session-manager';
import { KyberX448Hybrid } from '../pqc';

/**
 * Performance benchmark for hybrid quantum encryption
 * 
 * This file provides measurements for:
 * 1. Key generation performance
 * 2. Encryption performance
 * 3. Decryption performance
 * 4. Session initialization performance
 * 5. Comparison of quantum vs. classical performance
 */
async function runBenchmarks() {
  console.log('===== Hybrid Quantum Encryption Benchmarks =====');
  const storage = new SecureStorage();
  const encryptionService = new EncryptionService();
  const hybridSessionManager = new HybridQuantumSessionManager(storage);
  const pqCrypto = new KyberX448Hybrid();
  
  // Setup
  const chatId = 'benchmark-chat';
  const senderId = 'user1';
  const recipientId = 'user2';
  
  // Test different message sizes
  const messageSizes = [1024, 4096, 16384]; // 1KB, 4KB, 16KB
  
  // Initialize the chat
  console.log('Initializing test chat with quantum security...');
  const initStart = performance.now();
  await encryptionService.initializeChat(chatId, [recipientId], {
    securityLevel: SecurityLevel.MAXIMUM,
    postQuantum: true
  });
  const initEnd = performance.now();
  console.log(`Chat initialization took ${initEnd - initStart}ms`);
  
  // Benchmark key generation
  console.log('\nBenchmarking Key Generation:');
  const keyGenStart = performance.now();
  const iterations = 10;
  for(let i = 0; i < iterations; i++) {
    await pqCrypto.generate();
  }
  const keyGenEnd = performance.now();
  console.log(`Generated ${iterations} key pairs in ${keyGenEnd - keyGenStart}ms (${(keyGenEnd - keyGenStart)/iterations}ms per key pair)`);
  
  // Benchmark hybrid key pair generation
  console.log('\nBenchmarking Hybrid Key Pair Generation:');
  const hybridKeyGenStart = performance.now();
  for(let i = 0; i < iterations; i++) {
    await hybridSessionManager.generateHybridKeyPair();
  }
  const hybridKeyGenEnd = performance.now();
  console.log(`Generated ${iterations} hybrid key pairs in ${hybridKeyGenEnd - hybridKeyGenStart}ms (${(hybridKeyGenEnd - hybridKeyGenStart)/iterations}ms per key pair)`);
  
  // Benchmark encryption and decryption for different message sizes
  for (const size of messageSizes) {
    console.log(`\nBenchmarking with ${size} byte messages:`);
    
    // Create test message
    const messageData = new Uint8Array(size);
    crypto.getRandomValues(messageData);
    
    // Measure encryption
    console.log(`- Encryption (${size} bytes):`);
    const encStart = performance.now();
    const encryptedMessages = [];
    for(let i = 0; i < iterations; i++) {
      const encrypted = await encryptionService.encryptMessage(
        chatId,
        recipientId,
        messageData,
        { securityLevel: SecurityLevel.MAXIMUM, postQuantum: true }
      );
      encryptedMessages.push(encrypted);
    }
    const encEnd = performance.now();
    console.log(`  Encrypted ${iterations} messages in ${encEnd - encStart}ms (${(encEnd - encStart)/iterations}ms per message)`);
    console.log(`  Throughput: ${(size * iterations) / ((encEnd - encStart) / 1000) / 1024} KB/s`);
    
    // Measure decryption
    console.log(`- Decryption (${size} bytes):`);
    const decStart = performance.now();
    for(let i = 0; i < iterations; i++) {
      await encryptionService.decryptMessage(
        chatId,
        senderId,
        encryptedMessages[i]
      );
    }
    const decEnd = performance.now();
    console.log(`  Decrypted ${iterations} messages in ${decEnd - decStart}ms (${(decEnd - decStart)/iterations}ms per message)`);
    console.log(`  Throughput: ${(size * iterations) / ((decEnd - decStart) / 1000) / 1024} KB/s`);
  }
  
  // Compare quantum vs. classical performance
  console.log('\nComparing Quantum vs. Classical Performance:');
  const testMessage = new Uint8Array(4096); // 4KB message
  crypto.getRandomValues(testMessage);
  
  // Quantum timing
  const quantumStart = performance.now();
  for(let i = 0; i < iterations; i++) {
    await encryptionService.encryptMessage(
      chatId,
      recipientId,
      testMessage,
      { securityLevel: SecurityLevel.MAXIMUM, postQuantum: true }
    );
  }
  const quantumEnd = performance.now();
  const quantumTime = quantumEnd - quantumStart;
  
  // Classical timing
  // Create a classical-only chat
  const classicalChatId = 'benchmark-classical-chat';
  await encryptionService.initializeChat(classicalChatId, [recipientId], {
    securityLevel: SecurityLevel.HIGH,
    postQuantum: false
  });
  
  const classicalStart = performance.now();
  for(let i = 0; i < iterations; i++) {
    await encryptionService.encryptMessage(
      classicalChatId,
      recipientId,
      testMessage,
      { securityLevel: SecurityLevel.HIGH, postQuantum: false }
    );
  }
  const classicalEnd = performance.now();
  const classicalTime = classicalEnd - classicalStart;
  
  console.log(`Quantum encryption: ${quantumTime/iterations}ms per message`);
  console.log(`Classical encryption: ${classicalTime/iterations}ms per message`);
  console.log(`Overhead of quantum resistance: ${Math.round((quantumTime/classicalTime - 1) * 100)}%`);
  
  // Memory usage
  console.log('\nMemory Usage:');
  if (global.gc) {
    global.gc(); // Force garbage collection if available
  }
  
  // Note: This is a rough estimate as JavaScript doesn't provide precise memory measurements
  const memoryUsage = process.memoryUsage();
  console.log(`Heap used: ${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB`);
  console.log(`RSS: ${Math.round(memoryUsage.rss / 1024 / 1024)}MB`);
  
  console.log('\n===== Benchmark Complete =====');
}

// Run the benchmarks
runBenchmarks().catch(error => {
  console.error('Benchmark failed:', error);
}); 