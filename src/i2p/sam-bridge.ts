/**
 * @file sam-bridge.ts
 * @description Implementation of I2P SAM (Simple Anonymous Messaging) bridge
 *
 * This provides a bridge interface to the I2P SAM protocol, allowing for
 * programmatic control of I2P connections, tunnels, and messaging.
 */

import { Socket } from 'net';
import { EventEmitter } from 'events';
import { I2PDestination } from './types';

/**
 * SAM connection protocol versions
 */
export enum SAMVersion {
  V3_1 = '3.1',
  V3_0 = '3.0'
}

/**
 * SAM session types
 */
export enum SAMSessionType {
  DATAGRAM = 'DATAGRAM',
  STREAM = 'STREAM',
  RAW = 'RAW'
}

/**
 * SAM bridge configuration
 */
export interface SAMBridgeConfig {
  host: string;
  port: number;
  version: SAMVersion;
  sessionName: string;
  sessionType: SAMSessionType;
  keepAliveInterval: number;
  reconnectInterval: number;
  maxReconnectAttempts: number;
  connectTimeout?: number;
  readTimeout?: number;
  socketOptions?: {
    [key: string]: any;
  };
}

/**
 * Default SAM bridge configuration
 */
const DEFAULT_SAM_CONFIG: SAMBridgeConfig = {
  host: '127.0.0.1',
  port: 7656,
  version: SAMVersion.V3_1,
  sessionName: 'sneaky-peaky-' + Math.random().toString(36).substring(2, 10),
  sessionType: SAMSessionType.DATAGRAM,
  keepAliveInterval: 60000,
  reconnectInterval: 5000,
  maxReconnectAttempts: 5,
  connectTimeout: 30000,
  readTimeout: 60000
};

/**
 * SAM session options
 */
export interface SAMSessionOptions {
  inbound: {
    quantity: number;
    length?: number;
    backupQuantity?: number;
  };
  outbound: {
    quantity: number;
    length?: number;
    backupQuantity?: number;
  };
  options?: {
    [key: string]: string;
  };
}

/**
 * SAM Bridge implementation for I2P
 */
export class SAMBridge extends EventEmitter {
  private config: SAMBridgeConfig;
  private socket: Socket | null = null;
  private isConnected: boolean = false;
  private isSessionCreated: boolean = false;
  private destination: I2PDestination | null = null;
  private keepAliveInterval: NodeJS.Timeout | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private reconnectAttempts: number = 0;
  private pendingCommands: Map<string, { resolve: Function; reject: Function }> = new Map();
  private commandCounter: number = 0;
  private commandBuffer: string = '';
  private connectTimeoutTimer: NodeJS.Timeout | null = null;
  private connectionPromise: Promise<boolean> | null = null;
  private responseHandlers: Map<string, (response: string) => void> = new Map();

  /**
   * Create a new SAM bridge instance
   */
  constructor(config: Partial<SAMBridgeConfig> = {}) {
    super();
    this.config = { ...DEFAULT_SAM_CONFIG, ...config };
  }

  /**
   * Connect to the SAM bridge
   */
  async connect(): Promise<boolean> {
    // If already connecting, return the existing promise
    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    // Create a new connection promise
    this.connectionPromise = new Promise<boolean>((resolve, reject) => {
      if (this.isConnected) {
        this.connectionPromise = null;
        resolve(true);
        return;
      }

      // Clear any existing reconnect timer
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }

      // Set connection timeout
      if (this.connectTimeoutTimer) {
        clearTimeout(this.connectTimeoutTimer);
      }
      
      this.connectTimeoutTimer = setTimeout(() => {
        if (!this.isConnected) {
          const error = new Error(`Connection to SAM bridge timed out after ${this.config.connectTimeout}ms`);
          this.handleConnectionError(error);
          reject(error);
        }
      }, this.config.connectTimeout || 30000);

      try {
        console.log(`Connecting to SAM bridge at ${this.config.host}:${this.config.port}...`);
        
        // Create new socket
        this.socket = new Socket();

        // Set up socket event handlers
        this.socket.on('connect', () => {
          console.log('Socket connected to SAM bridge');
          this.sendHandshake()
            .then(() => {
          this.isConnected = true;
          this.reconnectAttempts = 0;
          this.startKeepAlive();
              
              // Clear connection timeout
              if (this.connectTimeoutTimer) {
                clearTimeout(this.connectTimeoutTimer);
                this.connectTimeoutTimer = null;
              }
              
          this.emit('connected');
              this.connectionPromise = null;
              resolve(true);
            })
            .catch(error => {
              console.error('SAM handshake failed:', error);
              this.handleConnectionError(error);
              reject(error);
            });
        });

        this.socket.on('data', (data) => {
          this.handleData(data);
        });

        this.socket.on('error', (error) => {
          console.error('SAM socket error:', error);
          this.handleConnectionError(error);
          reject(error);
        });

        this.socket.on('close', () => {
          console.log('SAM socket closed');
          this.handleDisconnect();
          
          // Only reject if this was during initial connection
          if (this.connectionPromise) {
            reject(new Error('Connection closed'));
            this.connectionPromise = null;
          }
        });

        // Connect to SAM bridge
        this.socket.connect(this.config.port, this.config.host);
      } catch (error) {
        console.error('Failed to connect to SAM bridge:', error);
        this.handleConnectionError(error);
        reject(error);
      }
    });

    return this.connectionPromise;
  }

  /**
   * Send SAM protocol handshake
   */
  private async sendHandshake(): Promise<void> {
    const command = `HELLO VERSION ${this.config.version}\n`;
    try {
    const response = await this.sendCommand(command);
    if (!response.includes('HELLO REPLY RESULT=OK')) {
      throw new Error(`SAM handshake failed: ${response}`);
      }
      console.log('SAM handshake successful');
    } catch (error) {
      console.error('SAM handshake failed:', error);
      throw error;
    }
  }
  
  /**
   * Create a new SAM session
   * @param options Session options
   */
  async createSession(options: SAMSessionOptions): Promise<I2PDestination> {
    if (!this.isConnected) {
      throw new Error('Not connected to SAM bridge');
    }

    console.log('Creating SAM session...');

    try {
      // Create session options string
      const inOptions = [
        `inbound.quantity=${options.inbound.quantity}`,
        options.inbound.length ? `inbound.length=${options.inbound.length}` : '',
        options.inbound.backupQuantity ? `inbound.backupQuantity=${options.inbound.backupQuantity}` : ''
      ].filter(Boolean).join(' ');

      const outOptions = [
        `outbound.quantity=${options.outbound.quantity}`,
        options.outbound.length ? `outbound.length=${options.outbound.length}` : '',
        options.outbound.backupQuantity ? `outbound.backupQuantity=${options.outbound.backupQuantity}` : ''
      ].filter(Boolean).join(' ');

      // Add any custom options
      const customOptions = options.options ? 
        Object.entries(options.options).map(([key, value]) => `${key}=${value}`).join(' ') : '';

      // All options combined
      const optionsString = [inOptions, outOptions, customOptions].filter(Boolean).join(' ');

      // Build the session create command
      const command = `SESSION CREATE STYLE=${this.config.sessionType} ID=${this.config.sessionName} DESTINATION=TRANSIENT ${optionsString}\n`;
    
    const response = await this.sendCommand(command);
    if (!response.includes('SESSION STATUS RESULT=OK')) {
      throw new Error(`Failed to create SAM session: ${response}`);
    }

      // Extract destination
      const base64Match = response.match(/DESTINATION="?(.*?)"?\s/);
      if (!base64Match || !base64Match[1]) {
        throw new Error('Failed to extract destination from SAM response');
    }

      const base64 = base64Match[1].trim();
    const hash = await this.calculateDestinationHash(base64);

      // Create destination object
    this.destination = {
      base64,
      hash,
      name: this.config.sessionName
    };

      // Mark session as created
    this.isSessionCreated = true;
    this.emit('session-created', this.destination);
    
    return this.destination;
    } catch (error) {
      console.error('Failed to create SAM session:', error);
      throw error;
    }
  }

  /**
   * Send data to an I2P destination
   */
  async sendData(destination: string, data: Uint8Array): Promise<void> {
    if (!this.isConnected || !this.isSessionCreated) {
      throw new Error('Cannot send data: not connected or session not created');
    }

    try {
    if (this.config.sessionType === SAMSessionType.STREAM) {
      // For stream sessions, first establish a connection
      await this.connectToDestination(destination);
      
      // Then send the data over that connection
      // This is a simplified version, in reality would need to track the stream socket
      const command = `DATA ID=${this.config.sessionName} SIZE=${data.length}\n`;
      await this.sendCommand(command);
      
      // Then send the raw data
      if (this.socket) {
        this.socket.write(data);
      }
    } else if (this.config.sessionType === SAMSessionType.DATAGRAM) {
      // For datagram, send directly
      const dataBase64 = Buffer.from(data).toString('base64');
      const command = `DATAGRAM SEND DESTINATION=${destination} SIZE=${data.length}\n${dataBase64}`;
      await this.sendCommand(command);
    } else {
      throw new Error(`Unsupported session type: ${this.config.sessionType}`);
      }
    } catch (error) {
      console.error('Failed to send data:', error);
      throw error;
    }
  }

  /**
   * Connect to a destination (for stream mode)
   */
  private async connectToDestination(destination: string): Promise<void> {
    if (!this.isConnected || !this.isSessionCreated) {
      throw new Error('Cannot connect to destination: not connected or session not created');
    }

    if (this.config.sessionType !== SAMSessionType.STREAM) {
      throw new Error('Connect to destination only available in STREAM mode');
    }

    try {
      const command = `STREAM CONNECT ID=${this.config.sessionName} DESTINATION=${destination}\n`;
    const response = await this.sendCommand(command);
    
    if (!response.includes('STREAM STATUS RESULT=OK')) {
      throw new Error(`Failed to connect to destination: ${response}`);
      }
    } catch (error) {
      console.error('Failed to connect to destination:', error);
      throw error;
    }
  }

  /**
   * Handle received data from the SAM bridge
   */
  private handleData(data: Buffer): void {
    // Add data to buffer
    this.commandBuffer += data.toString();
    
    // Process complete responses
    let endIndex;
    while ((endIndex = this.commandBuffer.indexOf('\n')) !== -1) {
      const response = this.commandBuffer.substring(0, endIndex).trim();
      this.commandBuffer = this.commandBuffer.substring(endIndex + 1);
      
      // Check if this is an asynchronous message from SAM
      if (response.startsWith('DATAGRAM RECEIVED')) {
        this.handleDatagramReceived(response);
      } else {
        // Handle as a command response
        this.handleCommandResponse(response);
      }
    }
  }

  /**
   * Handle a DATAGRAM RECEIVED message from SAM
   */
  private handleDatagramReceived(response: string): void {
    try {
      // Extract source destination and size
      const destMatch = response.match(/DESTINATION="?(.*?)"?\s/);
      const sizeMatch = response.match(/SIZE=(\d+)/);
      
      if (!destMatch || !sizeMatch) {
        throw new Error(`Invalid DATAGRAM RECEIVED format: ${response}`);
      }
      
      const sourceBase64 = destMatch[1].trim();
      const size = parseInt(sizeMatch[1], 10);
      
      // The actual data follows in the buffer after the DATAGRAM RECEIVED line
      const data = this.commandBuffer.substring(0, size);
      this.commandBuffer = this.commandBuffer.substring(size);
      
      // Decode data from Base64
      const decodedData = Buffer.from(data, 'base64');
      
      // Calculate source hash
      this.calculateDestinationHash(sourceBase64).then(hash => {
        // Create source destination object
        const source: I2PDestination = {
          base64: sourceBase64,
          hash
        };
      
        // Emit data event
        this.emit('data', {
          data: decodedData,
          from: source
        });
      });
    } catch (error) {
      console.error('Failed to handle DATAGRAM RECEIVED:', error);
    }
  }

  /**
   * Handle a command response
   */
  private handleCommandResponse(response: string): void {
    // Extract command ID from response if available
    const idMatch = response.match(/^REPLY (\d+) /);
    if (idMatch) {
      const commandId = idMatch[1];
      const pendingCommand = this.pendingCommands.get(commandId);
      
      if (pendingCommand) {
        pendingCommand.resolve(response);
            this.pendingCommands.delete(commandId);
          }
    } else {
      // Check for any registered response handlers
      for (const [prefix, handler] of this.responseHandlers.entries()) {
        if (response.startsWith(prefix)) {
          handler(response);
          return;
        }
      }
    }
  }

  /**
   * Send a command to the SAM bridge
   */
  private async sendCommand(command: string): Promise<string> {
    if (!this.socket) {
      throw new Error('Not connected to SAM bridge');
    }

    return new Promise<string>((resolve, reject) => {
      try {
        // Add command ID for tracking
        const commandId = (++this.commandCounter).toString();
        const commandWithId = command.startsWith('HELLO') ? 
          command : `REPLY ${commandId} ${command}`;
        
        // Store pending command
        this.pendingCommands.set(commandId, { resolve, reject });
        
        // Set timeout for command
        const timeout = setTimeout(() => {
          this.pendingCommands.delete(commandId);
          reject(new Error(`Command timed out: ${command}`));
        }, this.config.readTimeout || 60000);
        
        // Write command to socket
        if (this.socket) {
          this.socket!.write(commandWithId, (err) => {
        if (err) {
          clearTimeout(timeout);
          this.pendingCommands.delete(commandId);
          reject(err);
        }
      });
        } else {
          clearTimeout(timeout);
          this.pendingCommands.delete(commandId);
          reject(new Error('Socket disconnected during command'));
        }
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Start keep-alive mechanism
   */
  private startKeepAlive(): void {
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
    }
    
    if (this.config.keepAliveInterval > 0) {
      this.keepAliveInterval = setInterval(() => {
        if (this.isConnected) {
          this.sendCommand('PING\n').catch(error => {
            console.error('Keep-alive ping failed:', error);
            this.handleConnectionError(error);
          });
        }
      }, this.config.keepAliveInterval);
    }
  }

  /**
   * Handle disconnect
   */
  private handleDisconnect(): void {
    this.isConnected = false;
    this.isSessionCreated = false;
    
    // Clear intervals and timers
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }
    
    if (this.connectTimeoutTimer) {
      clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
    
    // Close socket if open
    if (this.socket) {
      try {
        this.socket.destroy();
      } catch (error) {
        console.error('Error closing socket:', error);
      }
      this.socket = null;
    }
    
    // Reject all pending commands
    for (const [id, { reject }] of this.pendingCommands.entries()) {
      reject(new Error('Connection closed'));
      this.pendingCommands.delete(id);
    }
    
    this.emit('disconnected');
    
    // Attempt to reconnect if configured
    if (this.reconnectAttempts < this.config.maxReconnectAttempts) {
      this.scheduleReconnect();
    }
  }

  /**
   * Handle connection error
   */
  private handleConnectionError(error: any): void {
    console.error('SAM bridge connection error:', error);
    
    // Clean up connection
    this.handleDisconnect();
    
    // Emit error event
    this.emit('error', error);
  }

  /**
   * Schedule reconnection attempt
   */
  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }
    
    const delay = this.calculateReconnectDelay();
    console.log(`Scheduling reconnect in ${delay}ms (attempt ${this.reconnectAttempts + 1})`);
    
    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempts++;
      this.connect().catch(error => {
        console.error(`Reconnect attempt ${this.reconnectAttempts} failed:`, error);
      });
    }, delay);
  }

  /**
   * Calculate reconnect delay with exponential backoff
   */
  private calculateReconnectDelay(): number {
    return Math.min(
      30000, // Max 30 seconds
      this.config.reconnectInterval * Math.pow(1.5, this.reconnectAttempts)
    );
  }

  /**
   * Calculate hash for an I2P destination
   */
  private async calculateDestinationHash(base64: string): Promise<string> {
    // In a real implementation, this would use crypto libraries
    // For now, we're just using a simple hash function
    const hash = require('crypto')
      .createHash('sha256')
      .update(base64)
      .digest('hex');
    
    return hash;
  }

  /**
   * Check if bridge has an active session
   */
  hasActiveSession(): boolean {
    return this.isConnected && this.isSessionCreated;
  }

  /**
   * Get current destination
   */
  getCurrentDestination(): I2PDestination | null {
    return this.destination;
  }

  /**
   * Disconnect from SAM bridge
   */
  async disconnect(): Promise<void> {
    if (!this.isConnected) {
      return;
  }

    try {
      // Close session if exists
      if (this.isSessionCreated) {
        await this.sendCommand(`SESSION REMOVE ID=${this.config.sessionName}\n`);
        this.isSessionCreated = false;
      }
      
      // Clean up connection
      this.handleDisconnect();
    } catch (error) {
      console.error('Error disconnecting from SAM bridge:', error);
      // Force disconnect anyway
      this.handleDisconnect();
    }
  }
} 