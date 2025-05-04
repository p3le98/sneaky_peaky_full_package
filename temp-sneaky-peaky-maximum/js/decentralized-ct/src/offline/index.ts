/**
 * Offline Module
 * 
 * This module provides offline-first capabilities for the decentralized
 * Certificate Transparency system.
 */

export * from './bundle-protocol';
export * from './mesh-network';
export * from './sms-fallback';
export * from './storage';
export * from './spectrum';

/**
 * Offline-First Module
 * 
 * This module provides offline-first capabilities including:
 * - Delay-tolerant networking via Bundle Protocol v7
 * - Bluetooth/WiFi Direct mesh messaging
 * - Blockchain-anchored message receipts
 * - SMS fallback using GSM-7 encoding
 */

import { BundleProtocol } from './bundle-protocol';
import { MeshNetwork } from './mesh-network';
import { MessageStore } from './message-store';
import { SMSFallback } from './sms-fallback';
import { SpectrumCompliance } from './spectrum-compliance';

/**
 * Configuration options for offline-first capabilities
 */
export interface OfflineConfig {
  /** Bundle Protocol configuration */
  bundleProtocol: {
    /** Security context */
    securityContext: 'bibe' | 'ipn' | 'dtn';
    /** Bundle lifetime in seconds */
    lifetime: number;
    /** Priority levels */
    priority: 'bulk' | 'normal' | 'expedited';
  };
  /** Mesh network configuration */
  meshNetwork: {
    /** Transport types */
    transports: ('ble' | 'wifi-direct')[];
    /** Scan interval in milliseconds */
    scanInterval: number;
    /** Connection timeout in milliseconds */
    connectionTimeout: number;
  };
  /** Message store configuration */
  messageStore: {
    /** Storage path */
    path: string;
    /** Maximum storage size in bytes */
    maxSize: number;
    /** Encryption key */
    encryptionKey: string;
  };
  /** SMS fallback configuration */
  smsFallback: {
    /** Enable/disable SMS fallback */
    enabled: boolean;
    /** Maximum message size in bytes */
    maxSize: number;
    /** GSM-7 encoding */
    useGsm7: boolean;
  };
  /** Spectrum compliance configuration */
  spectrumCompliance: {
    /** Country code */
    countryCode: string;
    /** Regulatory domain */
    regulatoryDomain: string;
  };
}

/**
 * Offline-First class
 */
export class OfflineFirst {
  private bundleProtocol: BundleProtocol;
  private meshNetwork: MeshNetwork;
  private messageStore: MessageStore;
  private smsFallback: SMSFallback;
  private spectrumCompliance: SpectrumCompliance;
  private config: OfflineConfig;

  /**
   * Initialize the offline-first module
   * 
   * @param config Configuration options
   */
  constructor(config: OfflineConfig) {
    this.config = config;
    this.bundleProtocol = new BundleProtocol(config.bundleProtocol);
    this.meshNetwork = new MeshNetwork(config.meshNetwork);
    this.messageStore = new MessageStore(config.messageStore);
    this.smsFallback = new SMSFallback(config.smsFallback);
    this.spectrumCompliance = new SpectrumCompliance(config.spectrumCompliance);
  }

  /**
   * Send a message
   * 
   * @param destination Destination address
   * @param message Message to send
   * @returns Promise that resolves with message receipt
   */
  async sendMessage(destination: string, message: Uint8Array): Promise<string> {
    // Create bundle
    const bundle = await this.bundleProtocol.createBundle(destination, message);
    
    // Store message
    const messageId = await this.messageStore.storeMessage(bundle);
    
    // Try mesh network first
    try {
      const receipt = await this.meshNetwork.sendMessage(bundle);
      return receipt;
    } catch (error) {
      console.warn('Mesh network failed, falling back to SMS:', error);
      
      // Fall back to SMS if enabled
      if (this.config.smsFallback.enabled) {
        return this.smsFallback.sendMessage(destination, bundle);
      }
      
      throw error;
    }
  }

  /**
   * Receive a message
   * 
   * @param messageId Message ID
   * @returns Promise that resolves with the message
   */
  async receiveMessage(messageId: string): Promise<Uint8Array> {
    // Get message from store
    const message = await this.messageStore.getMessage(messageId);
    
    // Process bundle
    return this.bundleProtocol.processBundle(message);
  }

  /**
   * Start the mesh network
   */
  async startMeshNetwork(): Promise<void> {
    // Check spectrum compliance
    await this.spectrumCompliance.verifyCompliance();
    
    // Start mesh network
    await this.meshNetwork.start();
  }

  /**
   * Stop the mesh network
   */
  async stopMeshNetwork(): Promise<void> {
    await this.meshNetwork.stop();
  }

  /**
   * Clean up resources
   */
  async cleanup(): Promise<void> {
    await this.meshNetwork.stop();
    await this.messageStore.cleanup();
  }
} 