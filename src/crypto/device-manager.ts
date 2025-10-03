/**
 * @fileoverview Device Manager
 * Manages a user's devices and handles device registration, authentication, and removal
 */

import { SecureStorage } from './secure-storage';
import { CryptoProvider } from './providers';
import { KeyManager, KeyType } from './key-manager';

/**
 * Device information structure
 */
export interface DeviceInfo {
  id: string;               // Unique identifier for the device
  name: string;             // User-friendly device name
  publicKey: Uint8Array;    // Device's identity public key
  registeredAt: number;     // Registration timestamp
  lastActive: number;       // Last activity timestamp
  verified: boolean;        // Whether this device has been verified
  capabilities: Set<string>;// Device capabilities (hardware security, etc.)
  pushToken?: string;       // Optional push notification token
}

/**
 * Represents the trust level for a device
 */
export enum DeviceTrustLevel {
  UNTRUSTED = 0,
  BASIC = 1,
  VERIFIED = 2,
  SELF = 3
}

/**
 * Device Manager
 * Handles registration, authentication, and management of a user's devices
 */
export class DeviceManager {
  private readonly storage: SecureStorage;
  private readonly keyManager: KeyManager;
  private readonly cryptoProvider: CryptoProvider;
  
  private currentDeviceId: string;
  private devices: Map<string, DeviceInfo> = new Map();
  private deviceKeys: Map<string, Uint8Array> = new Map();
  
  constructor(
    storage: SecureStorage,
    keyManager: KeyManager,
    cryptoProvider: CryptoProvider,
    currentDeviceId: string
  ) {
    this.storage = storage;
    this.keyManager = keyManager;
    this.cryptoProvider = cryptoProvider;
    this.currentDeviceId = currentDeviceId;
  }
  
  /**
   * Initialize the device manager
   */
  async initialize(): Promise<void> {
    // Load the devices list from storage
    try {
      const devicesData = await this.storage.retrieveKey('devices');
      if (devicesData) {
        const devicesList = JSON.parse(new TextDecoder().decode(devicesData));
        for (const device of devicesList) {
          this.devices.set(device.id, {
            ...device,
            publicKey: new Uint8Array(device.publicKey),
            capabilities: new Set(device.capabilities)
          });
        }
      }
      
      // Load device keys
      for (const [deviceId, device] of this.devices.entries()) {
        try {
          const keyData = await this.storage.retrieveKey(`device-key:${deviceId}`);
          if (keyData) {
            this.deviceKeys.set(deviceId, keyData);
          }
        } catch (error) {
          console.warn(`Failed to load key for device ${deviceId}:`, error);
        }
      }
      
      // Create a device entry for the current device if it doesn't exist
      if (!this.devices.has(this.currentDeviceId)) {
        await this.registerCurrentDevice();
      }
    } catch (error) {
      console.error('Error initializing device manager:', error);
      // If loading fails, start with just the current device
      await this.registerCurrentDevice();
    }
  }
  
  /**
   * Register the current device
   */
  private async registerCurrentDevice(): Promise<void> {
    // Generate a device key pair
    // Instead of checking if key exists, we'll generate a new one
    // and let the KeyManager handle potential duplicates
    const keyPair = await this.cryptoProvider.generateKeyPair();
    
    // Create device info
    const deviceInfo: DeviceInfo = {
      id: this.currentDeviceId,
      name: 'This device',
      publicKey: keyPair.publicKey,
      registeredAt: Date.now(),
      lastActive: Date.now(),
      verified: true,
      capabilities: new Set(['standard']),
    };
    
    // Check for hardware security capability
    try {
      // Use optional chaining for isHardwareSecurityAvailable
      // This is a safer approach that won't break if the method doesn't exist
      const hardwareAvailable = await this.checkHardwareAvailability();
      if (hardwareAvailable) {
        deviceInfo.capabilities.add('hardware-security');
      }
    } catch (error) {
      console.warn('Error checking hardware security availability:', error);
    }
    
    // Store the device
    this.devices.set(this.currentDeviceId, deviceInfo);
    this.deviceKeys.set(this.currentDeviceId, keyPair.publicKey);
    
    // Save to storage
    await this.saveDevices();
  }
  
  /**
   * Check if hardware security is available
   */
  private async checkHardwareAvailability(): Promise<boolean> {
    // This is a safer approach to check for hardware security
    // that won't break if the method doesn't exist
    if (typeof this.cryptoProvider.isHardwareSecurityAvailable === 'function') {
      return await this.cryptoProvider.isHardwareSecurityAvailable();
    }
    
    return false;
  }
  
  /**
   * Register a new device
   */
  async registerDevice(
    deviceId: string,
    deviceName: string,
    publicKey: Uint8Array,
    trustLevel: DeviceTrustLevel = DeviceTrustLevel.BASIC,
    capabilities: string[] = ['standard']
  ): Promise<void> {
    if (this.devices.has(deviceId)) {
      throw new Error(`Device with ID ${deviceId} already exists`);
    }
    
    // Create device info
    const deviceInfo: DeviceInfo = {
      id: deviceId,
      name: deviceName,
      publicKey,
      registeredAt: Date.now(),
      lastActive: Date.now(),
      verified: trustLevel >= DeviceTrustLevel.VERIFIED,
      capabilities: new Set(capabilities),
    };
    
    // Store the device
    this.devices.set(deviceId, deviceInfo);
    this.deviceKeys.set(deviceId, publicKey);
    
    // Save to storage
    await this.saveDevices();
    
    // Store device key separately - fix the parameter type
    const keyIdBytes = new TextEncoder().encode(`device-key:${deviceId}`);
    await this.storage.storeKey(keyIdBytes, publicKey);
  }
  
  /**
   * Remove a device
   */
  async removeDevice(deviceId: string): Promise<void> {
    if (deviceId === this.currentDeviceId) {
      throw new Error('Cannot remove the current device');
    }
    
    if (!this.devices.has(deviceId)) {
      throw new Error(`Device with ID ${deviceId} does not exist`);
    }
    
    // Remove the device
    this.devices.delete(deviceId);
    this.deviceKeys.delete(deviceId);
    
    // Save to storage
    await this.saveDevices();
    
    // Delete device key
    await this.storage.deleteKey(`device-key:${deviceId}`);
  }
  
  /**
   * Update device information
   */
  async updateDevice(
    deviceId: string,
    updates: Partial<Omit<DeviceInfo, 'id' | 'publicKey' | 'registeredAt'>>
  ): Promise<void> {
    if (!this.devices.has(deviceId)) {
      throw new Error(`Device with ID ${deviceId} does not exist`);
    }
    
    const device = this.devices.get(deviceId)!;
    
    // Apply updates
    if (updates.name) device.name = updates.name;
    if (updates.lastActive) device.lastActive = updates.lastActive;
    if (typeof updates.verified !== 'undefined') device.verified = updates.verified;
    if (updates.pushToken) device.pushToken = updates.pushToken;
    
    // For capabilities, merge rather than replace
    if (updates.capabilities) {
      for (const capability of updates.capabilities) {
        device.capabilities.add(capability);
      }
    }
    
    // Save to storage
    await this.saveDevices();
  }
  
  /**
   * Get a device by ID
   */
  getDevice(deviceId: string): DeviceInfo | null {
    return this.devices.get(deviceId) || null;
  }
  
  /**
   * Get all devices
   */
  getAllDevices(): DeviceInfo[] {
    return Array.from(this.devices.values());
  }
  
  /**
   * Get the current device ID
   */
  getCurrentDeviceId(): string {
    return this.currentDeviceId;
  }
  
  /**
   * Get the current device
   */
  getCurrentDevice(): DeviceInfo | null {
    return this.devices.get(this.currentDeviceId) || null;
  }
  
  /**
   * Check if a device is verified
   */
  isDeviceVerified(deviceId: string): boolean {
    const device = this.devices.get(deviceId);
    return device ? device.verified : false;
  }
  
  /**
   * Get a device's trust level
   */
  getDeviceTrustLevel(deviceId: string): DeviceTrustLevel {
    if (deviceId === this.currentDeviceId) {
      return DeviceTrustLevel.SELF;
    }
    
    const device = this.devices.get(deviceId);
    if (!device) {
      return DeviceTrustLevel.UNTRUSTED;
    }
    
    return device.verified ? DeviceTrustLevel.VERIFIED : DeviceTrustLevel.BASIC;
  }
  
  /**
   * Get a device's public key
   */
  getDevicePublicKey(deviceId: string): Uint8Array | null {
    return this.deviceKeys.get(deviceId) || null;
  }
  
  /**
   * Update the last active timestamp for a device
   */
  async updateActivityTimestamp(deviceId: string): Promise<void> {
    if (!this.devices.has(deviceId)) {
      throw new Error(`Device with ID ${deviceId} does not exist`);
    }
    
    const device = this.devices.get(deviceId)!;
    device.lastActive = Date.now();
    
    // Save to storage
    await this.saveDevices();
  }
  
  /**
   * Save devices to storage
   */
  private async saveDevices(): Promise<void> {
    // Convert devices to serializable format
    const devicesList = Array.from(this.devices.values()).map(device => ({
      ...device,
      publicKey: Array.from(device.publicKey),
      capabilities: Array.from(device.capabilities)
    }));
    
    // Save to storage - fix the parameter type
    const devicesData = new TextEncoder().encode(JSON.stringify(devicesList));
    const deviceKeyBytes = new TextEncoder().encode('devices');
    await this.storage.storeKey(deviceKeyBytes, devicesData);
  }
} 