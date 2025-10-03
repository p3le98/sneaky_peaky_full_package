/**
 * @fileoverview Multi-Device Manager
 * Manages message synchronization across multiple devices
 */

import { CryptoContext } from '../crypto/init';
import { DeviceManager, DeviceTrustLevel } from '../crypto/device-manager';
import { SessionSynchronizer, SessionSyncPacket, SyncStatus } from '../crypto/session-synchronizer';
import { MessageType, MessagePriority } from './secure-message-handler';

/**
 * Interface for transport providers
 */
export interface DeviceTransport {
  /**
   * Send data to a specific device
   */
  sendToDevice(deviceId: string, data: Uint8Array): Promise<boolean>;
  
  /**
   * Broadcast data to all devices
   */
  broadcastToDevices(data: Uint8Array, excludeDeviceIds?: string[]): Promise<void>;
  
  /**
   * Listen for data from devices
   */
  listenForDeviceMessages(callback: (sourceDeviceId: string, data: Uint8Array) => Promise<void>): void;
}

/**
 * Device message types
 */
export enum DeviceMessageType {
  SYNC_REQUEST = 'sync_request',
  SYNC_RESPONSE = 'sync_response',
  SESSION_SYNC = 'session_sync',
  MESSAGE_DELIVERY = 'message_delivery',
  READ_RECEIPT = 'read_receipt',
  DEVICE_ADDED = 'device_added',
  DEVICE_REMOVED = 'device_removed',
  DEVICE_VERIFICATION = 'device_verification'
}

/**
 * Device message
 */
export interface DeviceMessage {
  type: DeviceMessageType;
  timestamp: number;
  sourceDeviceId: string;
  targetDeviceId: string;
  data: any;
}

/**
 * Multi-Device Manager
 * Handles message and session synchronization across multiple devices
 */
export class MultiDeviceManager {
  private readonly crypto: CryptoContext;
  private readonly deviceManager: DeviceManager;
  private readonly sessionSync: SessionSynchronizer;
  private readonly transport: DeviceTransport;
  
  constructor(
    crypto: CryptoContext,
    deviceManager: DeviceManager,
    sessionSync: SessionSynchronizer,
    transport: DeviceTransport
  ) {
    this.crypto = crypto;
    this.deviceManager = deviceManager;
    this.sessionSync = sessionSync;
    this.transport = transport;
  }
  
  /**
   * Initialize the multi-device manager
   */
  async initialize(): Promise<void> {
    // Set up listener for device messages
    this.transport.listenForDeviceMessages(this.handleDeviceMessage.bind(this));
    
    // Sync all sessions to all devices
    await this.syncAllSessions();
    
    console.log('Multi-device manager initialized');
  }
  
  /**
   * Add a new device
   */
  async addDevice(
    deviceId: string,
    deviceName: string,
    publicKey: Uint8Array,
    trustLevel: DeviceTrustLevel = DeviceTrustLevel.BASIC
  ): Promise<void> {
    // Register the device
    await this.deviceManager.registerDevice(
      deviceId,
      deviceName,
      publicKey,
      trustLevel
    );
    
    // Broadcast device added message
    const message: DeviceMessage = {
      type: DeviceMessageType.DEVICE_ADDED,
      timestamp: Date.now(),
      sourceDeviceId: this.deviceManager.getCurrentDeviceId(),
      targetDeviceId: 'all',
      data: {
        deviceId,
        deviceName,
        publicKey: Array.from(publicKey),
        trustLevel
      }
    };
    
    await this.broadcastDeviceMessage(message);
    
    // Sync all sessions to the new device
    await this.syncAllSessions(deviceId);
  }
  
  /**
   * Remove a device
   */
  async removeDevice(deviceId: string): Promise<void> {
    // Remove the device
    await this.deviceManager.removeDevice(deviceId);
    
    // Broadcast device removed message
    const message: DeviceMessage = {
      type: DeviceMessageType.DEVICE_REMOVED,
      timestamp: Date.now(),
      sourceDeviceId: this.deviceManager.getCurrentDeviceId(),
      targetDeviceId: 'all',
      data: {
        deviceId
      }
    };
    
    await this.broadcastDeviceMessage(message);
  }
  
  /**
   * Verify a device
   */
  async verifyDevice(deviceId: string): Promise<void> {
    // Update device trust level
    await this.deviceManager.updateDevice(deviceId, {
      verified: true
    });
    
    // Broadcast device verification message
    const message: DeviceMessage = {
      type: DeviceMessageType.DEVICE_VERIFICATION,
      timestamp: Date.now(),
      sourceDeviceId: this.deviceManager.getCurrentDeviceId(),
      targetDeviceId: 'all',
      data: {
        deviceId,
        verified: true
      }
    };
    
    await this.broadcastDeviceMessage(message);
  }
  
  /**
   * Sync all sessions to all devices
   */
  async syncAllSessions(targetDeviceId: string = 'all'): Promise<void> {
    // Create sync packets for all sessions
    const syncPackets = await this.sessionSync.syncAllSessions(targetDeviceId);
    
    // Send each sync packet to the target device(s)
    for (const syncPacket of syncPackets) {
      // Create a device message
      const message: DeviceMessage = {
        type: DeviceMessageType.SESSION_SYNC,
        timestamp: Date.now(),
        sourceDeviceId: this.deviceManager.getCurrentDeviceId(),
        targetDeviceId: targetDeviceId,
        data: syncPacket
      };
      
      // Send the message
      await this.sendDeviceMessage(message);
    }
  }
  
  /**
   * Send a device message
   */
  private async sendDeviceMessage(message: DeviceMessage): Promise<boolean> {
    try {
      // Serialize the message
      const messageData = new TextEncoder().encode(JSON.stringify(message));
      
      // If target is 'all', broadcast to all devices
      if (message.targetDeviceId === 'all') {
        await this.transport.broadcastToDevices(
          messageData,
          [this.deviceManager.getCurrentDeviceId()] // Exclude current device
        );
        return true;
      }
      
      // Otherwise, send to specific device
      return await this.transport.sendToDevice(message.targetDeviceId, messageData);
    } catch (error) {
      console.error('Failed to send device message:', error);
      return false;
    }
  }
  
  /**
   * Broadcast a device message to all devices
   */
  private async broadcastDeviceMessage(message: DeviceMessage): Promise<void> {
    try {
      // Serialize the message
      const messageData = new TextEncoder().encode(JSON.stringify(message));
      
      // Broadcast to all devices
      await this.transport.broadcastToDevices(
        messageData,
        [this.deviceManager.getCurrentDeviceId()] // Exclude current device
      );
    } catch (error) {
      console.error('Failed to broadcast device message:', error);
    }
  }
  
  /**
   * Handle a received device message
   */
  private async handleDeviceMessage(
    sourceDeviceId: string,
    messageData: Uint8Array
  ): Promise<void> {
    try {
      // Parse the message
      const message: DeviceMessage = JSON.parse(new TextDecoder().decode(messageData));
      
      // Validate the message
      if (!this.validateDeviceMessage(message)) {
        console.warn('Invalid device message received');
        return;
      }
      
      // Update device activity timestamp
      await this.deviceManager.updateActivityTimestamp(sourceDeviceId);
      
      // Handle the message based on type
      switch (message.type) {
        case DeviceMessageType.SESSION_SYNC:
          await this.handleSessionSync(message.data);
          break;
          
        case DeviceMessageType.SYNC_REQUEST:
          await this.handleSyncRequest(message.data);
          break;
          
        case DeviceMessageType.DEVICE_ADDED:
          await this.handleDeviceAdded(message.data);
          break;
          
        case DeviceMessageType.DEVICE_REMOVED:
          await this.handleDeviceRemoved(message.data);
          break;
          
        case DeviceMessageType.DEVICE_VERIFICATION:
          await this.handleDeviceVerification(message.data);
          break;
          
        // Add more message type handlers as needed
          
        default:
          console.warn(`Unknown device message type: ${message.type}`);
      }
    } catch (error) {
      console.error('Error handling device message:', error);
    }
  }
  
  /**
   * Validate a device message
   */
  private validateDeviceMessage(message: DeviceMessage): boolean {
    // Check if source device is known
    if (!this.deviceManager.getDevice(message.sourceDeviceId)) {
      console.warn(`Message from unknown device: ${message.sourceDeviceId}`);
      return false;
    }
    
    // Check if message is for this device
    const currentDeviceId = this.deviceManager.getCurrentDeviceId();
    if (message.targetDeviceId !== 'all' && message.targetDeviceId !== currentDeviceId) {
      console.warn(`Message not intended for this device (${currentDeviceId})`);
      return false;
    }
    
    return true;
  }
  
  /**
   * Handle a session sync message
   */
  private async handleSessionSync(syncPacket: SessionSyncPacket): Promise<void> {
    await this.sessionSync.processSyncPacket(syncPacket);
  }
  
  /**
   * Handle a sync request message
   */
  private async handleSyncRequest(data: any): Promise<void> {
    const { chatId, peerId, requestingDeviceId } = data;
    
    // Create sync packet for the requested session
    try {
      const syncPacket = await this.sessionSync.createSyncPacket(
        chatId,
        peerId,
        requestingDeviceId
      );
      
      // Create a device message
      const message: DeviceMessage = {
        type: DeviceMessageType.SESSION_SYNC,
        timestamp: Date.now(),
        sourceDeviceId: this.deviceManager.getCurrentDeviceId(),
        targetDeviceId: requestingDeviceId,
        data: syncPacket
      };
      
      // Send the message
      await this.sendDeviceMessage(message);
    } catch (error) {
      console.error(`Failed to create sync packet for session ${chatId}:${peerId}:`, error);
    }
  }
  
  /**
   * Handle a device added message
   */
  private async handleDeviceAdded(data: any): Promise<void> {
    const { deviceId, deviceName, publicKey, trustLevel } = data;
    
    // Skip if this is our device
    if (deviceId === this.deviceManager.getCurrentDeviceId()) {
      return;
    }
    
    // Check if the device already exists
    if (this.deviceManager.getDevice(deviceId)) {
      console.log(`Device ${deviceId} already exists`);
      return;
    }
    
    // Register the device
    await this.deviceManager.registerDevice(
      deviceId,
      deviceName,
      new Uint8Array(publicKey),
      trustLevel
    );
  }
  
  /**
   * Handle a device removed message
   */
  private async handleDeviceRemoved(data: any): Promise<void> {
    const { deviceId } = data;
    
    // Skip if this is our device
    if (deviceId === this.deviceManager.getCurrentDeviceId()) {
      console.warn('Received message to remove current device');
      return;
    }
    
    // Check if the device exists
    if (!this.deviceManager.getDevice(deviceId)) {
      console.log(`Device ${deviceId} does not exist`);
      return;
    }
    
    // Remove the device
    await this.deviceManager.removeDevice(deviceId);
  }
  
  /**
   * Handle a device verification message
   */
  private async handleDeviceVerification(data: any): Promise<void> {
    const { deviceId, verified } = data;
    
    // Check if the device exists
    if (!this.deviceManager.getDevice(deviceId)) {
      console.log(`Device ${deviceId} does not exist`);
      return;
    }
    
    // Update device verification
    await this.deviceManager.updateDevice(deviceId, {
      verified
    });
  }
  
  /**
   * Request synchronization of a specific session
   */
  async requestSessionSync(chatId: string, peerId: string): Promise<void> {
    // Create a sync request message
    const message: DeviceMessage = {
      type: DeviceMessageType.SYNC_REQUEST,
      timestamp: Date.now(),
      sourceDeviceId: this.deviceManager.getCurrentDeviceId(),
      targetDeviceId: 'all',
      data: {
        chatId,
        peerId,
        requestingDeviceId: this.deviceManager.getCurrentDeviceId()
      }
    };
    
    // Broadcast the message
    await this.broadcastDeviceMessage(message);
  }
} 