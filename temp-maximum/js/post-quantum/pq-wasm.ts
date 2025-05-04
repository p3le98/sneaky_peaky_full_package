/**
 * PQWasm Module
 * 
 * This module provides WebAssembly bindings for post-quantum cryptographic operations.
 */

interface PQWasmExports {
  sphincs_keygen_public_key: () => number;
  sphincs_keygen_secret_key: () => number;
  sphincs_sign: (messagePtr: number, messageLen: number, secretKeyPtr: number) => number;
  sphincs_verify: (messagePtr: number, messageLen: number, signaturePtr: number, publicKeyPtr: number) => number;
  malloc: (size: number) => number;
  free: (ptr: number) => void;
  memory: WebAssembly.Memory;
}

export class PQWasmLoader {
  private wasmModule: WebAssembly.Module | null = null;
  protected wasmInstance: WebAssembly.Instance | null = null;

  async initialize(): Promise<void> {
    try {
      // Load and compile the WebAssembly module
      const response = await fetch('/pq-crypto.wasm');
      const buffer = await response.arrayBuffer();
      this.wasmModule = await WebAssembly.compile(buffer);
      
      // Instantiate the module
      this.wasmInstance = await WebAssembly.instantiate(this.wasmModule, {
        env: {
          memory: new WebAssembly.Memory({ initial: 256, maximum: 256 }),
          abort: (msg: number, file: number, line: number, column: number) => {
            console.error(`Abort at ${file}:${line}:${column} - ${msg}`);
          }
        }
      });
    } catch (error) {
      console.error('Failed to initialize WebAssembly module:', error);
      throw error;
    }
  }

  cleanup(): void {
    this.wasmInstance = null;
    this.wasmModule = null;
  }
}

export class PQWasmWrapper extends PQWasmLoader {
  private exports: PQWasmExports | null = null;

  constructor() {
    super();
  }

  async initialize(): Promise<void> {
    await super.initialize();
    if (!this.wasmInstance) {
      throw new Error('WebAssembly instance not initialized');
    }
    this.exports = this.wasmInstance.exports as unknown as PQWasmExports;
  }

  sphincsKeyGen(): { publicKey: Uint8Array; secretKey: Uint8Array } {
    if (!this.exports) {
      throw new Error('WebAssembly module not initialized');
    }

    const publicKeyPtr = this.exports.sphincs_keygen_public_key();
    const secretKeyPtr = this.exports.sphincs_keygen_secret_key();

    const publicKey = new Uint8Array(32);
    const secretKey = new Uint8Array(32);

    // Copy memory from WebAssembly to JavaScript using memory view
    const memoryView = new Uint8Array(this.exports.memory.buffer);
    publicKey.set(memoryView.slice(publicKeyPtr, publicKeyPtr + 32));
    secretKey.set(memoryView.slice(secretKeyPtr, secretKeyPtr + 32));

    return { publicKey, secretKey };
  }

  sphincsSign(message: Uint8Array, secretKey: Uint8Array): Uint8Array {
    if (!this.exports) {
      throw new Error('WebAssembly module not initialized');
    }

    // Allocate memory for message and secret key
    const messagePtr = this.exports.malloc(message.length);
    const secretKeyPtr = this.exports.malloc(secretKey.length);

    // Copy data to WebAssembly memory using memory view
    const memoryView = new Uint8Array(this.exports.memory.buffer);
    memoryView.set(message, messagePtr);
    memoryView.set(secretKey, secretKeyPtr);

    // Generate signature
    const signaturePtr = this.exports.sphincs_sign(messagePtr, message.length, secretKeyPtr);
    const signature = new Uint8Array(64);
    signature.set(memoryView.slice(signaturePtr, signaturePtr + 64));

    // Free allocated memory
    this.exports.free(messagePtr);
    this.exports.free(secretKeyPtr);
    this.exports.free(signaturePtr);

    return signature;
  }

  sphincsVerify(message: Uint8Array, signature: Uint8Array, publicKey: Uint8Array): boolean {
    if (!this.exports) {
      throw new Error('WebAssembly module not initialized');
    }

    // Allocate memory for message, signature, and public key
    const messagePtr = this.exports.malloc(message.length);
    const signaturePtr = this.exports.malloc(signature.length);
    const publicKeyPtr = this.exports.malloc(publicKey.length);

    // Copy data to WebAssembly memory using memory view
    const memoryView = new Uint8Array(this.exports.memory.buffer);
    memoryView.set(message, messagePtr);
    memoryView.set(signature, signaturePtr);
    memoryView.set(publicKey, publicKeyPtr);

    // Verify signature
    const result = this.exports.sphincs_verify(
      messagePtr,
      message.length,
      signaturePtr,
      publicKeyPtr
    );

    // Free allocated memory
    this.exports.free(messagePtr);
    this.exports.free(signaturePtr);
    this.exports.free(publicKeyPtr);

    return result === 1;
  }

  cleanup(): void {
    this.exports = null;
    this.cleanup();
  }
} 