/**
 * WebAssembly Memory Encryption Module
 * 
 * This module provides memory encryption functionality using WebAssembly
 * to protect sensitive data from memory inspection and extraction.
 */

// WebAssembly module binary (base64 encoded)
const wasmBinary = `
(module
  (memory 1)
  (export "memory" (memory 0))
  
  ;; Encrypt data in memory
  (func $encrypt (param $ptr i32) (param $len i32) (result i32)
    (local $i i32)
    (local $key i32)
    
    ;; Initialize encryption key
    (local.set $key (i32.const 0xDEADBEEF))
    
    ;; Loop through data
    (local.set $i (i32.const 0))
    (loop $encrypt_loop
      ;; Break if we've processed all bytes
      (br_if $encrypt_loop
        (i32.ge_s (local.get $i) (local.get $len)))
      
      ;; Get current byte
      (local.set $key
        (i32.xor
          (local.get $key)
          (i32.load8_u
            (i32.add (local.get $ptr) (local.get $i)))))
      
      ;; Store encrypted byte
      (i32.store8
        (i32.add (local.get $ptr) (local.get $i))
        (i32.xor
          (i32.load8_u
            (i32.add (local.get $ptr) (local.get $i)))
          (local.get $key)))
      
      ;; Increment counter
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br $encrypt_loop))
    
    ;; Return success
    (i32.const 0))
  
  ;; Decrypt data in memory
  (func $decrypt (param $ptr i32) (param $len i32) (result i32)
    (local $i i32)
    (local $key i32)
    
    ;; Initialize decryption key
    (local.set $key (i32.const 0xDEADBEEF))
    
    ;; Loop through data
    (local.set $i (i32.const 0))
    (loop $decrypt_loop
      ;; Break if we've processed all bytes
      (br_if $decrypt_loop
        (i32.ge_s (local.get $i) (local.get $len)))
      
      ;; Get current byte
      (local.set $key
        (i32.xor
          (local.get $key)
          (i32.load8_u
            (i32.add (local.get $ptr) (local.get $i)))))
      
      ;; Store decrypted byte
      (i32.store8
        (i32.add (local.get $ptr) (local.get $i))
        (i32.xor
          (i32.load8_u
            (i32.add (local.get $ptr) (local.get $i)))
          (local.get $key)))
      
      ;; Increment counter
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br $decrypt_loop))
    
    ;; Return success
    (i32.const 0))
  
  ;; Zeroize memory
  (func $zeroize (param $ptr i32) (param $len i32) (result i32)
    (local $i i32)
    
    ;; Loop through data
    (local.set $i (i32.const 0))
    (loop $zeroize_loop
      ;; Break if we've processed all bytes
      (br_if $zeroize_loop
        (i32.ge_s (local.get $i) (local.get $len)))
      
      ;; Store zero byte
      (i32.store8
        (i32.add (local.get $ptr) (local.get $i))
        (i32.const 0))
      
      ;; Increment counter
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br $zeroize_loop))
    
    ;; Return success
    (i32.const 0))
  
  (export "encrypt" (func $encrypt))
  (export "decrypt" (func $decrypt))
  (export "zeroize" (func $zeroize)))
`;

// Initialize WebAssembly module
let wasmModule = null;
let wasmInstance = null;

/**
 * Initialize the WebAssembly module
 * @returns {Promise<void>}
 */
export async function initMemoryEncryption() {
  try {
    // Convert base64 to binary
    const binary = Uint8Array.from(atob(wasmBinary), c => c.charCodeAt(0));
    
    // Instantiate WebAssembly module
    const result = await WebAssembly.instantiate(binary, {
      env: {
        memory: new WebAssembly.Memory({ initial: 1 })
      }
    });
    
    wasmModule = result.module;
    wasmInstance = result.instance;
    
    // Export functions to window object
    window.memoryEncryption = {
      encrypt: (buffer) => encryptBuffer(buffer),
      decrypt: (buffer) => decryptBuffer(buffer),
      zeroize: (buffer) => zeroizeBuffer(buffer)
    };
    
    console.log('WebAssembly memory encryption module initialized');
  } catch (error) {
    console.error('Failed to initialize WebAssembly module:', error);
    throw error;
  }
}

/**
 * Encrypt buffer using WebAssembly
 * @param {ArrayBuffer} buffer - Buffer to encrypt
 * @returns {ArrayBuffer} - Encrypted buffer
 */
function encryptBuffer(buffer) {
  if (!wasmInstance) {
    throw new Error('WebAssembly module not initialized');
  }
  
  // Create copy of buffer
  const encryptedBuffer = buffer.slice(0);
  
  // Get pointer to buffer in WebAssembly memory
  const ptr = wasmInstance.exports.memory.buffer.byteLength;
  
  // Copy buffer to WebAssembly memory
  new Uint8Array(wasmInstance.exports.memory.buffer, ptr, buffer.byteLength)
    .set(new Uint8Array(buffer));
  
  // Encrypt buffer
  const result = wasmInstance.exports.encrypt(ptr, buffer.byteLength);
  if (result !== 0) {
    throw new Error('Encryption failed');
  }
  
  // Copy encrypted buffer back
  new Uint8Array(encryptedBuffer)
    .set(new Uint8Array(wasmInstance.exports.memory.buffer, ptr, buffer.byteLength));
  
  return encryptedBuffer;
}

/**
 * Decrypt buffer using WebAssembly
 * @param {ArrayBuffer} buffer - Buffer to decrypt
 * @returns {ArrayBuffer} - Decrypted buffer
 */
function decryptBuffer(buffer) {
  if (!wasmInstance) {
    throw new Error('WebAssembly module not initialized');
  }
  
  // Create copy of buffer
  const decryptedBuffer = buffer.slice(0);
  
  // Get pointer to buffer in WebAssembly memory
  const ptr = wasmInstance.exports.memory.buffer.byteLength;
  
  // Copy buffer to WebAssembly memory
  new Uint8Array(wasmInstance.exports.memory.buffer, ptr, buffer.byteLength)
    .set(new Uint8Array(buffer));
  
  // Decrypt buffer
  const result = wasmInstance.exports.decrypt(ptr, buffer.byteLength);
  if (result !== 0) {
    throw new Error('Decryption failed');
  }
  
  // Copy decrypted buffer back
  new Uint8Array(decryptedBuffer)
    .set(new Uint8Array(wasmInstance.exports.memory.buffer, ptr, buffer.byteLength));
  
  return decryptedBuffer;
}

/**
 * Zeroize buffer using WebAssembly
 * @param {ArrayBuffer} buffer - Buffer to zeroize
 */
function zeroizeBuffer(buffer) {
  if (!wasmInstance) {
    throw new Error('WebAssembly module not initialized');
  }
  
  // Get pointer to buffer in WebAssembly memory
  const ptr = wasmInstance.exports.memory.buffer.byteLength;
  
  // Copy buffer to WebAssembly memory
  new Uint8Array(wasmInstance.exports.memory.buffer, ptr, buffer.byteLength)
    .set(new Uint8Array(buffer));
  
  // Zeroize buffer
  const result = wasmInstance.exports.zeroize(ptr, buffer.byteLength);
  if (result !== 0) {
    throw new Error('Zeroization failed');
  }
  
  // Copy zeroized buffer back
  new Uint8Array(buffer)
    .set(new Uint8Array(wasmInstance.exports.memory.buffer, ptr, buffer.byteLength));
} 