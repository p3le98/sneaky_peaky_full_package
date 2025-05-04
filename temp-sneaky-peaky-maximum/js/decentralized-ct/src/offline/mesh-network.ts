/**
 * Mesh Network Module
 * 
 * This module provides mesh networking capabilities using Bluetooth Low Energy
 * and WiFi Direct for cross-platform communication.
 */

import { BleManager, State, Device } from 'react-native-ble-plx';
import { createHash } from 'crypto';

/**
 * Configuration options for mesh network
 */
export interface MeshNetworkConfig {
  /** Transport types */
  transports: ('ble' | 'wifi-direct')[];
  /** Scan interval in milliseconds */
  scanInterval: number;
  /** Connection timeout in milliseconds */
  connectionTimeout: number;
}

/**
 * Mesh Network class
 */
export class MeshNetwork {
  private config: MeshNetworkConfig;
  private bleManager: BleManager;
  private connectedDevices: Map<string, Device>;
  private messageQueue: Map<string, Uint8Array[]>;
  private isScanning: boolean;

  /**
   * Initialize the mesh network module
   * 
   * @param config Configuration options
   */
  constructor(config: MeshNetworkConfig) {
    this.config = config;
    this.bleManager = new BleManager();
    this.connectedDevices = new Map();
    this.messageQueue = new Map();
    this.isScanning = false;
  }

  /**
   * Start the mesh network
   */
  async start(): Promise<void> {
    // Check Bluetooth state
    const state = await this.bleManager.state();
    if (state !== State.PoweredOn) {
      throw new Error('Bluetooth is not available');
    }
    
    // Start scanning
    await this.startScanning();
  }

  /**
   * Stop the mesh network
   */
  async stop(): Promise<void> {
    // Stop scanning
    this.isScanning = false;
    
    // Disconnect all devices
    for (const device of this.connectedDevices.values()) {
      await device.cancelConnection();
    }
    
    this.connectedDevices.clear();
  }

  /**
   * Start scanning for devices
   */
  private async startScanning(): Promise<void> {
    if (this.isScanning) {
      return;
    }
    
    this.isScanning = true;
    
    // Start BLE scan
    this.bleManager.startDeviceScan(
      null,
      { allowDuplicates: false },
      (error, device) => {
        if (error) {
          console.error('Scan error:', error);
          return;
        }
        
        if (device) {
          this.handleDiscoveredDevice(device);
        }
      }
    );
    
    // Schedule next scan
    setTimeout(() => {
      this.isScanning = false;
      this.startScanning();
    }, this.config.scanInterval);
  }

  /**
   * Handle discovered device
   * 
   * @param device Discovered device
   */
  private async handleDiscoveredDevice(device: Device): Promise<void> {
    // Check if device is already connected
    if (this.connectedDevices.has(device.id)) {
      return;
    }
    
    try {
      // Connect to device
      const connectedDevice = await device.connect({
        timeout: this.config.connectionTimeout,
      });
      
      // Discover services and characteristics
      const discoveredDevice = await connectedDevice.discoverAllServicesAndCharacteristics();
      
      // Store device
      this.connectedDevices.set(device.id, discoveredDevice);
      
      // Start receiving messages
      this.startReceivingMessages(discoveredDevice);
      
      // Process queued messages
      this.processQueuedMessages(discoveredDevice);
    } catch (error) {
      console.error('Failed to connect to device:', error);
    }
  }

  /**
   * Start receiving messages from device
   * 
   * @param device Connected device
   */
  private async startReceivingMessages(device: Device): Promise<void> {
    // Monitor characteristic for incoming messages
    device.monitorCharacteristicForService(
      '0000feef-0000-1000-8000-00805f9b34fb',
      '0000feef-0001-1000-8000-00805f9b34fb',
      (error, characteristic) => {
        if (error) {
          console.error('Monitor error:', error);
          return;
        }
        
        if (characteristic?.value) {
          this.handleReceivedMessage(device.id, characteristic.value);
        }
      }
    );
  }

  /**
   * Handle received message
   * 
   * @param deviceId Device ID
   * @param message Received message
   */
  private handleReceivedMessage(deviceId: string, message: string): void {
    // Convert message to bytes
    const messageBytes = Buffer.from(message, 'base64');
    
    // Get message queue
    let queue = this.messageQueue.get(deviceId);
    if (!queue) {
      queue = [];
      this.messageQueue.set(deviceId, queue);
    }
    
    // Add message to queue
    queue.push(messageBytes);
  }

  /**
   * Process queued messages for device
   * 
   * @param device Connected device
   */
  private async processQueuedMessages(device: Device): Promise<void> {
    const queue = this.messageQueue.get(device.id);
    if (!queue) {
      return;
    }
    
    while (queue.length > 0) {
      const message = queue.shift();
      if (message) {
        await this.sendMessage(device, message);
      }
    }
  }

  /**
   * Send message to device
   * 
   * @param device Target device
   * @param message Message to send
   */
  private async sendMessage(device: Device, message: Uint8Array): Promise<void> {
    try {
      // Write message to characteristic
      await device.writeCharacteristicWithResponseForService(
        '0000feef-0000-1000-8000-00805f9b34fb',
        '0000feef-0001-1000-8000-00805f9b34fb',
        message.toString('base64')
      );
    } catch (error) {
      console.error('Failed to send message:', error);
      
      // Queue message for retry
      let queue = this.messageQueue.get(device.id);
      if (!queue) {
        queue = [];
        this.messageQueue.set(device.id, queue);
      }
      queue.push(message);
    }
  }

  /**
   * Send message to all connected devices
   * 
   * @param message Message to send
   * @returns Promise that resolves with message receipt
   */
  async sendMessage(message: Uint8Array): Promise<string> {
    // Generate message ID
    const messageId = this.generateMessageId(message);
    
    // Send to all connected devices
    for (const device of this.connectedDevices.values()) {
      await this.sendMessage(device, message);
    }
    
    return messageId;
  }

  /**
   * Generate message ID
   * 
   * @param message Message to generate ID for
   * @returns Message ID
   */
  private generateMessageId(message: Uint8Array): string {
    const hash = createHash('sha256');
    hash.update(message);
    hash.update(Date.now().toString());
    return hash.digest('hex');
  }
} 