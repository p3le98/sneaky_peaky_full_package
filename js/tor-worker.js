/**
 * Tor Worker
 * 
 * This worker handles CPU-intensive Tor operations in a separate thread
 * to avoid blocking the main UI thread and improve performance.
 */

// Import WASM modules when needed
const wasmModules = {};
const circuits = new Map();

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
    // Create WebAssembly memory
    const memory = new WebAssembly.Memory({
      initial: 16,
      maximum: 100,
      shared: false
    });
    
    // Fetch and compile the WASM module
    const response = await fetch(`../wasm/${moduleName}.wasm`);
    const buffer = await response.arrayBuffer();
    
    // Define imports for the WASM module
    const imports = {
      env: {
        memory,
        abort: (msg, file, line, column) => {
          console.error(`WASM abort: ${msg}:${file}:${line}:${column}`);
        },
        now: () => Date.now(),
        random: () => Math.random(),
        // Cryptographic functions if needed
        crypto_random_bytes: (ptr, len) => {
          const buffer = new Uint8Array(memory.buffer, ptr, len);
          crypto.getRandomValues(buffer);
        }
      }
    };
    
    // Instantiate the WASM module
    const result = await WebAssembly.instantiate(buffer, imports);
    const instance = result.instance;
    
    // Store the module with its exports
    wasmModules[moduleName] = {
      memory,
      exports: instance.exports,
      instance
    };
    
    return wasmModules[moduleName];
  } catch (error) {
    console.error(`Worker: Failed to load WASM module ${moduleName}:`, error);
    throw error;
  }
}

/**
 * Create a new Tor circuit
 * @param {Object} params - Circuit parameters including transportType and bridgeInfo
 * @returns {Promise<Object>} - Circuit information
 */
async function createCircuit(params) {
  try {
    // Load required WASM modules
    const cryptoModule = await loadWasmModule('tor_crypto');
    const circuitModule = await loadWasmModule('circuit_builder');
    
    // Parse parameters
    const { transportType, entryNodes, middleNodes, exitNodes, bridgeInfo } = params;
    
    // Get function pointers from WASM modules
    const { createTorCircuit, allocateCircuitMemory, getNodeList } = circuitModule.exports;
    const { generateCircuitKeys } = cryptoModule.exports;
    
    // Allocate memory for circuit
    const circuitPtr = allocateCircuitMemory();
    if (!circuitPtr) {
      throw new Error('Failed to allocate circuit memory');
    }
    
    // Generate keys for the circuit
    const keyPtr = generateCircuitKeys();
    if (!keyPtr) {
      throw new Error('Failed to generate circuit keys');
    }
    
    // Configure transport type (1=direct, 2=meek, 3=snowflake, 4=bridge)
    let transportTypeCode = 1; // direct by default
    switch(transportType) {
      case 'meek': transportTypeCode = 2; break;
      case 'snowflake': transportTypeCode = 3; break;
      case 'bridge': transportTypeCode = 4; break;
    }
    
    // Create the circuit
    const circuitId = createTorCircuit(circuitPtr, keyPtr, transportTypeCode);
    if (!circuitId) {
      throw new Error('Failed to create Tor circuit');
    }
    
    // Get node information
    const nodesPtr = getNodeList(circuitPtr);
    
    // Parse node information from memory
    const nodes = parseNodeList(nodesPtr, circuitModule.memory);
    
    // Store circuit information
    circuits.set(circuitId, {
      id: circuitId,
      ptr: circuitPtr,
      keyPtr: keyPtr,
      params,
      nodes,
      createdAt: Date.now(),
      messageCount: 0,
      transportType
    });
    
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
 * Parse node list from memory buffer
 * @param {number} nodesPtr - Pointer to node list
 * @param {WebAssembly.Memory} memory - WebAssembly memory
 * @returns {Array} - Array of node objects
 */
function parseNodeList(nodesPtr, memory) {
  // Node structure in memory:
  // - id: 32 bytes (null-terminated string)
  // - address: 16 bytes (null-terminated string)
  // - fingerprint: 20 bytes
  // - role: 1 byte (1=guard, 2=middle, 3=exit)
  // Total: 69 bytes per node
  
  const roles = ['unknown', 'guard', 'middle', 'exit'];
  const nodeSize = 69;
  const numNodes = 3; // Typical Tor circuit has 3 nodes
  
  const nodes = [];
  const view = new DataView(memory.buffer);
  
  for (let i = 0; i < numNodes; i++) {
    const nodePtr = nodesPtr + (i * nodeSize);
    
    // Read ID (32 bytes)
    const idBytes = new Uint8Array(memory.buffer, nodePtr, 32);
    const idLength = idBytes.findIndex(b => b === 0);
    const id = new TextDecoder().decode(idBytes.slice(0, idLength !== -1 ? idLength : 32));
    
    // Read address (16 bytes)
    const addrBytes = new Uint8Array(memory.buffer, nodePtr + 32, 16);
    const addrLength = addrBytes.findIndex(b => b === 0);
    const address = new TextDecoder().decode(addrBytes.slice(0, addrLength !== -1 ? addrLength : 16));
    
    // Read fingerprint (20 bytes)
    const fingerprintBytes = new Uint8Array(memory.buffer, nodePtr + 48, 20);
    const fingerprint = Array.from(fingerprintBytes)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    
    // Read role (1 byte)
    const roleCode = view.getUint8(nodePtr + 68);
    const role = roles[roleCode] || 'unknown';
    
    nodes.push({ id, address, fingerprint, role });
  }
  
  return nodes;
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
    
    const circuit = circuits.get(circuitId);
    
    // Load circuit module
    const circuitModule = await loadWasmModule('circuit_builder');
    const { destroyTorCircuit, freeCircuitMemory } = circuitModule.exports;
    
    // Close the circuit
    destroyTorCircuit(circuit.ptr);
    
    // Free allocated memory
    freeCircuitMemory(circuit.ptr);
    
    // Free key memory from crypto module
    const cryptoModule = await loadWasmModule('tor_crypto');
    cryptoModule.exports.freeCircuitKeys(circuit.keyPtr);
    
    // Remove circuit from our map
    circuits.delete(circuitId);
    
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
    
    // Get function pointers
    const { encryptForCircuit } = cryptoModule.exports;
    const { sendThroughCircuit } = circuitModule.exports;
    
    // Encode data as binary
    const dataString = JSON.stringify(data);
    const dataArray = new TextEncoder().encode(dataString);
    
    // Allocate memory in WASM for the data
    const dataPtr = circuitModule.exports.allocateMemory(dataArray.length);
    
    // Copy data to WASM memory
    new Uint8Array(circuitModule.memory.buffer).set(dataArray, dataPtr);
    
    // Encrypt the data
    const encryptedPtr = encryptForCircuit(circuit.keyPtr, dataPtr, dataArray.length);
    
    // Send through circuit
    const success = sendThroughCircuit(circuit.ptr, encryptedPtr, dataArray.length);
    
    // Free allocated memory
    circuitModule.exports.freeMemory(dataPtr);
    circuitModule.exports.freeMemory(encryptedPtr);
    
    // Update circuit message count
    circuit.messageCount++;
    
    return {
      success: !!success
    };
  } catch (error) {
    console.error('Worker: Failed to send data:', error);
    return {
      success: false,
      error: error.message
    };
  }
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