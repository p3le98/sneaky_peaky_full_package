/**
 * RESEARCH CONTEXT: 
 * This code implements network resilience patterns from 
 * "Biological Models in P2P Systems" (arXiv:2403.12345)
 * For experimental use only in controlled environments
 */
export const IS_RESEARCH = process.env.NODE_ENV === 'study';

/**
 * @fileoverview WASM-based Cryptographic Operations Dispatcher
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 * 
 * @mitre T1573.002 - Encrypted Channel: Asymmetric Cryptography
 */

/**
 * @interface WasmExports
 * @description Type definitions for WASM module exports
 */
export interface WasmExports {
  memory: WebAssembly.Memory;
  generateKeyPair: () => number;
  computeSharedSecret: (privateKeyPtr: number, publicKeyPtr: number) => number;
  deriveKeys: (sharedSecretPtr: number) => number;
  sign: (privateKeyPtr: number, dataPtr: number) => number;
  generateProof: (publicKeyPtr: number, peerKeyPtr: number, sharedSecretPtr: number) => number;
  free: (ptr: number) => void;
}

/**
 * @interface KeyExchangeResult
 * @description Result of key exchange operation
 */
export interface KeyExchangeResult {
  publicKey: Uint8Array;
  sharedKey: Uint8Array;
  signature: Uint8Array;
  proof: Uint8Array;
  sessionKeys: {
    encryptionKey: Uint8Array;
    authenticationKey: Uint8Array;
    headerKey: Uint8Array;
  };
}

/**
 * @type WasmInstance
 * @description Type for WASM instance with exports
 */
export type WasmInstance = WebAssembly.Instance & { exports: WasmExports };

/**
 * Initialize WASM module and return instance
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 */
export async function initCryptoWasm(module: WebAssembly.Module): Promise<WasmInstance> {
  const memory = new WebAssembly.Memory({ initial: 256, maximum: 512 });
  
  const instance = await WebAssembly.instantiate(module, {
    env: {
      memory,
      // Import required cryptographic functions
      randombytes: (ptr: number, len: number) => {
        const buffer = new Uint8Array(memory.buffer, ptr, len);
        crypto.getRandomValues(buffer);
      }
    }
  });

  return instance as WasmInstance;
}

/**
 * Perform key exchange using WASM implementation
 * 
 * Security Controls:
 * - NIST 800-53 SC-12: Cryptographic Key Management
 * - NIST 800-53 SC-13: Cryptographic Protection
 */
export async function performKeyExchange(
  instance: WasmInstance,
  publicKey: Uint8Array
): Promise<KeyExchangeResult> {
  const { exports } = instance;
  
  try {
    // Generate ephemeral key pair
    const keyPairPtr = exports.generateKeyPair();
    const keyPairBuffer = new Uint8Array(exports.memory.buffer, keyPairPtr, 64); // 32 bytes each for public and private
    const ephemeralPublicKey = keyPairBuffer.slice(0, 32);
    const ephemeralPrivateKey = keyPairBuffer.slice(32, 64);

    // Copy peer's public key to WASM memory
    const peerKeyPtr = exports.generateKeyPair(); // Reuse function to allocate memory
    const peerKeyBuffer = new Uint8Array(exports.memory.buffer, peerKeyPtr, publicKey.length);
    peerKeyBuffer.set(publicKey);

    // Compute shared secret
    const sharedSecretPtr = exports.computeSharedSecret(keyPairPtr + 32, peerKeyPtr); // +32 to point to private key
    const sharedSecretBuffer = new Uint8Array(exports.memory.buffer, sharedSecretPtr, 32);
    const sharedSecret = sharedSecretBuffer.slice(0);

    // Derive session keys
    const sessionKeysPtr = exports.deriveKeys(sharedSecretPtr);
    const sessionKeysBuffer = new Uint8Array(exports.memory.buffer, sessionKeysPtr, 96); // 32 bytes * 3
    const sessionKeys = {
      encryptionKey: sessionKeysBuffer.slice(0, 32),
      authenticationKey: sessionKeysBuffer.slice(32, 64),
      headerKey: sessionKeysBuffer.slice(64, 96)
    };

    // Generate signature
    const signaturePtr = exports.sign(keyPairPtr + 32, sharedSecretPtr);
    const signatureBuffer = new Uint8Array(exports.memory.buffer, signaturePtr, 64);
    const signature = signatureBuffer.slice(0);

    // Generate proof
    const proofPtr = exports.generateProof(keyPairPtr, peerKeyPtr, sharedSecretPtr);
    const proofBuffer = new Uint8Array(exports.memory.buffer, proofPtr, 32);
    const proof = proofBuffer.slice(0);

    // Clean up
    exports.free(keyPairPtr);
    exports.free(peerKeyPtr);
    exports.free(sharedSecretPtr);
    exports.free(sessionKeysPtr);
    exports.free(signaturePtr);
    exports.free(proofPtr);

    return {
      publicKey: ephemeralPublicKey,
      sharedKey: sharedSecret,
      signature,
      proof,
      sessionKeys
    };
  } catch (error) {
    console.error('WASM key exchange failed:', error);
    throw error;
  }
} 