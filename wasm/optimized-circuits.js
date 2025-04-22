/**
 * WASM-optimized Tor Circuit Creation
 * 
 * This module provides WebAssembly-powered circuit creation
 * for improved performance in the Maximum security tier.
 * The WASM module is loaded only when needed to minimize
 * memory usage.
 */

// Module state
let wasmModule = null;
let wasmMemory = null;
let isInitialized = false;
const pendingPromises = new Map();

/**
 * Initialize the WASM module
 * @returns {Promise<boolean>} - Whether initialization was successful
 */
export async function initialize() {
  if (isInitialized) return true;
  
  try {
    // Create WebAssembly memory
    wasmMemory = new WebAssembly.Memory({
      initial: 16, // 1MB initial (16 x 64KB pages)
      maximum: 256, // 16MB maximum (256 x 64KB pages)
      shared: false // No shared memory for compatibility
    });
    
    // Fetch and compile the WASM module
    const response = await fetch('wasm/optimized-circuits.wasm');
    const buffer = await response.arrayBuffer();
    
    const module = await WebAssembly.compile(buffer);
    
    // Define imports for the WASM module
    const imports = {
      env: {
        memory: wasmMemory,
        // Import browser crypto functions
        random_bytes: (ptr, length) => {
          const bytes = new Uint8Array(wasmMemory.buffer, ptr, length);
          crypto.getRandomValues(bytes);
        },
        log_message: (ptr, length) => {
          const bytes = new Uint8Array(wasmMemory.buffer, ptr, length);
          const message = new TextDecoder().decode(bytes);
          console.log('[WASM]', message);
        },
        current_time_ms: () => {
          return Date.now();
        }
      }
    };
    
    // Instantiate the WASM module
    const instance = await WebAssembly.instantiate(module, imports);
    wasmModule = instance.exports;
    
    // Initialize the module
    wasmModule.init();
    
    isInitialized = true;
    console.log('WASM circuit module initialized');
    return true;
  } catch (error) {
    console.error('Failed to initialize WASM circuit module:', error);
    return false;
  }
}

/**
 * Create a Tor circuit using the WASM module
 * @param {Object} options - Circuit creation options
 * @returns {Promise<Object>} - The created circuit
 */
export async function createCircuit(options) {
  if (!isInitialized) {
    await initialize();
  }
  
  try {
    // Generate a unique circuit ID
    const circuitId = generateCircuitId();
    
    // Convert options to WASM-compatible format
    const wasmOptions = prepareOptions(options);
    
    // Create a promise that will be resolved when the circuit is created
    const resultPromise = new Promise((resolve, reject) => {
      pendingPromises.set(circuitId, { resolve, reject });
    });
    
    // Start circuit creation
    const result = wasmModule.create_circuit(
      wasmOptions.ptr,
      wasmOptions.length,
      circuitId
    );
    
    if (result !== 0) {
      throw new Error(`WASM circuit creation failed with code ${result}`);
    }
    
    // The promise will be resolved by the onCircuitCreated callback
    return await resultPromise;
  } catch (error) {
    console.error('Error creating circuit with WASM:', error);
    throw error;
  }
}

/**
 * Handle circuit creation completion from WASM
 * @param {number} circuitId - The circuit ID
 * @param {number} resultPtr - Pointer to the result data
 * @param {number} resultLength - Length of the result data
 */
export function onCircuitCreated(circuitId, resultPtr, resultLength) {
  const pending = pendingPromises.get(circuitId);
  
  if (!pending) {
    console.error('No pending promise for circuit ID', circuitId);
    return;
  }
  
  try {
    // Read the result data
    const resultBytes = new Uint8Array(wasmMemory.buffer, resultPtr, resultLength);
    const resultJson = new TextDecoder().decode(resultBytes);
    const result = JSON.parse(resultJson);
    
    // Resolve the promise
    pending.resolve(result);
  } catch (error) {
    pending.reject(error);
  } finally {
    pendingPromises.delete(circuitId);
    
    // Free the result memory
    wasmModule.free_result(resultPtr);
  }
}

/**
 * Close a Tor circuit using the WASM module
 * @param {string} circuitId - The circuit ID
 * @returns {Promise<boolean>} - Whether the circuit was closed successfully
 */
export async function closeCircuit(circuitId) {
  if (!isInitialized) {
    throw new Error('WASM circuit module not initialized');
  }
  
  try {
    // Encode the circuit ID for WASM
    const circuitIdBuffer = new TextEncoder().encode(circuitId);
    const circuitIdPtr = wasmModule.alloc(circuitIdBuffer.length);
    
    // Copy the circuit ID to WASM memory
    new Uint8Array(wasmMemory.buffer).set(circuitIdBuffer, circuitIdPtr);
    
    // Close the circuit
    const result = wasmModule.close_circuit(circuitIdPtr, circuitIdBuffer.length);
    
    // Free the memory
    wasmModule.free(circuitIdPtr);
    
    return result === 0;
  } catch (error) {
    console.error('Error closing circuit with WASM:', error);
    return false;
  }
}

/**
 * Send data through a Tor circuit using the WASM module
 * @param {string} circuitId - The circuit ID
 * @param {Uint8Array} data - The data to send
 * @returns {Promise<Object>} - The result of sending the data
 */
export async function sendData(circuitId, data) {
  if (!isInitialized) {
    throw new Error('WASM circuit module not initialized');
  }
  
  try {
    // Encode the circuit ID for WASM
    const circuitIdBuffer = new TextEncoder().encode(circuitId);
    const circuitIdPtr = wasmModule.alloc(circuitIdBuffer.length);
    
    // Copy the circuit ID to WASM memory
    new Uint8Array(wasmMemory.buffer).set(circuitIdBuffer, circuitIdPtr);
    
    // Allocate memory for the data
    const dataPtr = wasmModule.alloc(data.length);
    
    // Copy the data to WASM memory
    new Uint8Array(wasmMemory.buffer).set(data, dataPtr);
    
    // Create a promise that will be resolved when the data is sent
    const sendPromise = new Promise((resolve, reject) => {
      const sendId = generateSendId();
      pendingPromises.set(sendId, { resolve, reject });
      
      // Send the data
      const result = wasmModule.send_data(
        circuitIdPtr, circuitIdBuffer.length,
        dataPtr, data.length,
        sendId
      );
      
      if (result !== 0) {
        pendingPromises.delete(sendId);
        reject(new Error(`WASM data send failed with code ${result}`));
      }
    });
    
    // Free the memory
    wasmModule.free(circuitIdPtr);
    wasmModule.free(dataPtr);
    
    return await sendPromise;
  } catch (error) {
    console.error('Error sending data with WASM:', error);
    throw error;
  }
}

/**
 * Handle data send completion from WASM
 * @param {number} sendId - The send ID
 * @param {number} resultPtr - Pointer to the result data
 * @param {number} resultLength - Length of the result data
 */
export function onDataSent(sendId, resultPtr, resultLength) {
  const pending = pendingPromises.get(sendId);
  
  if (!pending) {
    console.error('No pending promise for send ID', sendId);
    return;
  }
  
  try {
    // Read the result data
    const resultBytes = new Uint8Array(wasmMemory.buffer, resultPtr, resultLength);
    const resultJson = new TextDecoder().decode(resultBytes);
    const result = JSON.parse(resultJson);
    
    // Resolve the promise
    pending.resolve(result);
  } catch (error) {
    pending.reject(error);
  } finally {
    pendingPromises.delete(sendId);
    
    // Free the result memory
    wasmModule.free_result(resultPtr);
  }
}

/**
 * Clean up WASM resources
 * @returns {Promise<boolean>} - Whether cleanup was successful
 */
export async function cleanup() {
  if (!isInitialized) return true;
  
  try {
    // Call the WASM cleanup function
    wasmModule.cleanup();
    
    // Reset the module state
    wasmModule = null;
    wasmMemory = null;
    isInitialized = false;
    pendingPromises.clear();
    
    return true;
  } catch (error) {
    console.error('Error cleaning up WASM module:', error);
    return false;
  }
}

/**
 * Generate a unique circuit ID
 * @returns {string} - The circuit ID
 */
function generateCircuitId() {
  return crypto.randomUUID();
}

/**
 * Generate a unique send ID
 * @returns {string} - The send ID
 */
function generateSendId() {
  return crypto.randomUUID();
}

/**
 * Prepare options for WASM
 * @param {Object} options - The options object
 * @returns {Object} - WASM-compatible options
 */
function prepareOptions(options) {
  // Convert options to JSON
  const optionsJson = JSON.stringify(options);
  const optionsBuffer = new TextEncoder().encode(optionsJson);
  
  // Allocate memory for options
  const ptr = wasmModule.alloc(optionsBuffer.length);
  
  // Copy options to WASM memory
  new Uint8Array(wasmMemory.buffer).set(optionsBuffer, ptr);
  
  return {
    ptr,
    length: optionsBuffer.length
  };
} 