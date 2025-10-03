/**
 * Quantum Worker Service
 * 
 * Service for offloading intensive quantum cryptographic operations to a web worker.
 * This helps improve UI responsiveness by running these operations in a background thread.
 */

// Define crypto parameters interface locally
interface QuantumCryptoParams {
  deterministic?: boolean;
  padding?: boolean;
  keySize?: number;
  [key: string]: any;
}

// Define message types from and to the worker
interface WorkerRequest {
  type: string;
  data: any;
  id: string;
}

interface WorkerResponse {
  type: string;
  data?: any;
  error?: string;
  id: string;
}

// Pending request types
interface PendingRequest {
  resolve: (value: any) => void;
  reject: (reason: any) => void;
  timestamp: number;
}

/**
 * Service for managing quantum cryptographic operations via a web worker
 */
export class QuantumWorkerService {
  private worker: Worker | null = null;
  private pendingRequests: Map<string, PendingRequest> = new Map();
  private initialized = false;
  private initializationPromise: Promise<void> | null = null;
  private requestCounter = 0;

  /**
   * Initialize the worker service
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    this.initializationPromise = new Promise((resolve, reject) => {
      try {
        // Check if Web Workers are supported
        if (typeof Worker === 'undefined') {
          throw new Error('Web Workers are not supported in this environment');
        }

        // Create the worker
        this.worker = new Worker('/workers/quantum-operations-worker.js');

        // Set up message handler
        this.worker.onmessage = this.handleWorkerMessage.bind(this);
        this.worker.onerror = (event) => {
          console.error('Quantum worker error:', event);
          this.pendingRequests.forEach((request) => {
            request.reject(new Error('Worker error: ' + event.message));
          });
          this.pendingRequests.clear();
          reject(new Error('Failed to initialize quantum worker: ' + event.message));
        };

        // Send initialization message
        const requestId = this.getNextRequestId();
        const initPromise = this.createRequest(requestId);

        this.worker.postMessage({
          type: 'init',
          id: requestId
        });

        // Wait for worker to initialize
        initPromise
          .then(() => {
            this.initialized = true;
            resolve();
          })
          .catch((error) => {
            console.error('Failed to initialize quantum worker:', error);
            reject(error);
          });
      } catch (error) {
        console.error('Failed to create quantum worker:', error);
        reject(error);
        this.initializationPromise = null;
      }
    });

    return this.initializationPromise;
  }

  /**
   * Generate quantum-resistant keys
   */
  async generateKeys(algorithm: string, params: any = {}): Promise<any> {
    await this.ensureInitialized();

    const requestId = this.getNextRequestId();
    const promise = this.createRequest(requestId);

    this.worker!.postMessage({
      type: 'generate_keys',
      data: {
        algorithm,
        params
      },
      id: requestId
    });

    return promise;
  }

  /**
   * Encrypt data using quantum-resistant algorithm
   */
  async encrypt(algorithm: string, data: Uint8Array, key: any, params: QuantumCryptoParams = {}): Promise<Uint8Array> {
    await this.ensureInitialized();

    const requestId = this.getNextRequestId();
    const promise = this.createRequest(requestId);

    this.worker!.postMessage({
      type: 'encrypt',
      data: {
        algorithm,
        message: data,
        key,
        params
      },
      id: requestId
    });

    return promise;
  }

  /**
   * Decrypt data using quantum-resistant algorithm
   */
  async decrypt(algorithm: string, encryptedData: Uint8Array, key: any, params: QuantumCryptoParams = {}): Promise<Uint8Array> {
    await this.ensureInitialized();

    const requestId = this.getNextRequestId();
    const promise = this.createRequest(requestId);

    this.worker!.postMessage({
      type: 'decrypt',
      data: {
        algorithm,
        encryptedMessage: encryptedData,
        key,
        params
      },
      id: requestId
    });

    return promise;
  }

  /**
   * Run a benchmark for a specific algorithm and operation
   */
  async runBenchmark(algorithm: string, operation: 'encrypt' | 'decrypt' | 'key_generation', iterations: number = 100): Promise<any> {
    await this.ensureInitialized();

    const requestId = this.getNextRequestId();
    const promise = this.createRequest(requestId);

    this.worker!.postMessage({
      type: 'benchmark',
      data: {
        algorithm,
        operation,
        iterations
      },
      id: requestId
    });

    return promise;
  }

  /**
   * Clear the operation cache in the worker
   */
  async clearCache(): Promise<void> {
    await this.ensureInitialized();

    const requestId = this.getNextRequestId();
    const promise = this.createRequest(requestId);

    this.worker!.postMessage({
      type: 'clear_cache',
      id: requestId
    });

    return promise;
  }

  /**
   * Handle messages from the worker
   */
  private handleWorkerMessage(event: MessageEvent): void {
    const response = event.data as WorkerResponse;
    const request = this.pendingRequests.get(response.id);

    if (!request) {
      console.warn('Received response for unknown request:', response);
      return;
    }

    // Remove from pending requests
    this.pendingRequests.delete(response.id);

    // Handle response
    if (response.type === 'error') {
      request.reject(new Error(response.error));
    } else {
      request.resolve(response.data);
    }
  }

  /**
   * Create a new request and add it to pending requests
   */
  private createRequest(id: string): Promise<any> {
    return new Promise((resolve, reject) => {
      this.pendingRequests.set(id, {
        resolve,
        reject,
        timestamp: Date.now()
      });

      // Set timeout for request
      setTimeout(() => {
        const request = this.pendingRequests.get(id);
        if (request) {
          this.pendingRequests.delete(id);
          reject(new Error('Request timed out'));
        }
      }, 30000); // 30 second timeout
    });
  }

  /**
   * Generate a unique request ID
   */
  private getNextRequestId(): string {
    return `req_${Date.now()}_${this.requestCounter++}`;
  }

  /**
   * Ensure the worker is initialized
   */
  private async ensureInitialized(): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }
  }

  /**
   * Clean up worker resources
   */
  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.initialized = false;
    this.initializationPromise = null;
    this.pendingRequests.clear();
  }
} 