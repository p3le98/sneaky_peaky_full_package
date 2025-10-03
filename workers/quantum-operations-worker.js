/**
 * Quantum Operations Worker
 * 
 * This worker handles intensive quantum-resistant cryptographic operations
 * in a separate thread to prevent blocking the main thread.
 */

// Import WASM modules
importScripts('../js/wasm/quantum-crypto.js');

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
   */
  static debug(message, data) {
    if (WorkerLogger.currentLevel <= WorkerLogger.LEVELS.DEBUG) {
      console.log(`[QUANTUM-WORKER][DEBUG] ${message}`, data || '');
    }
  }

  /**
   * Log an info message
   */
  static info(message, data) {
    if (WorkerLogger.currentLevel <= WorkerLogger.LEVELS.INFO) {
      console.log(`[QUANTUM-WORKER][INFO] ${message}`, data || '');
    }
  }

  /**
   * Log a warning message
   */
  static warn(message, data) {
    if (WorkerLogger.currentLevel <= WorkerLogger.LEVELS.WARN) {
      console.warn(`[QUANTUM-WORKER][WARN] ${message}`, data || '');
    }
  }

  /**
   * Log an error message
   */
  static error(message, error) {
    if (WorkerLogger.currentLevel <= WorkerLogger.LEVELS.ERROR) {
      console.error(`[QUANTUM-WORKER][ERROR] ${message}`, error || '');
    }
  }
}

// Cache for frequently used operations
const operationCache = new Map();
const MAX_CACHE_SIZE = 100;

// Worker state
let workerState = {
  initialized: false,
  deviceCapabilities: null,
  benchmarkData: {
    encryptionTime: [],
    decryptionTime: [],
    keyGenerationTime: []
  }
};

/**
 * Initialize worker
 */
async function initializeWorker() {
  if (workerState.initialized) {
    return;
  }
  
  try {
    // Initialize quantum crypto module
    await window.quantumCrypto.initialize();
    
    // Detect device capabilities
    workerState.deviceCapabilities = await detectDeviceCapabilities();
    
    workerState.initialized = true;
    WorkerLogger.info('Quantum operations worker initialized with capabilities:', workerState.deviceCapabilities);
  } catch (error) {
    WorkerLogger.error('Failed to initialize quantum operations worker:', error);
    throw error;
  }
}

/**
 * Detect device capabilities to optimize operations
 */
async function detectDeviceCapabilities() {
  const capabilities = {
    supportsSharedArrayBuffer: typeof SharedArrayBuffer !== 'undefined',
    supportsWasm: typeof WebAssembly !== 'undefined',
    hardwareConcurrency: navigator.hardwareConcurrency || 1,
    deviceMemory: navigator.deviceMemory || 4
  };
  
  // Run a quick benchmark to determine processing power
  const benchmarkStart = performance.now();
  const testData = new Uint8Array(1024).fill(1);
  await window.quantumCrypto.hashSample(testData);
  capabilities.benchmarkScore = performance.now() - benchmarkStart;
  
  return capabilities;
}

/**
 * Add item to cache with LRU eviction policy
 */
function addToCache(key, value) {
  // Evict oldest entries if cache is full
  if (operationCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = operationCache.keys().next().value;
    operationCache.delete(oldestKey);
  }
  
  // Add new entry
  operationCache.set(key, {
    value,
    timestamp: Date.now()
  });
}

/**
 * Get item from cache
 */
function getFromCache(key) {
  const entry = operationCache.get(key);
  if (entry) {
    // Update timestamp to mark as recently used
    entry.timestamp = Date.now();
    return entry.value;
  }
  return null;
}

/**
 * Handle worker messages
 */
self.onmessage = async function(event) {
  const { type, data, id } = event.data;
  
  try {
    // Ensure worker is initialized
    if (!workerState.initialized && type !== 'init') {
      await initializeWorker();
    }
    
    switch (type) {
      case 'init':
        await initializeWorker();
        self.postMessage({ type: 'initialized', id });
        break;
        
      case 'generate_keys':
        await handleGenerateKeys(data, id);
        break;
        
      case 'encrypt':
        await handleEncrypt(data, id);
        break;
        
      case 'decrypt':
        await handleDecrypt(data, id);
        break;
        
      case 'benchmark':
        await handleBenchmark(data, id);
        break;
        
      case 'clear_cache':
        operationCache.clear();
        self.postMessage({ type: 'cache_cleared', id });
        break;
        
      default:
        WorkerLogger.warn('Unknown message type:', type);
        self.postMessage({ 
          type: 'error', 
          error: `Unknown message type: ${type}`,
          id 
        });
    }
  } catch (error) {
    WorkerLogger.error('Worker error:', error);
    self.postMessage({
      type: 'error',
      error: error.message,
      id
    });
  }
};

/**
 * Handle key generation request
 */
async function handleGenerateKeys(data, id) {
  const { algorithm, params } = data;
  const startTime = performance.now();
  
  try {
    // Generate keys
    const keys = await window.quantumCrypto.generateKeys(algorithm, params);
    
    // Record benchmark data
    const endTime = performance.now();
    workerState.benchmarkData.keyGenerationTime.push({
      algorithm,
      time: endTime - startTime,
      timestamp: Date.now()
    });
    
    // Send keys back
    self.postMessage({
      type: 'keys_generated',
      data: keys,
      id
    });
  } catch (error) {
    WorkerLogger.error(`Failed to generate ${algorithm} keys:`, error);
    self.postMessage({
      type: 'error',
      error: `Failed to generate keys: ${error.message}`,
      id
    });
  }
}

/**
 * Handle encryption request
 */
async function handleEncrypt(data, id) {
  const { algorithm, message, key, params } = data;
  const startTime = performance.now();
  
  try {
    // Create cache key for deterministic operations
    const cacheKey = algorithm + ':' + new TextDecoder().decode(message) + ':' + JSON.stringify(params);
    
    // Check cache for previous result
    let encryptedData = getFromCache(cacheKey);
    
    if (!encryptedData) {
      // Encrypt data
      encryptedData = await window.quantumCrypto.encrypt(algorithm, message, key, params);
      
      // Add to cache if deterministic
      if (params.deterministic) {
        addToCache(cacheKey, encryptedData);
      }
    }
    
    // Record benchmark data
    const endTime = performance.now();
    workerState.benchmarkData.encryptionTime.push({
      algorithm,
      time: endTime - startTime,
      timestamp: Date.now(),
      fromCache: !!getFromCache(cacheKey)
    });
    
    // Send encrypted data back
    self.postMessage({
      type: 'encrypt_complete',
      data: encryptedData,
      id
    });
  } catch (error) {
    WorkerLogger.error(`Failed to encrypt with ${algorithm}:`, error);
    self.postMessage({
      type: 'error',
      error: `Encryption failed: ${error.message}`,
      id
    });
  }
}

/**
 * Handle decryption request
 */
async function handleDecrypt(data, id) {
  const { algorithm, encryptedMessage, key, params } = data;
  const startTime = performance.now();
  
  try {
    // Decrypt data
    const decryptedData = await window.quantumCrypto.decrypt(algorithm, encryptedMessage, key, params);
    
    // Record benchmark data
    const endTime = performance.now();
    workerState.benchmarkData.decryptionTime.push({
      algorithm,
      time: endTime - startTime,
      timestamp: Date.now()
    });
    
    // Send decrypted data back
    self.postMessage({
      type: 'decrypt_complete',
      data: decryptedData,
      id
    });
  } catch (error) {
    WorkerLogger.error(`Failed to decrypt with ${algorithm}:`, error);
    self.postMessage({
      type: 'error',
      error: `Decryption failed: ${error.message}`,
      id
    });
  }
}

/**
 * Handle benchmark request
 */
async function handleBenchmark(data, id) {
  const { algorithm, operation, iterations } = data;
  
  try {
    // Create test data
    const testData = new Uint8Array(1024).fill(1);
    const iterations = iterations || 100;
    
    // Generate keys for testing
    const keys = await window.quantumCrypto.generateKeys(algorithm, {});
    
    // Run the benchmark
    const results = [];
    
    for (let i = 0; i < iterations; i++) {
      const startTime = performance.now();
      
      switch (operation) {
        case 'encrypt':
          await window.quantumCrypto.encrypt(algorithm, testData, keys.publicKey, {});
          break;
        case 'decrypt':
          const encrypted = await window.quantumCrypto.encrypt(algorithm, testData, keys.publicKey, {});
          await window.quantumCrypto.decrypt(algorithm, encrypted, keys.privateKey, {});
          break;
        case 'key_generation':
          await window.quantumCrypto.generateKeys(algorithm, {});
          break;
      }
      
      const endTime = performance.now();
      results.push(endTime - startTime);
    }
    
    // Calculate statistics
    const totalTime = results.reduce((sum, time) => sum + time, 0);
    const averageTime = totalTime / results.length;
    const minTime = Math.min(...results);
    const maxTime = Math.max(...results);
    
    // Send results back
    self.postMessage({
      type: 'benchmark_result',
      data: {
        algorithm,
        operation,
        iterations,
        averageTime,
        minTime,
        maxTime,
        totalTime
      },
      id
    });
  } catch (error) {
    WorkerLogger.error(`Benchmark failed:`, error);
    self.postMessage({
      type: 'error',
      error: `Benchmark failed: ${error.message}`,
      id
    });
  }
}

// Initialize worker
initializeWorker().catch(error => {
  WorkerLogger.error('Failed to initialize worker:', error);
}); 