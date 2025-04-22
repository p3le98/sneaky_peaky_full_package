/**
 * Tor Worker
 * 
 * This worker handles CPU-intensive Tor operations in a separate thread
 * to avoid blocking the main UI thread and improve performance.
 */

// Import WASM modules when needed
const wasmModules = {};
const circuits = new Map();

// Track memory usage
let memoryUsage = {
  wasmHeapUsed: 0,
  peakMemory: 0,
  totalAllocations: 0
};

/**
 * Load a WASM module
 * @param {string} moduleName - Name of the module to load
 * @returns {Promise<Object>} - The loaded module
 */
async function loadWasmModule(moduleName) {
  if (wasmModules[moduleName]) {
    return wasmModules[moduleName];
  }
  
  try {
    // In the real implementation, this would load WebAssembly modules
    // For this example, we're using a mock implementation
    const module = {
      name: moduleName,
      memory: new WebAssembly.Memory({ initial: 10, maximum: 100 }),
      exports: {}
    };
    
    // Add mock exports based on module type
    if (moduleName === 'tor_crypto') {
      module.exports.encrypt = (data) => new Uint8Array(data.length);
      module.exports.decrypt = (data) => new Uint8Array(data.length);
      module.exports.generateKeys = () => ({ publicKey: new Uint8Array(32), privateKey: new Uint8Array(32) });
    } else if (moduleName === 'circuit_builder') {
      module.exports.buildCircuit = () => ({ circuitId: crypto.randomUUID() });
      module.exports.sendData = () => true;
      module.exports.closeCircuit = () => true;
    }
    
    wasmModules[moduleName] = module;
    updateMemoryUsage(1024 * 1024); // Simulate 1MB memory usage per module
    
    return module;
  } catch (error) {
    console.error(`Worker: Failed to load WASM module ${moduleName}:`, error);
    throw error;
  }
}

/**
 * Update memory usage statistics
 * @param {number} bytesUsed - Current bytes used
 */
function updateMemoryUsage(bytesUsed) {
  memoryUsage.wasmHeapUsed = bytesUsed;
  memoryUsage.totalAllocations++;
  
  if (bytesUsed > memoryUsage.peakMemory) {
    memoryUsage.peakMemory = bytesUsed;
  }
}

/**
 * Create a new Tor circuit
 * @param {Object} params - Circuit parameters
 * @returns {Promise<Object>} - Circuit information
 */
async function createCircuit(params) {
  try {
    // Load required WASM modules
    const cryptoModule = await loadWasmModule('tor_crypto');
    const circuitModule = await loadWasmModule('circuit_builder');
    
    // Generate keys for the circuit
    const keys = cryptoModule.exports.generateKeys();
    
    // Build the circuit
    const result = circuitModule.exports.buildCircuit();
    const circuitId = result.circuitId;
    
    // Create a simulated circuit with 3 nodes
    const nodes = [
      { id: 'node1', address: '1.2.3.4', role: 'guard' },
      { id: 'node2', address: '2.3.4.5', role: 'middle' },
      { id: 'node3', address: '3.4.5.6', role: 'exit' }
    ];
    
    // Store circuit information
    circuits.set(circuitId, {
      id: circuitId,
      keys,
      params,
      nodes,
      createdAt: Date.now(),
      messageCount: 0
    });
    
    updateMemoryUsage(2 * 1024 * 1024); // Simulate 2MB memory usage per circuit
    
    return {
      success: true,
      circuitId,
      nodes
    };
  } catch (error) {
    console.error('Worker: Failed to create circuit:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Close an existing Tor circuit
 * @param {Object} params - Circuit parameters
 * @returns {Promise<Object>} - Result status
 */
async function closeCircuit(params) {
  try {
    const { circuitId } = params;
    
    if (!circuits.has(circuitId)) {
      return {
        success: false,
        error: 'Circuit not found'
      };
    }
    
    // Close the circuit
    const circuitModule = await loadWasmModule('circuit_builder');
    circuitModule.exports.closeCircuit();
    
    // Remove circuit from our map
    circuits.delete(circuitId);
    
    // Simulate memory cleanup
    updateMemoryUsage(memoryUsage.wasmHeapUsed - 2 * 1024 * 1024);
    
    return {
      success: true
    };
  } catch (error) {
    console.error('Worker: Failed to close circuit:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Send data through a Tor circuit
 * @param {Object} params - Send parameters
 * @returns {Promise<Object>} - Result status
 */
async function sendData(params) {
  try {
    const { circuitId, data } = params;
    
    if (!circuits.has(circuitId)) {
      return {
        success: false,
        error: 'Circuit not found'
      };
    }
    
    const circuit = circuits.get(circuitId);
    
    // Load required WASM modules
    const cryptoModule = await loadWasmModule('tor_crypto');
    const circuitModule = await loadWasmModule('circuit_builder');
    
    // Encrypt the data
    const dataArray = new TextEncoder().encode(JSON.stringify(data));
    const encrypted = cryptoModule.exports.encrypt(dataArray);
    
    // Send through circuit
    circuitModule.exports.sendData(encrypted);
    
    // Update circuit message count
    circuit.messageCount++;
    
    return {
      success: true
    };
  } catch (error) {
    console.error('Worker: Failed to send data:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get memory usage statistics
 * @returns {Promise<Object>} - Memory usage data
 */
async function getMemoryUsage() {
  return memoryUsage;
}

// Message handler
self.onmessage = async function(event) {
  const { id, type, data } = event.data;
  
  let result;
  
  try {
    switch (type) {
      case 'createCircuit':
        result = await createCircuit(data);
        break;
        
      case 'closeCircuit':
        result = await closeCircuit(data);
        break;
        
      case 'sendData':
        result = await sendData(data);
        break;
        
      case 'getMemoryUsage':
        result = await getMemoryUsage();
        break;
        
      default:
        result = {
          success: false,
          error: `Unknown action: ${type}`
        };
    }
    
    self.postMessage({ id, result });
  } catch (error) {
    console.error(`Worker error handling ${type}:`, error);
    self.postMessage({ id, error: error.message });
  }
}; 