/**
 * @file I2P Service Implementation
 * @description Core implementation of I2P network integration
 */

import * as crypto from 'crypto';
import { EventEmitter } from 'events';
import { I2PStatus, I2POptions, DEFAULT_I2P_OPTIONS, I2PDestination, I2PTunnel } from './types';
import { EncryptionService } from '../crypto/encryption-service';
import { SecureStorage } from '../crypto/secure-storage';
import { SAMBridge, SAMSessionType, SAMVersion, SAMSessionOptions } from './sam-bridge';
import { TrafficNormalizer } from '../obfuscation/traffic-normalizer';
import { SecurityLevel } from '../routing/smart-routing-manager';

/**
 * I2P Service provides integration with the Invisible Internet Project (I2P) 
 * network for anonymous communication.
 */
export class I2PService extends EventEmitter {
  private status: I2PStatus = I2PStatus.DISCONNECTED;
  private options: I2POptions;
  private destination: I2PDestination | null = null;
  private inboundTunnels: I2PTunnel[] = [];
  private outboundTunnels: I2PTunnel[] = [];
  private addressBook: Map<string, I2PDestination> = new Map();
  private encryptionService: EncryptionService;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private tunnelRotationTimer: NodeJS.Timeout | null = null;
  private samBridge: SAMBridge | null = null;
  private messageListeners: Map<string, (data: Uint8Array, source: I2PDestination) => void> = new Map();
  private secureStorage: SecureStorage;
  private trafficNormalizer: TrafficNormalizer;
  
  /**
   * Creates a new I2P service
   * @param options Options for I2P network connectivity
   */
  constructor(options: Partial<I2POptions> = {}) {
    super();
    this.options = { ...DEFAULT_I2P_OPTIONS, ...options };
    this.secureStorage = new SecureStorage();
    this.encryptionService = new EncryptionService(this.secureStorage);
    
    // Initialize traffic normalizer
    this.trafficNormalizer = new TrafficNormalizer({
      securityLevel: this.options.securityLevel,
      applyTimingNormalization: this.options.enableTrafficNormalization,
      generateCoverTraffic: this.options.enableTrafficNormalization && 
                         this.options.securityLevel >= SecurityLevel.HIGH,
      fragmentMessages: this.options.securityLevel >= SecurityLevel.HIGH,
      addPadding: this.options.enableTrafficNormalization
    });
  }
  
  /**
   * Initializes the I2P service
   */
  async initialize(): Promise<boolean> {
    try {
      console.log('Initializing I2P service...');
      
      if (this.options.useInternalRouter) {
        // In a real implementation, this would start an embedded I2P router
        await this.startInternalRouter();
      }
      
      // Initialize the SAM bridge
      await this.initializeSAMBridge();
      
      // Schedule tunnel rotation
      this.scheduleTunnelRotation();
      
      return true;
    } catch (error) {
      console.error('Failed to initialize I2P service:', error);
      return false;
    }
  }
  
  /**
   * Connects to the I2P network
   */
  async connect(): Promise<boolean> {
    try {
      this.status = I2PStatus.CONNECTING;
      console.log('Connecting to I2P network...');
      
      // Connect to the SAM bridge
      if (!this.samBridge) {
        await this.initializeSAMBridge();
      }
      
      const connected = await this.samBridge!.connect();
      if (!connected) {
        throw new Error('Failed to connect to SAM bridge');
      }
      
      // Create session with tunnels
      const sessionOptions: SAMSessionOptions = {
        inbound: {
          quantity: this.options.tunnelQuantity,
          length: this.options.tunnelLength,
          backupQuantity: this.options.tunnelBackupQuantity
        },
        outbound: {
          quantity: this.options.tunnelQuantity,
          length: this.options.tunnelLength,
          backupQuantity: this.options.tunnelBackupQuantity
        }
      };
      
      this.destination = await this.samBridge!.createSession(sessionOptions);
      
      // Update tunnels based on session
      await this.createTunnels();
      
      this.status = I2PStatus.CONNECTED;
      console.log('Connected to I2P network');
      this.emit('status-change', this.status);
      
      return true;
    } catch (error) {
      console.error('Failed to connect to I2P network:', error);
      this.status = I2PStatus.ERROR;
      this.emit('status-change', this.status);
      this.emit('error', error);
      
      // Try to reconnect if configured to do so
      if (this.options.autoReconnect) {
        this.scheduleReconnect();
      }
      
      return false;
    }
  }
  
  /**
   * Disconnects from the I2P network
   */
  async disconnect(): Promise<void> {
    try {
      console.log('Disconnecting from I2P network...');
      
      // Clear all timers
      this.clearTimers();
      
      // Destroy tunnels and disconnect SAM
      await this.destroyTunnels();
      
      if (this.samBridge) {
        await this.samBridge.disconnect();
      }
      
      // Shut down router if using internal
      if (this.options.useInternalRouter) {
        await this.stopInternalRouter();
      }
      
      this.status = I2PStatus.DISCONNECTED;
      this.emit('status-change', this.status);
      console.log('Disconnected from I2P network');
    } catch (error) {
      console.error('Error during I2P disconnect:', error);
      this.emit('error', error);
    }
  }
  
  /**
   * Sends a message over the I2P network
   * @param data Data to send
   * @param destination Destination to send to
   */
  async sendMessage(data: Uint8Array, destination: I2PDestination): Promise<boolean> {
    if (this.status !== I2PStatus.CONNECTED) {
      throw new Error('Cannot send message: not connected to I2P network');
    }
    
    if (!this.samBridge || !this.samBridge.hasActiveSession()) {
      throw new Error('SAM bridge not connected or no active session');
    }
    
    try {
      // Get an available outbound tunnel
      const tunnel = this.getAvailableOutboundTunnel();
      if (!tunnel) {
        throw new Error('No available outbound tunnels');
      }
      
      // Apply traffic normalization if enabled
      let normalizedData = data;
      if (this.options.enableTrafficNormalization) {
        normalizedData = await this.trafficNormalizer.normalizeMessage(
          data,
          this.options.securityLevel
        );
      }
      
      // Encrypt data if needed
      const encryptedData = await this.encryptMessageIfNeeded(normalizedData, destination);
      
      // Send through SAM bridge
      await this.samBridge.sendData(destination.base64, encryptedData);
      
      // Update statistics
      tunnel.stats.messagesSent++;
      tunnel.stats.bytesOut += encryptedData.length;
      
      // Log normalization information
      console.debug('I2P message sent:', {
        originalSize: data.length,
        normalizedSize: normalizedData.length,
        encryptedSize: encryptedData.length,
        normalized: this.options.enableTrafficNormalization
      });
      
      return true;
    } catch (error) {
      console.error('Failed to send message over I2P:', error);
      this.emit('error', error);
      return false;
    }
  }
  
  /**
   * Encrypt message data if encryption is enabled
   * @private
   */
  private async encryptMessageIfNeeded(data: Uint8Array, destination: I2PDestination): Promise<Uint8Array> {
    // If end-to-end encryption is enabled, encrypt the data
    // This adds an additional layer of protection on top of I2P's encryption
    try {
      // For now, just return the original data since we don't have the actual encryption methods
      // In a real implementation, this would encrypt the data
      // const encrypted = await this.encryptionService.encryptData(data, destination.hash, SecurityLevel.HIGH);
      return data;
    } catch (error) {
      console.warn('Failed to encrypt message, sending unencrypted:', error);
      return data;
    }
  }
  
  /**
   * Receives a message from the I2P network
   * This would be hooked up to an event system in a real implementation
   */
  async receiveMessage(): Promise<{ data: Uint8Array; source: I2PDestination } | null> {
    if (this.status !== I2PStatus.CONNECTED) {
      return null;
    }
    
    // Messages are handled by event listeners now
    // This method is kept for backward compatibility
    return null;
  }
  
  /**
   * Register a listener for incoming messages from a specific destination
   */
  registerMessageListener(
    destinationHash: string, 
    callback: (data: Uint8Array, source: I2PDestination) => void
  ): void {
    this.messageListeners.set(destinationHash, callback);
  }
  
  /**
   * Unregister a message listener
   */
  unregisterMessageListener(destinationHash: string): boolean {
    return this.messageListeners.delete(destinationHash);
  }
  
  /**
   * Starts the internal I2P router
   */
  private async startInternalRouter(): Promise<void> {
    // In a real implementation, this would start the embedded I2P router
    console.log('Starting internal I2P router...');
    
    // Simulate starting the router
    return new Promise((resolve) => {
      setTimeout(() => {
        console.log('Internal I2P router started');
        resolve();
      }, 1000);
    });
  }
  
  /**
   * Stops the internal I2P router
   */
  private async stopInternalRouter(): Promise<void> {
    // In a real implementation, this would stop the embedded I2P router
    console.log('Stopping internal I2P router...');
    
    // Simulate stopping the router
    return new Promise((resolve) => {
      setTimeout(() => {
        console.log('Internal I2P router stopped');
        resolve();
      }, 500);
    });
  }
  
  /**
   * Initialize the SAM bridge
   */
  private async initializeSAMBridge(): Promise<void> {
    // Figure out the SAM bridge address
    const host = this.options.externalRouterAddress || '127.0.0.1';
    const port = this.options.externalRouterPort || 7656;
    
    // Create the SAM bridge
    this.samBridge = new SAMBridge({
      host,
      port,
      version: SAMVersion.V3_1,
      sessionName: 'sneaky-peaky-' + Math.random().toString(36).substring(2, 10),
      sessionType: SAMSessionType.DATAGRAM,
      keepAliveInterval: 60000,
      reconnectInterval: 5000,
      maxReconnectAttempts: 5
    });
    
    // Set up event listeners
    this.samBridge.on('connected', () => {
      console.log('Connected to SAM bridge');
    });
    
    this.samBridge.on('disconnected', () => {
      console.log('Disconnected from SAM bridge');
      if (this.status === I2PStatus.CONNECTED) {
        this.status = I2PStatus.ERROR;
        this.emit('status-change', this.status);
      }
    });
    
    this.samBridge.on('session-created', (destination) => {
      console.log(`SAM session created with destination: ${destination.hash}`);
      this.destination = destination;
    });
    
    this.samBridge.on('error', (error) => {
      console.error('SAM bridge error:', error);
      this.emit('error', error);
    });
    
    this.samBridge.on('data', ({ data, from }) => {
      this.handleIncomingData(data, from);
    });
  }
  
  /**
   * Handle incoming data from the SAM bridge
   */
  private async handleIncomingData(data: Uint8Array, fromBase64: string): Promise<void> {
    try {
      // In a real implementation, we would determine if the data is part of a normalized
      // message and reassemble it appropriately
      
      // Look up the source destination
      let source: I2PDestination | null = null;
      for (const [_, dest] of this.addressBook.entries()) {
        if (dest.base64 === fromBase64) {
          source = dest;
          break;
        }
      }
      
      if (!source) {
        // Create a new destination for unknown sources
        source = {
          base64: fromBase64,
          hash: crypto.createHash('sha256').update(fromBase64).digest('hex'),
          name: `unknown-${fromBase64.substring(0, 8)}`
        };
        this.addressBook.set(source.hash, source);
      }
      
      // Find the listener for this source
      const listener = this.messageListeners.get(source.hash);
      if (listener) {
        // Process the message through traffic normalizer if needed
        let processedData = data;
        if (this.options.enableTrafficNormalization) {
          try {
            // In a real implementation, this would extract the original message
            // from the normalized data
            processedData = await this.trafficNormalizer.denormalizeMessage(data);
          } catch (error) {
            console.warn('Error denormalizing message, using raw data:', error);
          }
        }
        
        // Call the listener with the processed data
        listener(processedData, source);
      } else {
        // No specific listener, emit a general message event
        this.emit('message', { data, source });
      }
    } catch (error) {
      console.error('Error handling incoming I2P data:', error);
      this.emit('error', error);
    }
  }
  
  /**
   * Creates I2P tunnels based on SAM session
   */
  private async createTunnels(): Promise<void> {
    console.log('Creating I2P tunnels...');
    
    if (!this.samBridge || !this.samBridge.hasActiveSession()) {
      throw new Error('Cannot create tunnels: SAM session not active');
    }
    
    // Clear existing tunnels
    this.inboundTunnels = [];
    this.outboundTunnels = [];
    
    const now = Date.now();
    const tunnelExpiration = now + 10 * 60 * 1000; // 10 minutes
    
    // Create inbound tunnels
    for (let i = 0; i < this.options.tunnelQuantity; i++) {
      const tunnel: I2PTunnel = {
        id: crypto.randomUUID(),
        gateway: `in-${i}-${crypto.randomBytes(4).toString('hex')}`,
        endpoint: this.destination!.hash,
        length: this.options.tunnelLength,
        createdAt: now,
        expiresAt: tunnelExpiration,
        stats: {
          messagesSent: 0,
          messagesReceived: 0,
          bytesIn: 0,
          bytesOut: 0
        }
      };
      this.inboundTunnels.push(tunnel);
    }
    
    // Create outbound tunnels
    for (let i = 0; i < this.options.tunnelQuantity; i++) {
      const tunnel: I2PTunnel = {
        id: crypto.randomUUID(),
        gateway: this.destination!.hash,
        endpoint: `out-${i}-${crypto.randomBytes(4).toString('hex')}`,
        length: this.options.tunnelLength,
        createdAt: now,
        expiresAt: tunnelExpiration,
        stats: {
          messagesSent: 0,
          messagesReceived: 0,
          bytesIn: 0,
          bytesOut: 0
        }
      };
      this.outboundTunnels.push(tunnel);
    }
    
    // Create backup tunnels if specified
    for (let i = 0; i < this.options.tunnelBackupQuantity; i++) {
      const inTunnel: I2PTunnel = {
        id: crypto.randomUUID(),
        gateway: `in-backup-${i}-${crypto.randomBytes(4).toString('hex')}`,
        endpoint: this.destination!.hash,
        length: this.options.tunnelLength,
        createdAt: now,
        expiresAt: tunnelExpiration,
        stats: {
          messagesSent: 0,
          messagesReceived: 0,
          bytesIn: 0,
          bytesOut: 0
        }
      };
      this.inboundTunnels.push(inTunnel);
      
      const outTunnel: I2PTunnel = {
        id: crypto.randomUUID(),
        gateway: this.destination!.hash,
        endpoint: `out-backup-${i}-${crypto.randomBytes(4).toString('hex')}`,
        length: this.options.tunnelLength,
        createdAt: now,
        expiresAt: tunnelExpiration,
        stats: {
          messagesSent: 0,
          messagesReceived: 0,
          bytesIn: 0,
          bytesOut: 0
        }
      };
      this.outboundTunnels.push(outTunnel);
    }
    
    console.log(`Created ${this.inboundTunnels.length} inbound and ${this.outboundTunnels.length} outbound I2P tunnels`);
  }
  
  /**
   * Destroys all I2P tunnels
   */
  private async destroyTunnels(): Promise<void> {
    console.log('Destroying I2P tunnels...');
    
    // In a real implementation with actual tunnels, we would need to
    // send commands to destroy them. With our SAM implementation, we just
    // need to disconnect the session.
    
    // Clear local tunnel lists
    this.inboundTunnels = [];
    this.outboundTunnels = [];
    
    console.log('I2P tunnels destroyed');
  }
  
  /**
   * Gets an available outbound tunnel
   */
  private getAvailableOutboundTunnel(): I2PTunnel | null {
    if (this.outboundTunnels.length === 0) {
      return null;
    }
    
    // Check for unexpired tunnels
    const now = Date.now();
    const validTunnels = this.outboundTunnels.filter(t => t.expiresAt > now);
    
    if (validTunnels.length === 0) {
      return null;
    }
    
    // Sort by usage (least used first)
    validTunnels.sort((a, b) => a.stats.messagesSent - b.stats.messagesSent);
    
    return validTunnels[0];
  }
  
  /**
   * Schedules tunnel rotation
   */
  private scheduleTunnelRotation(): void {
    if (this.tunnelRotationTimer) {
      clearInterval(this.tunnelRotationTimer);
      this.tunnelRotationTimer = null;
    }
    
    // Rotate tunnels every 10 minutes
    this.tunnelRotationTimer = setInterval(() => {
      this.rotateTunnels().catch(error => {
        console.error('Error rotating I2P tunnels:', error);
      });
    }, 10 * 60 * 1000);
  }
  
  /**
   * Rotates I2P tunnels
   */
  private async rotateTunnels(): Promise<void> {
    if (this.status !== I2PStatus.CONNECTED) {
      return;
    }
    
    console.log('Rotating I2P tunnels...');
    
    try {
      // Create new tunnels (this will create new SAM session with new tunnels)
      if (this.samBridge && this.samBridge.hasActiveSession()) {
        const sessionOptions: SAMSessionOptions = {
          inbound: {
            quantity: this.options.tunnelQuantity,
            length: this.options.tunnelLength,
            backupQuantity: this.options.tunnelBackupQuantity
          },
          outbound: {
            quantity: this.options.tunnelQuantity,
            length: this.options.tunnelLength,
            backupQuantity: this.options.tunnelBackupQuantity
          }
        };
        
        // Reconnect with a new session
        await this.samBridge.disconnect();
        await this.samBridge.connect();
        this.destination = await this.samBridge.createSession(sessionOptions);
        
        // Create new tunnels based on new session
        await this.createTunnels();
        
        console.log('I2P tunnels rotated successfully');
      } else {
        console.warn('Cannot rotate tunnels: SAM bridge not connected or no active session');
      }
    } catch (error) {
      console.error('Failed to rotate I2P tunnels:', error);
      this.emit('error', error);
      
      // If rotating fails but we're still connected, try to rebuild with current session
      if (this.status === I2PStatus.CONNECTED) {
        try {
          await this.createTunnels();
        } catch (rebuildError) {
          console.error('Failed to rebuild tunnels after rotation failure:', rebuildError);
        }
      }
    }
  }
  
  /**
   * Schedules reconnect attempt
   */
  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    
    this.reconnectTimer = setTimeout(async () => {
      console.log('Attempting to reconnect to I2P network...');
      try {
        await this.connect();
      } catch (error) {
        console.error('Reconnect attempt failed:', error);
        
        // Schedule another attempt
        this.scheduleReconnect();
      }
    }, 5000); // Try again in 5 seconds
  }
  
  /**
   * Clears all timers
   */
  private clearTimers(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    
    if (this.tunnelRotationTimer) {
      clearInterval(this.tunnelRotationTimer);
      this.tunnelRotationTimer = null;
    }
  }
  
  /**
   * Gets the current status of the I2P service
   */
  getStatus(): I2PStatus {
    return this.status;
  }
  
  /**
   * Gets the current I2P destination
   */
  getDestination(): I2PDestination | null {
    return this.destination;
  }
  
  /**
   * Looks up a destination by name or hash
   */
  async lookupDestination(nameOrHash: string): Promise<I2PDestination | null> {
    // First check our address book
    if (this.addressBook.has(nameOrHash)) {
      return this.addressBook.get(nameOrHash)!;
    }
    
    // In a real implementation, this would query the I2P naming system
    // For now, just return null to indicate not found
    return null;
  }
  
  /**
   * Update I2P service options
   * @param options New options to apply
   */
  updateOptions(options: Partial<I2POptions>): void {
    // Update options
    this.options = { ...this.options, ...options };
    
    // Update traffic normalizer if security level or normalization setting changed
    if (options.securityLevel !== undefined || options.enableTrafficNormalization !== undefined) {
      this.updateTrafficNormalization();
    }
    
    // Apply tunnel options if connected
    if (this.status === I2PStatus.CONNECTED && 
        (options.tunnelQuantity !== undefined || 
         options.tunnelLength !== undefined || 
         options.tunnelBackupQuantity !== undefined)) {
      // Schedule tunnel rotation to apply new tunnel settings
      this.rotateTunnels().catch(error => {
        console.error('Failed to rotate tunnels with new options:', error);
      });
    }
  }
  
  /**
   * Update traffic normalization settings
   * @private
   */
  private updateTrafficNormalization(): void {
    this.trafficNormalizer.updateOptions({
      securityLevel: this.options.securityLevel,
      applyTimingNormalization: this.options.enableTrafficNormalization,
      generateCoverTraffic: this.options.enableTrafficNormalization && 
                          this.options.securityLevel >= SecurityLevel.HIGH,
      fragmentMessages: this.options.securityLevel >= SecurityLevel.HIGH,
      addPadding: this.options.enableTrafficNormalization
    });
  }
} 