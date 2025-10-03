/**
 * @file onion-encryption.ts
 * @description Implements layered onion encryption for mixnet routing
 * 
 * This provides the core encryption functionality for implementing onion
 * routing through the mixnet network.
 */

import * as crypto from 'crypto';
import { SecurityLevel } from '../routing/smart-routing-manager';

/**
 * A layer in the onion encryption
 */
export interface OnionLayer {
  nodeId: string;
  publicKey: string;
  nextHop: string;
  network: string;
}

/**
 * Encrypted data and routing information for a single layer
 */
interface LayerData {
  data: Uint8Array;
  nextHop: string;
  instructions: {
    delay?: number;
    padding?: boolean;
    fragmentSize?: number;
    streamId?: string;
  };
}

/**
 * Onion encryption algorithms
 */
export enum OnionEncryptionAlgorithm {
  AES_256_GCM = 'aes-256-gcm',
  CHACHA20_POLY1305 = 'chacha20-poly1305',
  XCHACHA20_POLY1305 = 'xchacha20-poly1305'
}

/**
 * Configuration for onion encryption
 */
export interface OnionEncryptionConfig {
  algorithm: OnionEncryptionAlgorithm;
  includeTiming: boolean;
  includePadding: boolean;
  includeDelay: boolean;
  fragmentMessages: boolean;
  layerSeparation: boolean;
  keyRotationInterval: number;
}

/**
 * Default encryption configuration
 */
const DEFAULT_CONFIG: OnionEncryptionConfig = {
  algorithm: OnionEncryptionAlgorithm.AES_256_GCM,
  includeTiming: true,
  includePadding: true,
  includeDelay: true,
  fragmentMessages: true,
  layerSeparation: true,
  keyRotationInterval: 3600000 // 1 hour
};

/**
 * Implements onion encryption for mixnet routing
 */
export class OnionEncryptor {
  private config: OnionEncryptionConfig;
  private keyCache: Map<string, { publicKey: CryptoKey; created: number }> = new Map();
  
  /**
   * Create a new onion encryptor
   */
  constructor(config: Partial<OnionEncryptionConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }
  
  /**
   * Apply onion encryption to data for a circuit
   * 
   * This wraps data in multiple layers of encryption, one for each hop
   * in the circuit.
   * 
   * @param data The original data to encrypt
   * @param layers The circuit layers, in order from exit to entry
   * @param recipient The final message recipient
   * @param securityLevel The security level for the message
   * @returns Encrypted onion data
   */
  async encryptData(
    data: Uint8Array,
    layers: OnionLayer[],
    recipient: string,
    securityLevel: SecurityLevel
  ): Promise<Uint8Array> {
    if (!layers || layers.length === 0) {
      throw new Error('At least one layer is required for onion encryption');
    }
    
    // Start with the innermost layer (exit node)
    let currentData = data;
    let currentDestination = recipient;
    
    // Generate message ID for tracking
    const messageId = crypto.randomUUID();
    
    // Apply encryption in reverse order (exit to entry)
    // This builds the onion from the inside out
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i];
      
      // Get or generate encryption key for this layer
      const encryptionKey = await this.getLayerEncryptionKey(layer);
      
      // Prepare layer-specific information
      const layerInfo: LayerData = {
        data: currentData,
        nextHop: currentDestination,
        instructions: {}
      };
      
      // Add timing and padding instructions based on security level and config
      if (this.config.includeDelay && securityLevel === SecurityLevel.MAXIMUM) {
        // Random delay between 1-50ms for timing obfuscation
        layerInfo.instructions.delay = Math.floor(Math.random() * 50) + 1;
      }
      
      if (this.config.includePadding && 
          (securityLevel === SecurityLevel.MAXIMUM || securityLevel === SecurityLevel.HIGH)) {
        layerInfo.instructions.padding = true;
      }
      
      if (this.config.fragmentMessages && securityLevel === SecurityLevel.MAXIMUM) {
        // Set fragment size if message is large enough to fragment
        if (currentData.length > 4096) {
          layerInfo.instructions.fragmentSize = 4096;
        }
      }
      
      // Add stream ID for message reassembly
      layerInfo.instructions.streamId = messageId;
      
      // Encrypt this layer
      currentData = await this.encryptLayer(layerInfo, layer, encryptionKey);
      
      // The next hop for the outer layer is this layer's node
      currentDestination = layer.nodeId;
    }
    
    return currentData;
  }
  
  /**
   * Decrypt a single layer of onion encryption
   * 
   * @param data The encrypted data
   * @param nodeId The ID of the current node
   * @param privateKey The private key for decryption
   * @returns Decrypted layer data and next hop
   */
  async decryptLayer(
    data: Uint8Array,
    nodeId: string,
    privateKey: CryptoKey
  ): Promise<LayerData> {
    // In a real implementation, this would:
    // 1. Use the private key to decrypt the data
    // 2. Authenticate the data to prevent tampering
    // 3. Extract routing instructions
    // 4. Return the decrypted layer data and next hop
    
    // For now, this is a mock implementation
    const algorithm = { name: 'AES-GCM', iv: data.slice(0, 12) };
    
    try {
      // Extract IV from the beginning of the data
      const iv = data.slice(0, 12);
      const encryptedData = data.slice(12);
      
      // Decrypt with the private key
      const decrypted = await crypto.subtle.decrypt(
        algorithm,
        privateKey,
        encryptedData
      );
      
      // Parse the decrypted data
      const jsonStr = new TextDecoder().decode(new Uint8Array(decrypted));
      const layerData = JSON.parse(jsonStr) as LayerData;
      
      return {
        data: new Uint8Array(layerData.data),
        nextHop: layerData.nextHop,
        instructions: layerData.instructions || {}
      };
    } catch (error) {
      throw new Error(`Failed to decrypt onion layer: ${error}`);
    }
  }
  
  /**
   * Encrypt a single layer of the onion
   * 
   * @param layerData The layer data to encrypt
   * @param layer The layer information
   * @param encryptionKey The encryption key for this layer
   * @returns Encrypted layer data
   */
  private async encryptLayer(
    layerData: LayerData,
    layer: OnionLayer,
    encryptionKey: CryptoKey
  ): Promise<Uint8Array> {
    // Convert layer data to JSON
    const jsonStr = JSON.stringify({
      data: Array.from(layerData.data),
      nextHop: layerData.nextHop,
      instructions: layerData.instructions
    });
    
    // Convert to Uint8Array
    const dataToEncrypt = new TextEncoder().encode(jsonStr);
    
    // Generate a random IV
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    // Encrypt with selected algorithm
    const algorithm = { name: 'AES-GCM', iv };
    
    try {
      // Encrypt the data
      const encryptedData = await crypto.subtle.encrypt(
        algorithm,
        encryptionKey,
        dataToEncrypt
      );
      
      // Combine IV and encrypted data
      const result = new Uint8Array(iv.length + encryptedData.byteLength);
      result.set(iv);
      result.set(new Uint8Array(encryptedData), iv.length);
      
      return result;
    } catch (error) {
      throw new Error(`Failed to encrypt onion layer: ${error}`);
    }
  }
  
  /**
   * Get or generate an encryption key for a layer
   * 
   * @param layer The layer to get the key for
   * @returns An encryption key for this layer
   */
  private async getLayerEncryptionKey(layer: OnionLayer): Promise<CryptoKey> {
    // Check if we have a recent key in cache
    const cached = this.keyCache.get(layer.nodeId);
    if (cached && (Date.now() - cached.created) < this.config.keyRotationInterval) {
      return cached.publicKey;
    }
    
    // In a real implementation, we'd either:
    // 1. Use the layer's public key directly
    // 2. Perform key agreement to generate a shared key
    
    // For now, generate a new key
    const key = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
    
    // Store in cache
    this.keyCache.set(layer.nodeId, {
      publicKey: key,
      created: Date.now()
    });
    
    return key;
  }
  
  /**
   * Update the encryption configuration
   * 
   * @param config New configuration options
   */
  updateConfig(config: Partial<OnionEncryptionConfig>): void {
    this.config = { ...this.config, ...config };
  }
  
  /**
   * Clear the key cache
   */
  clearKeyCache(): void {
    this.keyCache.clear();
  }
  
  /**
   * Rotate key for a specific node
   * 
   * @param nodeId The node ID to rotate the key for
   */
  async rotateKey(nodeId: string): Promise<void> {
    this.keyCache.delete(nodeId);
    
    // Force key regeneration
    const dummyLayer: OnionLayer = {
      nodeId,
      publicKey: '',
      nextHop: '',
      network: ''
    };
    
    await this.getLayerEncryptionKey(dummyLayer);
  }
} 