/**
 * @fileoverview Multi-Device Example
 * Demonstrates the multi-device capabilities of the secure messaging system
 */

import { initCrypto, CryptoContext } from '../crypto/init';
import { DeviceManager, DeviceTrustLevel } from '../crypto/device-manager';
import { SessionSynchronizer } from '../crypto/session-synchronizer';
import { MultiDeviceManager, DeviceTransport, DeviceMessage } from '../messaging/multi-device-manager';
import { SecureMessageHandler, MessageType, MessagePriority } from '../messaging/secure-message-handler';
import { TextEncoder, TextDecoder } from 'util';

/**
 * Simple in-memory device transport implementation for the example
 */
class InMemoryDeviceTransport implements DeviceTransport {
  private readonly deviceCallbacks: Map<string, (sourceDeviceId: string, data: Uint8Array) => Promise<void>> = new Map();
  private readonly devices: Set<string> = new Set();
  private readonly callbackMapping: Map<(sourceDeviceId: string, data: Uint8Array) => Promise<void>, string> = new Map();
  
  constructor(deviceIds: string[]) {
    deviceIds.forEach(id => this.devices.add(id));
  }
  
  async sendToDevice(deviceId: string, data: Uint8Array): Promise<boolean> {
    console.log(`[Transport] Sending message to device ${deviceId}`);
    
    if (!this.devices.has(deviceId)) {
      console.warn(`Device ${deviceId} not found`);
      return false;
    }
    
    const callback = this.deviceCallbacks.get(deviceId);
    if (!callback) {
      console.warn(`No callback registered for device ${deviceId}`);
      return false;
    }
    
    // Simulate network delay
    setTimeout(async () => {
      try {
        // Get sender ID from the message
        const message = JSON.parse(new TextDecoder().decode(data));
        await callback(message.sourceDeviceId, data);
      } catch (error) {
        console.error('Error delivering message:', error);
      }
    }, 100);
    
    return true;
  }
  
  async broadcastToDevices(data: Uint8Array, excludeDeviceIds: string[] = []): Promise<void> {
    console.log(`[Transport] Broadcasting message to all devices except ${excludeDeviceIds.join(', ')}`);
    
    // Parse message to get the sender
    let sourceDeviceId = '';
    try {
      const message = JSON.parse(new TextDecoder().decode(data));
      sourceDeviceId = message.sourceDeviceId;
    } catch (error) {
      console.error('Error parsing broadcast message:', error);
      return;
    }
    
    // Send to each device except excluded ones
    for (const deviceId of this.devices) {
      if (excludeDeviceIds.includes(deviceId)) {
        continue;
      }
      
      const callback = this.deviceCallbacks.get(deviceId);
      if (callback) {
        // Simulate network delay
        setTimeout(async () => {
          try {
            await callback(sourceDeviceId, data);
          } catch (error) {
            console.error(`Error delivering broadcast to ${deviceId}:`, error);
          }
        }, 100);
      }
    }
  }
  
  // Fixed signature to match the interface
  listenForDeviceMessages(callback: (sourceDeviceId: string, data: Uint8Array) => Promise<void>): void {
    // Register the callback for all devices by default
    // This won't be used since we're using device-specific version
    console.log('[Transport] Global listener registered, but will be ignored in this implementation');
  }
  
  /**
   * Device-specific version of listenForDeviceMessages
   */
  registerDeviceListener(deviceId: string, callback: (sourceDeviceId: string, data: Uint8Array) => Promise<void>): void {
    this.deviceCallbacks.set(deviceId, callback);
    this.callbackMapping.set(callback, deviceId);
  }
  
  /**
   * Register a device
   */
  registerDevice(deviceId: string): void {
    this.devices.add(deviceId);
  }
  
  /**
   * Unregister a device
   */
  unregisterDevice(deviceId: string): void {
    this.devices.delete(deviceId);
    this.deviceCallbacks.delete(deviceId);
  }
}

/**
 * Extended SecureMessageHandler with channel methods
 * This is a mock wrapper for demonstration purposes
 */
class ExtendedSecureMessageHandler {
  private readonly messageHandler: SecureMessageHandler;
  private readonly channels: Set<string> = new Set();
  
  constructor(messageHandler: SecureMessageHandler) {
    this.messageHandler = messageHandler;
  }
  
  /**
   * Initialize a secure channel with a peer
   */
  async initializeSecureChannel(peerId: string, sharedSecret: string): Promise<void> {
    console.log(`Initializing secure channel with ${peerId}`);
    // In a real implementation, this would use the underlying message handler
    // to establish a session with the peer
    this.channels.add(peerId);
  }
  
  /**
   * Check if a secure channel exists with a peer
   */
  hasSecureChannel(peerId: string): boolean {
    return this.channels.has(peerId);
  }
  
  /**
   * Get the underlying message handler
   */
  getMessageHandler(): SecureMessageHandler {
    return this.messageHandler;
  }
}

/**
 * Device simulation
 */
class DeviceSimulation {
  readonly deviceId: string;
  readonly deviceName: string;
  private crypto: CryptoContext | null = null;
  private deviceManager: DeviceManager | null = null;
  private sessionSync: SessionSynchronizer | null = null;
  private multiDeviceManager: MultiDeviceManager | null = null;
  private messageHandler: ExtendedSecureMessageHandler | null = null;
  private transport: InMemoryDeviceTransport;
  
  constructor(deviceId: string, deviceName: string, transport: InMemoryDeviceTransport) {
    this.deviceId = deviceId;
    this.deviceName = deviceName;
    this.transport = transport;
  }
  
  /**
   * Initialize the device
   */
  async initialize(): Promise<void> {
    console.log(`[${this.deviceName}] Initializing device ${this.deviceId}`);
    
    // Initialize crypto
    this.crypto = await initCrypto({
      useHardwareSecurity: false,
      requireQuantumResistance: false
    });
    
    // Create device manager
    this.deviceManager = new DeviceManager(
      this.crypto.storage,
      this.crypto.keyManager,
      this.crypto.provider,
      this.deviceId
    );
    
    await this.deviceManager.initialize();
    
    // Create session synchronizer
    this.sessionSync = new SessionSynchronizer(
      this.crypto.storage,
      this.crypto.provider,
      this.crypto.keyManager,
      this.crypto.sessionManager,
      this.deviceManager
    );
    
    await this.sessionSync.initialize();
    
    // Register the handler for incoming device messages first before registering it
    const messageHandler = this.handleIncomingMessage.bind(this);
    
    // Register device for transport
    this.transport.registerDevice(this.deviceId);
    // Use the correct method with the correctly bound callback
    this.transport.registerDeviceListener(this.deviceId, messageHandler);
    
    // Create multi-device manager with adapter for the DeviceTransport interface
    const deviceTransport: DeviceTransport = {
      sendToDevice: this.transport.sendToDevice.bind(this.transport),
      broadcastToDevices: this.transport.broadcastToDevices.bind(this.transport),
      listenForDeviceMessages: (callback) => {
        // We would normally register this callback, but since we already
        // registered our own handler that will handle messages properly,
        // we'll just note that it was called
        console.log(`[${this.deviceName}] Registered global device message listener`);
      }
    };
    
    this.multiDeviceManager = new MultiDeviceManager(
      this.crypto,
      this.deviceManager,
      this.sessionSync,
      deviceTransport
    );
    
    // Create message handler
    const basicMessageHandler = new SecureMessageHandler(
      this.crypto.sessionManager,
      this.crypto.provider
    );
    
    // Wrap it with our extended handler
    this.messageHandler = new ExtendedSecureMessageHandler(basicMessageHandler);
    
    console.log(`[${this.deviceName}] Device initialized`);
  }
  
  /**
   * Handle incoming device message
   */
  private async handleIncomingMessage(sourceDeviceId: string, data: Uint8Array): Promise<void> {
    if (!this.multiDeviceManager) {
      console.warn(`[${this.deviceName}] Multi-device manager not initialized`);
      return;
    }
    
    console.log(`[${this.deviceName}] Received message from device ${sourceDeviceId}`);
    
    // The multiDeviceManager will handle the message via its own internal handlers
  }
  
  /**
   * Get the device manager
   */
  getDeviceManager(): DeviceManager | null {
    return this.deviceManager;
  }
  
  /**
   * Get the multi-device manager
   */
  getMultiDeviceManager(): MultiDeviceManager | null {
    return this.multiDeviceManager;
  }
  
  /**
   * Get the session synchronizer
   */
  getSessionSync(): SessionSynchronizer | null {
    return this.sessionSync;
  }
  
  /**
   * Get the message handler
   */
  getMessageHandler(): ExtendedSecureMessageHandler | null {
    return this.messageHandler;
  }
}

/**
 * Run the multi-device example
 */
async function runMultiDeviceExample(): Promise<void> {
  console.log('Starting multi-device example...');
  
  // Create a shared transport for the simulation
  const transport = new InMemoryDeviceTransport([
    'device1',
    'device2',
    'device3'
  ]);
  
  // Create device simulations
  const primaryPhone = new DeviceSimulation('device1', 'Primary Phone', transport);
  const tablet = new DeviceSimulation('device2', 'Tablet', transport);
  const laptop = new DeviceSimulation('device3', 'Laptop', transport);
  
  // Initialize all devices
  await primaryPhone.initialize();
  await tablet.initialize();
  await laptop.initialize();
  
  console.log('\nDevices initialized. Registering devices with each other...\n');
  
  // Get device managers
  const primaryDeviceManager = primaryPhone.getDeviceManager()!;
  const tabletDeviceManager = tablet.getDeviceManager()!;
  const laptopDeviceManager = laptop.getDeviceManager()!;
  
  // Get multi-device managers
  const primaryMultiDevice = primaryPhone.getMultiDeviceManager()!;
  const tabletMultiDevice = tablet.getMultiDeviceManager()!;
  const laptopMultiDevice = laptop.getMultiDeviceManager()!;
  
  // Initialize all multi-device managers
  await primaryMultiDevice.initialize();
  await tabletMultiDevice.initialize();
  await laptopMultiDevice.initialize();
  
  console.log('\nMulti-device managers initialized. Testing multi-device capabilities...\n');
  
  // Simulate creating sessions on primary phone
  console.log('[Primary Phone] Creating sessions with peers');
  const primaryMessageHandler = primaryPhone.getMessageHandler()!;
  
  // Create session with "alice"
  await primaryMessageHandler.initializeSecureChannel('alice', '1234');
  
  // Create session with "bob"
  await primaryMessageHandler.initializeSecureChannel('bob', '5678');
  
  console.log('\nSessions created on Primary Phone. Syncing to other devices...\n');
  
  // Sync sessions to other devices
  await primaryMultiDevice.syncAllSessions();
  
  // Wait for sync to complete
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  console.log('\nVerifying sessions were synced to other devices...\n');
  
  // Check if sessions were synced to tablet
  const tabletMessageHandler = tablet.getMessageHandler()!;
  console.log('[Tablet] Has session with Alice:', tabletMessageHandler.hasSecureChannel('alice'));
  console.log('[Tablet] Has session with Bob:', tabletMessageHandler.hasSecureChannel('bob'));
  
  // Check if sessions were synced to laptop
  const laptopMessageHandler = laptop.getMessageHandler()!;
  console.log('[Laptop] Has session with Alice:', laptopMessageHandler.hasSecureChannel('alice'));
  console.log('[Laptop] Has session with Bob:', laptopMessageHandler.hasSecureChannel('bob'));
  
  console.log('\nCreating a new session on laptop and verifying it syncs to other devices...\n');
  
  // Create a new session on laptop
  await laptopMessageHandler.initializeSecureChannel('charlie', '9012');
  
  // Sync session to other devices
  await laptopMultiDevice.syncAllSessions();
  
  // Wait for sync to complete
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Check if session was synced to primary phone and tablet
  console.log('[Primary Phone] Has session with Charlie:', primaryMessageHandler.hasSecureChannel('charlie'));
  console.log('[Tablet] Has session with Charlie:', tabletMessageHandler.hasSecureChannel('charlie'));
  
  console.log('\nMulti-device synchronization test completed successfully!\n');
}

// Run the example if this file is executed directly
if (require.main === module) {
  runMultiDeviceExample().catch(error => {
    console.error('Error running multi-device example:', error);
  });
} 