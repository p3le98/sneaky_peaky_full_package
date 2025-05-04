
// WASM loader for pq-crypto.wasm
// This file loads the WebAssembly module

let wasmModule = null;
let wasmMemory = null;

/**
 * Initialize the WASM module
 */
export async function initialize() {
  if (wasmModule) {
    return wasmModule;
  }
  
  try {
    // Create WebAssembly memory
    wasmMemory = new WebAssembly.Memory({
      initial: 16,
      maximum: 100,
      shared: false
    });
    
    // Fetch and compile the WASM module
    const response = await fetch('pq-crypto.wasm');
    console.log('Fetching WASM module: pq-crypto.wasm');
    const buffer = await response.arrayBuffer();
    
    // Define imports for the WASM module
    const imports = {
      env: {
        memory: wasmMemory,
        // Add required imports here
      }
    };
    
    // Instantiate the WASM module
    const instance = await WebAssembly.instantiate(buffer, imports);
    wasmModule = instance.exports;
    
    console.log('WASM module initialized: pq-crypto.wasm');
    return wasmModule;
  } catch (error) {
    console.error('Failed to initialize WASM module:', error);
    throw error;
  }
}

export async function cleanup() {
  wasmModule = null;
  wasmMemory = null;
}
