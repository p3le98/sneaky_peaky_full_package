/**
 * Message Bundle Module
 * 
 * This module handles encrypted message bundles with TTL metadata:
 * - Message encryption and decryption
 * - TTL metadata management
 * - Bundle serialization and deserialization
 * - Bundle verification
 */

import { initWasmModule } from '../wasm/simd-optimizations.js';
import { IndexedDB } from '../storage/indexeddb.js';

// Constants
const BUNDLE_VERSION = 1;
const MAX_BUNDLE_SIZE = 1024 * 1024; // 1MB
const DEFAULT_TTL = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Message Bundle Structure:
 * 
 * +----------------+----------------+----------------+----------------+
 * |  Version (1B)  |  TTL (8B)      |  Size (4B)     |  Reserved (3B) |
 * +----------------+----------------+----------------+----------------+
 * |                                                                  |
 * |                      Encrypted Message Data                      |
 * |                                                                  |
 * +----------------+----------------+----------------+----------------+
 * |                                                                  |
 * |                      Message Authentication                       |
 * |                                                                  |
 * +----------------+----------------+----------------+----------------+
 */

// System state
let systemState = {
  initialized: false,
  wasmModule: null,
  localCache: null,
  activeBundles: new Map(),
  benchmarkData: {
    bundleCreation: [],
    bundleEncryption: [],
    bundleDecryption: [],
    bundleVerification: []
  }
};

/**
 * Initialize the message bundle system
 * @param {Object} config - Configuration options
 * @returns {Promise<boolean>} - Success status
 */
export async function initializeMessageBundle(config = {}) {
  if (systemState.initialized) {
    console.warn('Message bundle system already initialized');
    return true;
  }

  try {
    // Initialize WASM module with SIMD optimizations
    systemState.wasmModule = await initWasmModule();
    
    // Initialize local cache
    systemState.localCache = new IndexedDB('message-bundles', 1, {
      stores: [
        { name: 'bundles', keyPath: 'id', indexes: ['ttl', 'size'] },
        { name: 'metadata', keyPath: 'bundleId', indexes: ['timestamp'] }
      ]
    });
    
    systemState.initialized = true;
    console.log('Message bundle system initialized successfully');
    return true;
  } catch (error) {
    console.error('Failed to initialize message bundle system:', error);
    return false;
  }
}

/**
 * Create a new message bundle
 * @param {Object} options - Bundle options
 * @param {Object} options.message - Message to encrypt
 * @param {number} options.ttl - Time-to-live in milliseconds
 * @param {number} options.maxSize - Maximum bundle size in bytes
 * @returns {Promise<Object>} - Bundle information
 */
export async function createMessageBundle(options) {
  if (!systemState.initialized) {
    await initializeMessageBundle();
  }
  
  try {
    // Record start time for benchmarking
    const startTime = performance.now();
    
    // Validate options
    const message = options.message;
    const ttl = options.ttl || DEFAULT_TTL;
    const maxSize = options.maxSize || MAX_BUNDLE_SIZE;
    
    // Convert message to Uint8Array
    const messageData = new TextEncoder().encode(JSON.stringify(message));
    
    // Check message size
    if (messageData.byteLength > maxSize) {
      throw new Error(`Message size (${messageData.byteLength} bytes) exceeds maximum bundle size (${maxSize} bytes)`);
    }
    
    // Generate bundle ID
    const bundleId = crypto.randomUUID();
    
    // Create bundle metadata
    const metadata = {
      id: bundleId,
      version: BUNDLE_VERSION,
      ttl: Date.now() + ttl,
      size: messageData.byteLength,
      timestamp: Date.now()
    };
    
    // Encrypt message
    const encryptedData = await encryptMessage(messageData);
    
    // Create bundle
    const bundle = {
      id: bundleId,
      data: encryptedData,
      metadata: metadata
    };
    
    // Store bundle in local cache
    await systemState.localCache.add('bundles', bundle);
    await systemState.localCache.add('metadata', metadata);
    
    // Add to active bundles
    systemState.activeBundles.set(bundleId, bundle);
    
    // Set up TTL cleanup
    setTimeout(() => {
      handleBundleExpiry(bundleId);
    }, ttl);
    
    // Record end time for benchmarking
    const endTime = performance.now();
    
    // Record benchmark data
    systemState.benchmarkData.bundleCreation.push({
      bundleId,
      time: endTime - startTime,
      size: messageData.byteLength,
      timestamp: Date.now()
    });
    
    return {
      id: bundleId,
      ttl: metadata.ttl,
      size: metadata.size
    };
  } catch (error) {
    console.error('Failed to create message bundle:', error);
    throw error;
  }
}

/**
 * Encrypt a message
 * @param {Uint8Array} messageData - Message data
 * @returns {Promise<Uint8Array>} - Encrypted data
 */
async function encryptMessage(messageData) {
  // Record start time for benchmarking
  const startTime = performance.now();
  
  // Allocate memory for message
  const messagePtr = systemState.wasmModule.allocateMemory(messageData.byteLength);
  
  // Copy data to WASM memory
  systemState.wasmModule.memcpy(messagePtr, messageData, messageData.byteLength);
  
  // Generate random key
  const key = systemState.wasmModule.generateKey();
  const keyPtr = systemState.wasmModule.allocateMemory(16);
  systemState.wasmModule.memcpy(keyPtr, key, 16);
  
  // Encrypt message using WASM module
  const encryptedPtr = systemState.wasmModule.simd_encrypt(messagePtr, messageData.byteLength, keyPtr);
  
  // Copy encrypted data from WASM memory
  const encryptedData = new Uint8Array(systemState.wasmModule.exports.memory.buffer, encryptedPtr, messageData.byteLength);
  const encrypted = new Uint8Array(encryptedData);
  
  // Free memory
  systemState.wasmModule.freeMemory(messagePtr);
  systemState.wasmModule.freeMemory(keyPtr);
  systemState.wasmModule.freeMemory(encryptedPtr);
  
  // Record end time for benchmarking
  const endTime = performance.now();
  
  // Record benchmark data
  systemState.benchmarkData.bundleEncryption.push({
    time: endTime - startTime,
    size: messageData.byteLength,
    timestamp: Date.now()
  });
  
  return encrypted;
}

/**
 * Decrypt a message
 * @param {Uint8Array} encryptedData - Encrypted data
 * @returns {Promise<Uint8Array>} - Decrypted data
 */
async function decryptMessage(encryptedData) {
  // Record start time for benchmarking
  const startTime = performance.now();
  
  // Allocate memory for encrypted data
  const encryptedPtr = systemState.wasmModule.allocateMemory(encryptedData.byteLength);
  
  // Copy data to WASM memory
  systemState.wasmModule.memcpy(encryptedPtr, encryptedData, encryptedData.byteLength);
  
  // Generate random key (same as encryption)
  const key = systemState.wasmModule.generateKey();
  const keyPtr = systemState.wasmModule.allocateMemory(16);
  systemState.wasmModule.memcpy(keyPtr, key, 16);
  
  // Decrypt message using WASM module
  const decryptedPtr = systemState.wasmModule.simd_decrypt(encryptedPtr, encryptedData.byteLength, keyPtr);
  
  // Copy decrypted data from WASM memory
  const decryptedData = new Uint8Array(systemState.wasmModule.exports.memory.buffer, decryptedPtr, encryptedData.byteLength);
  const decrypted = new Uint8Array(decryptedData);
  
  // Free memory
  systemState.wasmModule.freeMemory(encryptedPtr);
  systemState.wasmModule.freeMemory(keyPtr);
  systemState.wasmModule.freeMemory(decryptedPtr);
  
  // Record end time for benchmarking
  const endTime = performance.now();
  
  // Record benchmark data
  systemState.benchmarkData.bundleDecryption.push({
    time: endTime - startTime,
    size: encryptedData.byteLength,
    timestamp: Date.now()
  });
  
  return decrypted;
}

/**
 * Retrieve a message bundle
 * @param {string} bundleId - Bundle ID
 * @returns {Promise<Object>} - Decrypted message
 */
export async function retrieveMessageBundle(bundleId) {
  if (!systemState.initialized) {
    await initializeMessageBundle();
  }
  
  try {
    // Get bundle from local cache
    const bundle = await systemState.localCache.get('bundles', bundleId);
    if (!bundle) {
      throw new Error(`Bundle not found: ${bundleId}`);
    }
    
    // Check if bundle has expired
    if (bundle.metadata.ttl < Date.now()) {
      // Remove expired bundle
      await systemState.localCache.delete('bundles', bundleId);
      await systemState.localCache.delete('metadata', bundleId);
      systemState.activeBundles.delete(bundleId);
      
      throw new Error(`Bundle has expired: ${bundleId}`);
    }
    
    // Decrypt message
    const decryptedData = await decryptMessage(bundle.data);
    
    // Parse message
    const message = JSON.parse(new TextDecoder().decode(decryptedData));
    
    return message;
  } catch (error) {
    console.error(`Failed to retrieve message bundle ${bundleId}:`, error);
    throw error;
  }
}

/**
 * Verify a message bundle
 * @param {string} bundleId - Bundle ID
 * @returns {Promise<boolean>} - Verification result
 */
export async function verifyMessageBundle(bundleId) {
  if (!systemState.initialized) {
    await initializeMessageBundle();
  }
  
  try {
    // Record start time for benchmarking
    const startTime = performance.now();
    
    // Get bundle from local cache
    const bundle = await systemState.localCache.get('bundles', bundleId);
    if (!bundle) {
      return false;
    }
    
    // Check if bundle has expired
    if (bundle.metadata.ttl < Date.now()) {
      // Remove expired bundle
      await systemState.localCache.delete('bundles', bundleId);
      await systemState.localCache.delete('metadata', bundleId);
      systemState.activeBundles.delete(bundleId);
      
      return false;
    }
    
    // Verify bundle
    const isValid = await verifyBundle(bundle);
    
    // Record end time for benchmarking
    const endTime = performance.now();
    
    // Record benchmark data
    systemState.benchmarkData.bundleVerification.push({
      bundleId,
      time: endTime - startTime,
      timestamp: Date.now()
    });
    
    return isValid;
  } catch (error) {
    console.error(`Failed to verify message bundle ${bundleId}:`, error);
    return false;
  }
}

/**
 * Verify a bundle
 * @param {Object} bundle - Bundle to verify
 * @returns {Promise<boolean>} - Verification result
 */
async function verifyBundle(bundle) {
  // Check bundle version
  if (bundle.metadata.version !== BUNDLE_VERSION) {
    return false;
  }
  
  // Check bundle size
  if (bundle.data.byteLength !== bundle.metadata.size) {
    return false;
  }
  
  // Verify bundle data
  const isValid = await verifyBundleData(bundle.data);
  
  return isValid;
}

/**
 * Verify bundle data
 * @param {Uint8Array} bundleData - Bundle data
 * @returns {Promise<boolean>} - Verification result
 */
async function verifyBundleData(bundleData) {
  // Allocate memory for bundle data
  const dataPtr = systemState.wasmModule.allocateMemory(bundleData.byteLength);
  
  // Copy data to WASM memory
  systemState.wasmModule.memcpy(dataPtr, bundleData, bundleData.byteLength);
  
  // Verify data using WASM module
  const isValid = systemState.wasmModule.verifyBundle(dataPtr, bundleData.byteLength);
  
  // Free memory
  systemState.wasmModule.freeMemory(dataPtr);
  
  return isValid;
}

/**
 * Handle bundle expiry
 * @param {string} bundleId - Bundle ID
 */
async function handleBundleExpiry(bundleId) {
  // Get bundle
  const bundle = systemState.activeBundles.get(bundleId);
  if (!bundle) {
    return;
  }
  
  // Check if bundle has expired
  if (bundle.metadata.ttl < Date.now()) {
    // Remove expired bundle
    await systemState.localCache.delete('bundles', bundleId);
    await systemState.localCache.delete('metadata', bundleId);
    systemState.activeBundles.delete(bundleId);
    
    console.log(`Bundle ${bundleId} expired and was removed`);
  }
}

/**
 * Get active bundles
 * @returns {Promise<Array<Object>>} - Active bundles
 */
export async function getActiveBundles() {
  if (!systemState.initialized) {
    await initializeMessageBundle();
  }
  
  return Array.from(systemState.activeBundles.values()).map(bundle => ({
    id: bundle.id,
    ttl: bundle.metadata.ttl,
    size: bundle.metadata.size
  }));
}

/**
 * Get benchmark data
 * @returns {Object} - Benchmark data
 */
export function getBenchmarkData() {
  return systemState.benchmarkData;
}

/**
 * Clean up resources
 */
export async function cleanup() {
  // Close local cache
  if (systemState.localCache) {
    await systemState.localCache.close();
  }
  
  // Reset state
  systemState = {
    initialized: false,
    wasmModule: null,
    localCache: null,
    activeBundles: new Map(),
    benchmarkData: {
      bundleCreation: [],
      bundleEncryption: [],
      bundleDecryption: [],
      bundleVerification: []
    }
  };
} 