/**
 * @file tor-service.ts
 * @description Implements Tor network connectivity for anonymous routing
 */

import { TorCircuit } from './tor-circuit';
import { BsiAuditor, AuditOperationType } from '../audit/bsi';
import { EventEmitter } from 'events';
import { TrafficNormalizer } from '../obfuscation/traffic-normalizer';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { TorTransport, TorTransportOptions } from './tor-transport';

export enum TorStatus {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  READY = 'READY',
  ERROR = 'ERROR'
}

export interface TorOptions {
  useBridges: boolean;
  stealthMode: boolean;
  connectionTimeout: number;
  maxCircuits: number;
  circuitLifetime: number;
  exclusiveCircuits: boolean;
  // Traffic normalization options
  enableTrafficNormalization: boolean;
  securityLevel: SecurityLevel;
  // Transport options
  proxyHost: string;
  proxyPort: number;
}

export class TorService extends EventEmitter {
  private circuits: TorCircuit[] = [];
  private status: TorStatus = TorStatus.DISCONNECTED;
  private options: TorOptions;
  private worker: Worker | null = null;
  private readonly auditor: BsiAuditor;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private connectionAttempts: number = 0;
  private readonly MAX_RECONNECT_ATTEMPTS: number = 5;
  private trafficNormalizer: TrafficNormalizer;
  // New transport for actual Tor communication
  private transport: TorTransport;
  
  constructor(options?: Partial<TorOptions>) {
    super();
    
    // Default options
    this.options = {
      useBridges: true,
      stealthMode: false,
      connectionTimeout: 60000, // 60 seconds
      maxCircuits: 3,
      circuitLifetime: 600000, // 10 minutes
      exclusiveCircuits: false,
      enableTrafficNormalization: true,
      securityLevel: SecurityLevel.STANDARD,
      proxyHost: '127.0.0.1',
      proxyPort: 9050,
      ...options
    };
    
    this.auditor = new BsiAuditor();

    // Initialize traffic normalizer
    this.trafficNormalizer = new TrafficNormalizer({
      securityLevel: this.options.securityLevel,
      applyTimingNormalization: true,
      generateCoverTraffic: this.options.securityLevel !== SecurityLevel.PERFORMANCE,
      fragmentMessages: this.options.securityLevel !== SecurityLevel.PERFORMANCE,
      addPadding: true
    });
    
    // Initialize Tor transport
    this.transport = new TorTransport({
      proxyHost: this.options.proxyHost,
      proxyPort: this.options.proxyPort,
      connectionTimeout: this.options.connectionTimeout,
      useAuthentication: false,
      enableTrafficNormalization: this.options.enableTrafficNormalization,
      securityLevel: this.options.securityLevel
    });
    
    // Initialize Tor worker for circuit management
    this.initializeWorker();
  }
  
  /**
   * Initialize the Tor worker
   */
  private initializeWorker(): void {
    try {
      // Create worker for Tor processing
      this.worker = new Worker(new URL('./tor-worker.ts', import.meta.url), { type: 'module' });
      
      // Set up message handler
      this.worker.onmessage = (event) => this.handleWorkerMessage(event.data);
      
      // Set up error handler
      this.worker.onerror = (error) => {
        this.setStatus(TorStatus.ERROR);
        this.emit('error', error);
        
        // Log audit event
        this.auditor.logOperation(
          AuditOperationType.SYSTEM,
          'tor-service',
          'worker-error',
          { error: error.message },
          undefined
        );
        
        // Attempt to restart worker
        this.restartWorker();
      };
    } catch (error: any) {
      console.error('Failed to initialize Tor worker:', error);
      this.setStatus(TorStatus.ERROR);
      
      // Log audit event
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'tor-service',
        'worker-init-failed',
        { error: error.message },
        undefined
      );
    }
  }
  
  /**
   * Handle messages from the Tor worker
   */
  private handleWorkerMessage(message: any): void {
    const { type, data } = message;
    
    switch (type) {
      case 'status':
        this.setStatus(data.status);
        break;
        
      case 'circuit-created':
        this.handleCircuitCreated(data.circuit);
        break;
        
      case 'circuit-destroyed':
        this.handleCircuitDestroyed(data.circuitId);
        break;
        
      case 'connection-ready':
        this.setStatus(TorStatus.READY);
        this.emit('ready');
        
        // Reset connection attempts
        this.connectionAttempts = 0;
        
        // Log audit event
        this.auditor.logOperation(
          AuditOperationType.SYSTEM,
          'tor-service',
          'connection-ready',
          {},
          undefined
        );
        break;
        
      case 'error':
        this.handleError(data.error);
        break;
        
      default:
        console.warn('Unknown message from Tor worker:', message);
    }
  }
  
  /**
   * Handle circuit created event from worker
   */
  private handleCircuitCreated(circuitData: any): void {
    const circuit = new TorCircuit(
      circuitData.id,
      circuitData.nodes,
      circuitData.createdAt,
      circuitData.purpose
    );
    
    // Add to circuits array
    this.circuits.push(circuit);
    
    // Emit circuit event
    this.emit('circuit-created', circuit);
    
    // Setup circuit expiration
    setTimeout(() => {
      this.destroyCircuit(circuit.id);
    }, this.options.circuitLifetime);
    
    // Log audit event
    this.auditor.logOperation(
      AuditOperationType.SYSTEM,
      'tor-service',
      'circuit-created',
      { circuitId: circuit.id, purpose: circuit.purpose },
      undefined
    );
  }
  
  /**
   * Handle circuit destroyed event from worker
   */
  private handleCircuitDestroyed(circuitId: string): void {
    // Remove from circuits array
    this.circuits = this.circuits.filter(c => c.id !== circuitId);
    
    // Emit circuit event
    this.emit('circuit-destroyed', circuitId);
  }
  
  /**
   * Handle error from worker
   */
  private handleError(error: any): void {
    this.setStatus(TorStatus.ERROR);
    this.emit('error', error);
    
    // Log audit event
    this.auditor.logOperation(
      AuditOperationType.SYSTEM,
      'tor-service',
      'worker-error',
      { error },
      undefined
    );
    
    // Attempt to reconnect if disconnected
    if (this.connectionAttempts < this.MAX_RECONNECT_ATTEMPTS) {
      this.attemptReconnection();
    }
  }
  
  /**
   * Set service status and emit event
   */
  private setStatus(status: TorStatus): void {
    const previousStatus = this.status;
    this.status = status;
    
    // Emit status change event
    if (previousStatus !== status) {
      this.emit('status-change', { previous: previousStatus, current: status });
      
      // Log audit event
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'tor-service',
        'status-change',
        { previous: previousStatus, current: status },
        undefined
      );
    }
  }
  
  /**
   * Connect to the Tor network
   */
  async connect(): Promise<void> {
    if (this.status === TorStatus.CONNECTING || this.status === TorStatus.CONNECTED) {
      return;
    }
    
    this.setStatus(TorStatus.CONNECTING);
    
    // Increment connection attempts
    this.connectionAttempts++;
    
    // Send connection request to worker
    if (this.worker) {
      this.worker.postMessage({
        type: 'connect',
        data: {
          options: this.options
        }
      });
      
      // Set connection timeout
      const timeoutPromise = new Promise<void>((_, reject) => {
        setTimeout(() => {
          if (this.status !== TorStatus.CONNECTED && this.status !== TorStatus.READY) {
            this.setStatus(TorStatus.ERROR);
            reject(new Error('Connection timeout'));
            
            // Attempt to reconnect
            this.attemptReconnection();
          }
        }, this.options.connectionTimeout);
      });
      
      // Wait for connection or timeout
      try {
        await Promise.race([
          new Promise<void>((resolve) => {
            const onReady = () => {
              this.removeListener('ready', onReady);
              resolve();
            };
            this.once('ready', onReady);
          }),
          timeoutPromise
        ]);
      } catch (error) {
        console.error('Tor connection failed:', error);
        throw error;
      }
    } else {
      throw new Error('Tor worker not initialized');
    }
  }
  
  /**
   * Disconnect from the Tor network
   */
  async disconnect(): Promise<void> {
    // Clear reconnect timer if exists
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    
    // Send disconnect message to worker
    if (this.worker) {
      this.worker.postMessage({ type: 'disconnect' });
    }
    
    // Destroy all circuits
    this.circuits.forEach(circuit => {
      this.destroyCircuit(circuit.id);
    });
    
    // Update status
    this.setStatus(TorStatus.DISCONNECTED);
    
    // Log audit event
    this.auditor.logOperation(
      AuditOperationType.SYSTEM,
      'tor-service',
      'disconnected',
      {},
      undefined
    );
  }
  
  /**
   * Get current Tor status
   */
  getStatus(): TorStatus {
    return this.status;
  }
  
  /**
   * Create a new circuit
   */
  async createCircuit(purpose: string = 'general'): Promise<TorCircuit> {
    if (this.status !== TorStatus.CONNECTED && this.status !== TorStatus.READY) {
      throw new Error('Not connected to Tor network');
    }
    
    // Check if max circuits reached
    if (this.circuits.length >= this.options.maxCircuits) {
      // If exclusive circuits, destroy oldest
      if (this.options.exclusiveCircuits) {
        const oldestCircuit = this.circuits.reduce((oldest, current) => {
          return oldest.createdAt < current.createdAt ? oldest : current;
        });
        
        this.destroyCircuit(oldestCircuit.id);
      } else {
        throw new Error(`Maximum number of circuits (${this.options.maxCircuits}) reached`);
      }
    }
    
    // Send circuit creation request to worker
    if (this.worker) {
      this.worker.postMessage({
        type: 'create-circuit',
        data: { purpose }
      });
      
      // Wait for circuit to be created
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          this.removeListener('circuit-created', onCircuitCreated);
          reject(new Error('Circuit creation timeout'));
        }, 30000);
        
        const onCircuitCreated = (circuit: TorCircuit) => {
          if (circuit.purpose === purpose) {
            clearTimeout(timeout);
            this.removeListener('circuit-created', onCircuitCreated);
            resolve(circuit);
          }
        };
        
        this.on('circuit-created', onCircuitCreated);
      });
    } else {
      throw new Error('Tor worker not initialized');
    }
  }
  
  /**
   * Destroy a circuit
   */
  destroyCircuit(circuitId: string): void {
    // Find circuit
    const circuit = this.circuits.find(c => c.id === circuitId);
    if (!circuit) {
      return;
    }
    
    // Send destroy circuit message to worker
    if (this.worker) {
      this.worker.postMessage({
        type: 'destroy-circuit',
        data: { circuitId }
      });
      
      // Log audit event
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'tor-service',
        'circuit-destroyed',
        { circuitId },
        undefined
      );
    }
  }
  
  /**
   * Get all active circuits
   */
  getCircuits(): TorCircuit[] {
    return [...this.circuits];
  }
  
  /**
   * Get a circuit by ID
   */
  getCircuit(circuitId: string): TorCircuit | undefined {
    return this.circuits.find(circuit => circuit.id === circuitId);
  }
  
  /**
   * Send data through a specific Tor circuit
   * Privacy-preserving implementation using the transport layer
   */
  async sendData(circuitId: string, data: Uint8Array, destination?: string): Promise<Uint8Array | null> {
    if (this.status !== TorStatus.READY) {
      throw new Error(`Cannot send data: Tor is not ready (${this.status})`);
    }
    
    // Find the specified circuit
    const circuit = this.getCircuit(circuitId);
    if (!circuit) {
      throw new Error(`Circuit not found: ${circuitId}`);
    }
    
    try {
      // Default destination if not provided (in real implementation, this would be a meaningful default)
      const actualDestination = destination || 'https://example.onion/endpoint';
      
      // Use the transport layer for actual communication
      // No message IDs or tracking is used here
      const response = await this.transport.sendData(data, circuit, actualDestination);
      
      if (!response.success) {
        throw new Error(response.error || 'Unknown transport error');
      }
      
      // Log the basic operation without correlation to specific message content
      this.auditor.logOperation(
        AuditOperationType.ACCESS,
        'tor-service',
        'send-data',
        { 
          circuitId, 
          dataSize: data.length,
          normalized: this.options.enableTrafficNormalization
        },
        undefined
      );
      
      return response.data || null;
    } catch (error: any) {
      console.error(`Error sending data through circuit ${circuitId}:`, error);
      
      // Log the error without message identifiers
      this.auditor.logOperation(
        AuditOperationType.SYSTEM,
        'tor-service',
        'send-error',
        { 
          circuitId,
          error: error.message
        },
        undefined
      );
      
      throw error;
    }
  }
  
  /**
   * Restart the Tor worker
   */
  private restartWorker(): void {
    console.log('Restarting Tor worker...');
    
    // Terminate existing worker if it exists
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    
    // Initialize new worker
    this.initializeWorker();
    
    // Attempt to reconnect
    this.attemptReconnection();
    
    // Log audit event
    this.auditor.logOperation(
      AuditOperationType.SYSTEM,
      'tor-service',
      'worker-restarted',
      {},
      undefined
    );
  }
  
  /**
   * Attempt to reconnect to Tor network
   */
  private attemptReconnection(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }
    
    const delay = Math.min(30000, 5000 * Math.pow(2, this.connectionAttempts - 1));
    
    this.reconnectTimer = setTimeout(async () => {
      if (this.connectionAttempts < this.MAX_RECONNECT_ATTEMPTS) {
        try {
          await this.connect();
        } catch (error) {
          console.error('Reconnection attempt failed:', error);
          
          // Log audit event
          this.auditor.logOperation(
            AuditOperationType.SYSTEM,
            'tor-service',
            'reconnection-failed',
            { attempt: this.connectionAttempts },
            undefined
          );
        }
      } else {
        console.error('Maximum reconnection attempts reached');
        this.emit('max-reconnect-attempts');
        
        // Log audit event
        this.auditor.logOperation(
          AuditOperationType.SYSTEM,
          'tor-service',
          'max-reconnect-attempts',
          {},
          undefined
        );
      }
    }, delay);
  }
  
  /**
   * Update Tor service options
   * @param options Options to update
   */
  updateOptions(options: Partial<TorOptions>): void {
    this.options = { ...this.options, ...options };
    
    // Update traffic normalizer settings if provided
    if (options.securityLevel !== undefined || options.enableTrafficNormalization !== undefined) {
      this.updateTrafficNormalization();
    }
    
    // Update transport options if relevant settings changed
    if (options.proxyHost !== undefined || 
        options.proxyPort !== undefined || 
        options.securityLevel !== undefined || 
        options.enableTrafficNormalization !== undefined ||
        options.connectionTimeout !== undefined) {
      
      this.transport.updateOptions({
        proxyHost: this.options.proxyHost,
        proxyPort: this.options.proxyPort,
        connectionTimeout: this.options.connectionTimeout,
        securityLevel: this.options.securityLevel,
        enableTrafficNormalization: this.options.enableTrafficNormalization
      });
    }
    
    // Notify worker of option changes
    if (this.worker && this.status !== TorStatus.DISCONNECTED) {
      this.worker.postMessage({
        type: 'update-options',
        data: { options: this.options }
      });
    }
  }
  
  /**
   * Update traffic normalization settings
   */
  private updateTrafficNormalization(): void {
    this.trafficNormalizer.updateOptions({
      securityLevel: this.options.securityLevel,
      applyTimingNormalization: this.options.enableTrafficNormalization,
      generateCoverTraffic: this.options.enableTrafficNormalization && 
                           this.options.securityLevel !== SecurityLevel.PERFORMANCE,
      fragmentMessages: this.options.enableTrafficNormalization && 
                      this.options.securityLevel !== SecurityLevel.PERFORMANCE,
      addPadding: this.options.enableTrafficNormalization
    });
  }
  
  /**
   * Check if Tor is available
   */
  static async isAvailable(): Promise<boolean> {
    try {
      // Create a temporary transport to check Tor availability
      const transport = new TorTransport();
      return await transport.isAvailable();
    } catch (error) {
      console.error('Failed to check Tor availability:', error);
      return false;
    }
  }
  
  /**
   * Dispose of resources
   */
  dispose(): void {
    // Disconnect from Tor
    this.disconnect();
    
    // Terminate worker
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    
    // Clear all listeners
    this.removeAllListeners();
  }
} 