/**
 * Decryption Worker
 * 
 * This worker handles message decryption in a separate thread to prevent
 * blocking the main thread and to isolate sensitive operations.
 */

// Import memory encryption module
importScripts('../js/wasm/memory-encryption.js');

/**
 * Logger utility for controlled logging
 */
class WorkerLogger {
  /**
   * Log levels
   */
  static LEVELS = {
    DEBUG: 0,
    INFO: 1,
    WARN: 2,
    ERROR: 3
  };

  /**
   * Current log level
   */
  static currentLevel = WorkerLogger.LEVELS.INFO;

  /**
   * Log a debug message
   * @param {string} message - The message to log
   * @param {any} [data] - Optional data to include
   */
  static debug(message, data) {
    if (WorkerLogger.currentLevel <= WorkerLogger.LEVELS.DEBUG) {
      console.log(`[DECRYPTION-WORKER][DEBUG] ${message}`, data || '');
    }
  }

  /**
   * Log an info message
   * @param {string} message - The message to log
   * @param {any} [data] - Optional data to include
   */
  static info(message, data) {
    if (WorkerLogger.currentLevel <= WorkerLogger.LEVELS.INFO) {
      console.log(`[DECRYPTION-WORKER][INFO] ${message}`, data || '');
    }
  }

  /**
   * Log a warning message
   * @param {string} message - The message to log
   * @param {any} [data] - Optional data to include
   */
  static warn(message, data) {
    if (WorkerLogger.currentLevel <= WorkerLogger.LEVELS.WARN) {
      console.warn(`[DECRYPTION-WORKER][WARN] ${message}`, data || '');
    }
  }

  /**
   * Log an error message
   * @param {string} message - The message to log
   * @param {any} [error] - Optional error to include
   */
  static error(message, error) {
    if (WorkerLogger.currentLevel <= WorkerLogger.LEVELS.ERROR) {
      console.error(`[DECRYPTION-WORKER][ERROR] ${message}`, error || '');
    }
  }
}

// Worker state
let workerState = {
  initialized: false,
  benchmarkData: {
    decryptionTime: [],
    memoryEncryption: null
  }
};

/**
 * Initialize worker
 * @returns {Promise<void>} Promise that resolves when initialization is complete
 */
async function initializeWorker() {
  if (workerState.initialized) {
    return;
  }
  
  try {
    // Initialize memory encryption module
    await initMemoryEncryption();
    
    workerState.initialized = true;
    WorkerLogger.info('Decryption worker initialized');
  } catch (error) {
    WorkerLogger.error('Failed to initialize decryption worker:', error);
    throw error;
  }
}

/**
 * Handle worker messages
 * @param {MessageEvent} event - Worker message event
 */
self.onmessage = async function(event) {
  const { type, data } = event.data;
  
  try {
    switch (type) {
      case 'decrypt_message':
        await handleDecryptMessage(data);
        break;
      case 'benchmark':
        await handleBenchmark(data);
        break;
      default:
        WorkerLogger.warn('Unknown message type:', type);
    }
  } catch (error) {
    WorkerLogger.error('Worker error:', error);
    self.postMessage({
      type: 'error',
      error: error.message
    });
  }
};

/**
 * Handle decrypt message request
 * @param {Object} data - Message data
 * @returns {Promise<void>} Promise that resolves when decryption is complete
 */
async function handleDecryptMessage(data) {
  const { messageId, encryptedMessage } = data;
  
  // Record start time for benchmarking
  const startTime = performance.now();
  
  // Decrypt message
  const decryptedBuffer = window.memoryEncryption.decrypt(encryptedMessage);
  
  // Convert buffer to text
  const decoder = new TextDecoder();
  const decryptedText = decoder.decode(decryptedBuffer);
  
  // Record end time for benchmarking
  const endTime = performance.now();
  
  // Record benchmark data
  workerState.benchmarkData.decryptionTime.push({
    messageId,
    time: endTime - startTime,
    timestamp: Date.now()
  });
  
  // Send decrypted message back
  self.postMessage({
    type: 'decryption_complete',
    data: {
      messageId,
      decryptedText,
      time: endTime - startTime
    }
  });
  
  // Zeroize memory
  window.memoryEncryption.zeroize(decryptedBuffer);
}

/**
 * Handle benchmark request
 * @param {Object} data - Benchmark data
 * @returns {Promise<void>} Promise that resolves when benchmarking is complete
 */
async function handleBenchmark(data) {
  const { type } = data;
  
  switch (type) {
    case 'memory_encryption':
      // Run memory encryption benchmark
      const result = await benchmarkMemoryEncryption();
      
      // Send benchmark result back
      self.postMessage({
        type: 'benchmark_result',
        data: {
          type: 'memory_encryption',
          result
        }
      });
      break;
    default:
      WorkerLogger.warn('Unknown benchmark type:', type);
  }
}

/**
 * Benchmark memory encryption
 * @returns {Promise<Object>} Benchmark results
 */
async function benchmarkMemoryEncryption() {
  // Create test data
  const testData = new TextEncoder().encode('Test data for memory encryption benchmark');
  
  // Record start time
  const startTime = performance.now();
  
  // Run encryption/decryption cycle
  const encryptedBuffer = window.memoryEncryption.encrypt(testData);
  const decryptedBuffer = window.memoryEncryption.decrypt(encryptedBuffer);
  
  // Record end time
  const endTime = performance.now();
  
  // Zeroize memory
  window.memoryEncryption.zeroize(encryptedBuffer);
  window.memoryEncryption.zeroize(decryptedBuffer);
  
  return {
    time: endTime - startTime,
    timestamp: Date.now()
  };
}

// Initialize worker
initializeWorker().catch(error => {
  WorkerLogger.error('Failed to initialize worker:', error);
  self.postMessage({
    type: 'error',
    error: error.message
  });
}); 