import { EventEmitter } from 'events';

export type TorTransportType = 'obfs4' | 'meek' | 'snowflake' | 'vanilla';

export type TorCircuitStatus = 'connecting' | 'connected' | 'failed' | 'closed';

export interface TorCircuit {
  id: string;
  status: TorCircuitStatus;
  createdAt: number;
  messageCount: number;
  transportType: TorTransportType;
  nodes: string[];
}

export interface TorBridge {
  address: string;
  port: number;
  fingerprint: string;
  transportType: TorTransportType;
}

export interface TorConfig {
  transportType: TorTransportType;
  stealthMode: boolean;
  bridges?: TorBridge[];
  retryAttempts: number;
  timeout: number;
  circuitRotationInterval: number;
  bridgeRotationInterval: number;
  maxCircuits: number;
  maxMessageCount: number;
  maxCircuitAge: number;
}

const DEFAULT_CONFIG: TorConfig = {
  transportType: 'obfs4',
  stealthMode: true,
  retryAttempts: 3,
  timeout: 30000,
  circuitRotationInterval: 600000, // 10 minutes
  bridgeRotationInterval: 3600000, // 1 hour
  maxCircuits: 3,
  maxMessageCount: 1000,
  maxCircuitAge: 3600000 // 1 hour
};

export class TorService {
  private worker: Worker;
  private eventEmitter: EventEmitter;
  private config: TorConfig;
  private circuits: Map<string, TorCircuit>;
  private isInitialized: boolean;
  private circuitRotationTimer: NodeJS.Timeout | null;
  private bridgeRotationTimer: NodeJS.Timeout | null;

  constructor(config: Partial<TorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.eventEmitter = new EventEmitter();
    this.circuits = new Map();
    this.isInitialized = false;
    this.circuitRotationTimer = null;
    this.bridgeRotationTimer = null;
    this.worker = new Worker('./tor-worker.js');
    this.setupWorkerMessageHandler();
  }

  private setupWorkerMessageHandler(): void {
    this.worker.onmessage = (event: MessageEvent) => {
      const { type, ...data } = event.data;

      switch (type) {
        case 'circuit_created':
          this.handleCircuitCreated(data);
          break;
        case 'circuit_closed':
          this.handleCircuitClosed(data);
          break;
        case 'data_sent':
          this.handleDataSent(data);
          break;
        case 'memory_usage':
          this.handleMemoryUsage(data);
          break;
        case 'error':
          this.handleWorkerError(data);
          break;
      }
    };
  }

  private handleCircuitCreated(data: { circuitId: string; nodes: string[] }): void {
    const circuit: TorCircuit = {
      id: data.circuitId,
      status: 'connected',
      createdAt: Date.now(),
      messageCount: 0,
      transportType: this.config.transportType,
      nodes: data.nodes
    };

    this.circuits.set(circuit.id, circuit);
    this.eventEmitter.emit('circuit_created', circuit);
  }

  private handleCircuitClosed(data: { circuitId: string }): void {
    const circuit = this.circuits.get(data.circuitId);
    if (circuit) {
      this.circuits.delete(data.circuitId);
      this.eventEmitter.emit('circuit_closed', circuit);
    }
  }

  private handleDataSent(data: { circuitId: string; success: boolean }): void {
    const circuit = this.circuits.get(data.circuitId);
    if (circuit) {
      circuit.messageCount++;
      this.eventEmitter.emit('data_sent', { circuit, success: data.success });
    }
  }

  private handleMemoryUsage(data: { usage: { heapUsed: number; heapTotal: number; external: number } }): void {
    this.eventEmitter.emit('memory_usage', data.usage);
  }

  private handleWorkerError(data: { error: string }): void {
    this.eventEmitter.emit('error', new Error(data.error));
  }

  public async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      // Initialize the worker
      await this.worker.postMessage({
        type: 'initialize',
        payload: this.config
      });

      this.isInitialized = true;
      this.startCircuitRotation();
      this.startBridgeRotation();
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      throw new Error(`Failed to initialize Tor service: ${errorMessage}`);
    }
  }

  public async createCircuit(): Promise<TorCircuit> {
    if (!this.isInitialized) {
      throw new Error('Tor service not initialized');
    }

    await this.worker.postMessage({
      type: 'createCircuit',
      payload: {
        transportType: this.config.transportType,
        stealthMode: this.config.stealthMode,
        bridges: this.config.bridges,
        retryAttempts: this.config.retryAttempts,
        timeout: this.config.timeout
      }
    });

    // The circuit will be created asynchronously and we'll receive it via the worker message handler
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.eventEmitter.removeListener('circuit_created', onCircuitCreated);
        this.eventEmitter.removeListener('error', onError);
        reject(new Error('Circuit creation timed out'));
      }, this.config.timeout);

      const onCircuitCreated = (circuit: TorCircuit) => {
        clearTimeout(timeout);
        this.eventEmitter.removeListener('circuit_created', onCircuitCreated);
        this.eventEmitter.removeListener('error', onError);
        resolve(circuit);
      };

      const onError = (error: Error) => {
        clearTimeout(timeout);
        this.eventEmitter.removeListener('circuit_created', onCircuitCreated);
        this.eventEmitter.removeListener('error', onError);
        reject(error);
      };

      this.eventEmitter.once('circuit_created', onCircuitCreated);
      this.eventEmitter.once('error', onError);
    });
  }

  public async closeCircuit(circuitId: string): Promise<void> {
    if (!this.isInitialized) {
      throw new Error('Tor service not initialized');
    }

    await this.worker.postMessage({
      type: 'closeCircuit',
      payload: { circuitId }
    });

    // The circuit will be closed asynchronously and we'll receive confirmation via the worker message handler
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.eventEmitter.removeListener('circuit_closed', onCircuitClosed);
        this.eventEmitter.removeListener('error', onError);
        reject(new Error('Circuit closure timed out'));
      }, this.config.timeout);

      const onCircuitClosed = (circuit: TorCircuit) => {
        if (circuit.id === circuitId) {
          clearTimeout(timeout);
          this.eventEmitter.removeListener('circuit_closed', onCircuitClosed);
          this.eventEmitter.removeListener('error', onError);
          resolve();
        }
      };

      const onError = (error: Error) => {
        clearTimeout(timeout);
        this.eventEmitter.removeListener('circuit_closed', onCircuitClosed);
        this.eventEmitter.removeListener('error', onError);
        reject(error);
      };

      this.eventEmitter.once('circuit_closed', onCircuitClosed);
      this.eventEmitter.once('error', onError);
    });
  }

  public async sendData(circuitId: string, data: any): Promise<void> {
    if (!this.isInitialized) {
      throw new Error('Tor service not initialized');
    }

    await this.worker.postMessage({
      type: 'sendData',
      payload: { circuitId, data }
    });

    // The data will be sent asynchronously and we'll receive confirmation via the worker message handler
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.eventEmitter.removeListener('data_sent', onDataSent);
        this.eventEmitter.removeListener('error', onError);
        reject(new Error('Data sending timed out'));
      }, this.config.timeout);

      const onDataSent = ({ circuit, success }: { circuit: TorCircuit; success: boolean }) => {
        if (circuit.id === circuitId) {
          clearTimeout(timeout);
          this.eventEmitter.removeListener('data_sent', onDataSent);
          this.eventEmitter.removeListener('error', onError);
          if (success) {
            resolve();
          } else {
            reject(new Error('Failed to send data'));
          }
        }
      };

      const onError = (error: Error) => {
        clearTimeout(timeout);
        this.eventEmitter.removeListener('data_sent', onDataSent);
        this.eventEmitter.removeListener('error', onError);
        reject(error);
      };

      this.eventEmitter.once('data_sent', onDataSent);
      this.eventEmitter.once('error', onError);
    });
  }

  public getMemoryUsage(): Promise<{ heapUsed: number; heapTotal: number; external: number }> {
    if (!this.isInitialized) {
      throw new Error('Tor service not initialized');
    }

    this.worker.postMessage({
      type: 'getMemoryUsage'
    });

    return new Promise((resolve) => {
      this.eventEmitter.once('memory_usage', resolve);
    });
  }

  private startCircuitRotation(): void {
    if (this.circuitRotationTimer) {
      clearInterval(this.circuitRotationTimer);
    }

    this.circuitRotationTimer = setInterval(async () => {
      try {
        const circuits = Array.from(this.circuits.values());
        for (const circuit of circuits) {
          const age = Date.now() - circuit.createdAt;
          if (age > this.config.maxCircuitAge || circuit.messageCount > this.config.maxMessageCount) {
            await this.closeCircuit(circuit.id);
            if (this.circuits.size < this.config.maxCircuits) {
              await this.createCircuit();
            }
          }
        }
      } catch (error) {
        this.eventEmitter.emit('error', error);
      }
    }, this.config.circuitRotationInterval) as unknown as NodeJS.Timeout;
  }

  private startBridgeRotation(): void {
    if (this.bridgeRotationTimer) {
      clearInterval(this.bridgeRotationTimer);
    }

    this.bridgeRotationTimer = setInterval(async () => {
      try {
        // Implementation would fetch new bridges from a bridge authority
        // For now, just emit an event
        this.eventEmitter.emit('bridges_updated', this.config.bridges);
      } catch (error) {
        this.eventEmitter.emit('error', error);
      }
    }, this.config.bridgeRotationInterval) as unknown as NodeJS.Timeout;
  }

  public on(event: string, listener: (...args: any[]) => void): void {
    this.eventEmitter.on(event, listener);
  }

  public off(event: string, listener: (...args: any[]) => void): void {
    this.eventEmitter.off(event, listener);
  }

  public async cleanup(): Promise<void> {
    if (this.circuitRotationTimer) {
      clearInterval(this.circuitRotationTimer);
      this.circuitRotationTimer = null;
    }

    if (this.bridgeRotationTimer) {
      clearInterval(this.bridgeRotationTimer);
      this.bridgeRotationTimer = null;
    }

    const circuits = Array.from(this.circuits.keys());
    for (const circuitId of circuits) {
      await this.closeCircuit(circuitId);
    }

    this.worker.terminate();
    this.isInitialized = false;
  }

  public getCircuitInfo(): {
    currentCircuit: TorCircuit | null;
    activeCircuits: TorCircuit[];
    totalMessageCount: number;
    lastRotation: number;
    bridges: TorBridge[];
  } {
    const currentCircuit = Array.from(this.circuits.values())[0] || null;
    return {
      currentCircuit,
      activeCircuits: Array.from(this.circuits.values()),
      totalMessageCount: currentCircuit?.messageCount || 0,
      lastRotation: Date.now(),
      bridges: this.config.bridges || []
    };
  }

  public async rotateCircuit(): Promise<void> {
    if (!this.isInitialized) {
      throw new Error('Tor service not initialized');
    }

    const currentCircuit = Array.from(this.circuits.values())[0];
    if (currentCircuit) {
      await this.closeCircuit(currentCircuit.id);
    }

    await this.createCircuit();
    this.eventEmitter.emit('circuit_rotated', {
      oldCircuit: currentCircuit,
      newCircuit: Array.from(this.circuits.values())[0]
    });
  }
}

// Export singleton instance
export const torService = new TorService();

// Export initialization function
export async function initializeTorService(): Promise<void> {
  await torService.initialize();
}

// Export shutdown function
export async function shutdownTorService(): Promise<void> {
  await torService.cleanup();
} 