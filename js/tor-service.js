/**
 * Tor Service Module
 * 
 * This module provides Tor network integration for anonymous
 * communication with enhanced privacy. It is loaded only when
 * the user selects the maximum security tier.
 * 
 * Performance optimizations:
 * - Lazy loading of WebAssembly components
 * - Incremental circuit establishment
 * - Memory-efficient data handling
 * - Background worker for cryptographic operations
 */

// Import TorCircuit only when needed
let TorCircuit = null;

// Constants for Tor configuration
const TorTransportType = {
  DIRECT: 'direct',
  MEEK: 'meek',
  SNOWFLAKE: 'snowflake',
  BRIDGE: 'bridge'
};

const TorCircuitStatus = {
  INITIALIZING: 'initializing',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  FAILED: 'failed',
  CLOSED: 'closed'
};

const TorErrorType = {
  CONNECTION_FAILED: 'connection_failed',
  CIRCUIT_FAILED: 'circuit_failed',
  AUTH_FAILED: 'auth_failed',
  BRIDGE_FAILED: 'bridge_failed',
  TRANSPORT_FAILED: 'transport_failed',
  GENERAL_ERROR: 'general_error'
};

// Configuration defaults
const DEFAULT_CONFIG = {
  maxCircuitAge: 10 * 60 * 1000, // 10 minutes
  maxMessagesPerCircuit: 100,
  autoRotateCircuit: true,
  useWorker: true,
  connectionTimeout: 30000,
  retryAttempts: 3,
  retryDelay: 2000,
  wasmCacheSize: 10 * 1024 * 1024, // 10MB
  prefetchResources: false
};

// Tor service state
let isInitialized = false;
let isConnected = false;
let currentCircuit = null;
let transportType = TorTransportType.DIRECT;
let stealthMode = false;
let bridges = [];
let errorLog = [];
let messageCount = 0;
let lastRotation = 0;
let workerInstance = null;
let wasmModules = {};
let config = { ...DEFAULT_CONFIG };
let resources = {
  loaded: false,
  loading: false,
  circuits: null,
  crypto: null,
  transport: null
};

// Worker for cryptographic operations
class TorWorker {
  constructor() {
    this.worker = new Worker('./js/tor-worker.js');
    this.callbacks = new Map();
    this.msgId = 0;
    
    this.worker.onmessage = (event) => {
      const { id, result, error } = event.data;
      if (this.callbacks.has(id)) {
        const { resolve, reject } = this.callbacks.get(id);
        if (error) {
          reject(new Error(error));
        } else {
          resolve(result);
        }
        this.callbacks.delete(id);
      }
    };
  }
  
  async postMessage(type, data) {
    return new Promise((resolve, reject) => {
      const id = this.msgId++;
      this.callbacks.set(id, { resolve, reject });
      this.worker.postMessage({ id, type, data });
    });
  }
  
  terminate() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.callbacks.clear();
    }
  }
}

/**
 * Asynchronously load required WASM modules
 * @param {string} moduleName The name of the module to load
 * @returns {Promise<Object>} The loaded module
 */
async function loadWasmModule(moduleName) {
  if (wasmModules[moduleName]) {
    return wasmModules[moduleName];
  }
  
  console.log(`Loading WASM module: ${moduleName}`);
  
  try {
    const module = await import(`../wasm/${moduleName}.js`);
    wasmModules[moduleName] = module;
    return module;
  } catch (error) {
    console.error(`Failed to load WASM module ${moduleName}:`, error);
    throw error;
  }
}

/**
 * Lazily load all required Tor network resources
 * @returns {Promise<boolean>} Whether resources were loaded successfully
 */
async function loadTorResources() {
  if (resources.loaded) {
    return true;
  }
  
  if (resources.loading) {
    // Wait for ongoing loading to complete
    while (resources.loading) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return resources.loaded;
  }
  
  resources.loading = true;
  
  try {
    // Lazy-load the TorCircuit class
    const circuitModule = await import('../src/tor/circuit.js');
    TorCircuit = circuitModule.TorCircuit;
    
    // Load essential WASM modules
    if (config.useWorker && !workerInstance) {
      workerInstance = new TorWorker();
    } else {
      // Load WASM modules directly if not using worker
      await Promise.all([
        loadWasmModule('tor_crypto'),
        loadWasmModule('circuit_builder')
      ]);
    }
    
    resources.loaded = true;
    resources.loading = false;
    return true;
  } catch (error) {
    console.error('Failed to load Tor resources:', error);
    resources.loaded = false;
    resources.loading = false;
    
    errorLog.push({
      type: TorErrorType.GENERAL_ERROR,
      message: `Failed to load resources: ${error.message}`,
      timestamp: Date.now()
    });
    
    return false;
  }
}

// Tor service implementation with performance optimizations
export class TorService {
  constructor(customConfig = {}) {
    // Apply custom configuration
    config = { ...DEFAULT_CONFIG, ...customConfig };
    
    if (isInitialized) {
      return;
    }
    
    isInitialized = true;
    console.log('Tor service initialized with config:', config);
    
    // If prefetching is enabled, start loading resources
    if (config.prefetchResources) {
      loadTorResources().catch(error => {
        console.error('Failed to prefetch Tor resources:', error);
      });
    }
    
    // Set up event listeners
    this.setupEventListeners();
  }
  
  setupEventListeners() {
    // Lifecycle event listeners for better resource management
    chrome.runtime.onSuspend.addListener(() => {
      console.log('Extension suspending, cleaning up Tor resources');
      this.cleanupResources();
    });
  }
  
  cleanupResources() {
    if (workerInstance) {
      workerInstance.terminate();
      workerInstance = null;
    }
    
    // Clear WASM cache to free memory
    wasmModules = {};
    
    if (currentCircuit) {
      this.closeCircuit().catch(console.error);
      currentCircuit = null;
    }
  }
  
  async connect() {
    console.log('Connecting to Tor network...');
    
    try {
      // Ensure resources are loaded
      const resourcesLoaded = await loadTorResources();
      if (!resourcesLoaded) {
        throw new Error('Failed to load required resources');
      }
      
      // Create a new circuit
      await this.createCircuit();
      
      isConnected = true;
      console.log('Connected to Tor network');
      
      return {
        success: true,
        message: 'Connected to Tor network'
      };
    } catch (error) {
      console.error('Failed to connect to Tor network:', error);
      errorLog.push({
        type: TorErrorType.CONNECTION_FAILED,
        message: error.message,
        timestamp: Date.now()
      });
      
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  async disconnect() {
    console.log('Disconnecting from Tor network...');
    
    try {
      // Close the current circuit
      if (currentCircuit) {
        await this.closeCircuit();
      }
      
      isConnected = false;
      console.log('Disconnected from Tor network');
      
      return {
        success: true,
        message: 'Disconnected from Tor network'
      };
    } catch (error) {
      console.error('Failed to disconnect from Tor network:', error);
      errorLog.push({
        type: TorErrorType.GENERAL_ERROR,
        message: error.message,
        timestamp: Date.now()
      });
      
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  async createCircuit() {
    if (!TorCircuit) {
      // Ensure resources are loaded
      const resourcesLoaded = await loadTorResources();
      if (!resourcesLoaded) {
        throw new Error('Failed to load required circuit resources');
      }
    }
    
    console.log('Creating Tor circuit...');
    
    try {
      // If using worker, delegate circuit creation to worker
      if (config.useWorker && workerInstance) {
        const circuitParams = {
          transportType,
          stealthMode,
          bridges: bridges.length > 0 ? bridges : undefined,
          retryAttempts: config.retryAttempts,
          timeout: config.connectionTimeout
        };
        
        const result = await workerInstance.postMessage('createCircuit', circuitParams);
        
        if (!result.success) {
          throw new Error(result.error || 'Failed to create circuit in worker');
        }
        
        currentCircuit = {
          id: result.circuitId,
          status: TorCircuitStatus.CONNECTED,
          createdAt: Date.now(),
          messageCount: 0,
          transportType,
          nodes: result.nodes
        };
      } else {
        // Create circuit directly
        const circuit = new TorCircuit({
          transportType,
          stealthMode,
          bridges: bridges.length > 0 ? bridges : undefined
        });
        
        await circuit.build();
        
        currentCircuit = {
          id: crypto.randomUUID(),
          status: TorCircuitStatus.CONNECTED,
          circuit,
          createdAt: Date.now(),
          messageCount: 0,
          transportType,
          nodes: circuit.getNodes()
        };
      }
      
      lastRotation = Date.now();
      console.log('Tor circuit created:', currentCircuit.id);
      
      return {
        success: true,
        circuit: currentCircuit
      };
    } catch (error) {
      console.error('Failed to create Tor circuit:', error);
      errorLog.push({
        type: TorErrorType.CIRCUIT_FAILED,
        message: error.message,
        timestamp: Date.now()
      });
      
      if (currentCircuit) {
        currentCircuit.status = TorCircuitStatus.FAILED;
      }
      
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  async closeCircuit() {
    if (!currentCircuit) {
      return {
        success: true,
        message: 'No circuit to close'
      };
    }
    
    console.log('Closing Tor circuit:', currentCircuit.id);
    
    try {
      // If using worker, delegate circuit closing to worker
      if (config.useWorker && workerInstance) {
        await workerInstance.postMessage('closeCircuit', {
          circuitId: currentCircuit.id
        });
      } else if (currentCircuit.circuit) {
        await currentCircuit.circuit.close();
      }
      
      currentCircuit.status = TorCircuitStatus.CLOSED;
      currentCircuit = null;
      
      console.log('Tor circuit closed');
      
      return {
        success: true,
        message: 'Circuit closed'
      };
    } catch (error) {
      console.error('Failed to close Tor circuit:', error);
      errorLog.push({
        type: TorErrorType.GENERAL_ERROR,
        message: error.message,
        timestamp: Date.now()
      });
      
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  async rotateCircuit() {
    console.log('Rotating Tor circuit...');
    
    try {
      // Close current circuit
      if (currentCircuit) {
        await this.closeCircuit();
      }
      
      // Create a new circuit
      const result = await this.createCircuit();
      
      if (result.success) {
        lastRotation = Date.now();
      }
      
      return result;
    } catch (error) {
      console.error('Failed to rotate Tor circuit:', error);
      errorLog.push({
        type: TorErrorType.CIRCUIT_FAILED,
        message: error.message,
        timestamp: Date.now()
      });
      
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  async sendThroughTor(data) {
    if (!isConnected || !currentCircuit) {
      return {
        success: false,
        error: 'Not connected to Tor'
      };
    }
    
    console.log('Sending data through Tor...');
    
    try {
      // Check if circuit needs rotation based on age or message count
      const circuitAge = Date.now() - currentCircuit.createdAt;
      if (
        config.autoRotateCircuit && 
        (circuitAge > config.maxCircuitAge || currentCircuit.messageCount >= config.maxMessagesPerCircuit)
      ) {
        console.log('Circuit rotation needed based on age or message count');
        await this.rotateCircuit();
      }
      
      // If using worker, delegate sending to worker
      if (config.useWorker && workerInstance) {
        const result = await workerInstance.postMessage('sendData', {
          circuitId: currentCircuit.id,
          data
        });
        
        if (!result.success) {
          throw new Error(result.error || 'Failed to send data through worker');
        }
      } else if (currentCircuit.circuit) {
        // Send directly through circuit
        await currentCircuit.circuit.send(data);
      } else {
        throw new Error('Invalid circuit state');
      }
      
      // Update message count
      messageCount++;
      if (currentCircuit) {
        currentCircuit.messageCount++;
      }
      
      console.log('Data sent through Tor');
      
      return {
        success: true,
        message: 'Data sent through Tor'
      };
    } catch (error) {
      console.error('Failed to send data through Tor:', error);
      errorLog.push({
        type: TorErrorType.GENERAL_ERROR,
        message: error.message,
        timestamp: Date.now()
      });
      
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  async setTransportType(type) {
    if (!Object.values(TorTransportType).includes(type)) {
      return {
        success: false,
        error: 'Invalid transport type'
      };
    }
    
    transportType = type;
    console.log('Transport type set to:', type);
    
    // Rotate circuit if connected to apply new transport type
    if (isConnected && currentCircuit) {
      return await this.rotateCircuit();
    }
    
    return {
      success: true,
      message: 'Transport type set'
    };
  }
  
  async setStealthMode(enabled) {
    stealthMode = enabled;
    console.log('Stealth mode set to:', enabled);
    
    // Rotate circuit if connected to apply stealth mode
    if (isConnected && currentCircuit) {
      return await this.rotateCircuit();
    }
    
    return {
      success: true,
      message: 'Stealth mode set'
    };
  }
  
  async addBridge(bridge) {
    if (!bridge || !bridge.address) {
      return {
        success: false,
        error: 'Invalid bridge data'
      };
    }
    
    // Check if bridge already exists
    const existingBridge = bridges.find(b => b.address === bridge.address);
    if (existingBridge) {
      return {
        success: false,
        error: 'Bridge already exists'
      };
    }
    
    bridges.push(bridge);
    console.log('Bridge added:', bridge.address);
    
    return {
      success: true,
      message: 'Bridge added'
    };
  }
  
  async removeBridge(bridgeAddress) {
    const initialCount = bridges.length;
    bridges = bridges.filter(b => b.address !== bridgeAddress);
    
    if (bridges.length === initialCount) {
      return {
        success: false,
        error: 'Bridge not found'
      };
    }
    
    console.log('Bridge removed:', bridgeAddress);
    
    return {
      success: true,
      message: 'Bridge removed'
    };
  }
  
  async getConnectionStatus() {
    return {
      connected: isConnected,
      currentCircuit,
      transportType,
      stealthMode,
      bridges,
      messageCount,
      lastRotation,
      workerActive: !!workerInstance,
      resourcesLoaded: resources.loaded
    };
  }
  
  async getErrors() {
    return {
      success: true,
      errors: errorLog.slice() // Return a copy
    };
  }
  
  async clearErrors() {
    errorLog = [];
    
    return {
      success: true,
      message: 'Errors cleared'
    };
  }
  
  async setConfig(newConfig) {
    config = { ...config, ...newConfig };
    console.log('Tor service config updated:', config);
    
    return {
      success: true,
      message: 'Configuration updated'
    };
  }
  
  async getConfig() {
    return {
      success: true,
      config: { ...config } // Return a copy
    };
  }
  
  async getPerformanceMetrics() {
    return {
      success: true,
      metrics: {
        messageCount,
        circuitRotations: lastRotation ? Math.floor((Date.now() - currentCircuit?.createdAt || 0) / (60 * 1000)) : 0,
        memoryUsage: workerInstance ? await workerInstance.postMessage('getMemoryUsage', {}) : null,
        wasmModulesLoaded: Object.keys(wasmModules).length,
        errorCount: errorLog.length
      }
    };
  }
}

// Optimized worker for Tor operations
export async function shutdownTorService() {
  try {
    if (workerInstance) {
      workerInstance.terminate();
      workerInstance = null;
    }
    
    if (currentCircuit) {
      const torService = new TorService();
      await torService.closeCircuit();
      currentCircuit = null;
    }
    
    isInitialized = false;
    isConnected = false;
    resources.loaded = false;
    
    // Clear WASM cache to free memory
    wasmModules = {};
    
    console.log('Tor service shutdown complete');
    return true;
  } catch (error) {
    console.error('Error shutting down Tor service:', error);
    return false;
  }
}

// Module state and functions
let torService = null;

/**
 * Initialize the Tor service
 */
export async function initializeTorService() {
  if (!torService) {
    torService = new TorService();
    console.log('Tor service module initialized');
  }
  
  return true;
}

/**
 * Handle Tor-related messages
 * 
 * @param {Object} request - The message request
 * @param {Object} sender - The message sender
 * @returns {Object|null} - The response or null if not handled
 */
export async function handleTorMessage(request, sender) {
  // Make sure Tor service is initialized
  if (!torService) {
    await initializeTorService();
  }
  
  switch (request.action) {
    case 'connectTor':
      return await torService.connect();
      
    case 'disconnectTor':
      return await torService.disconnect();
      
    case 'rotateCircuit':
      return await torService.rotateCircuit();
      
    case 'sendThroughTor':
      return await torService.sendThroughTor(request.data);
      
    case 'setTransportType':
      return await torService.setTransportType(request.transportType);
      
    case 'setStealthMode':
      return await torService.setStealthMode(request.enabled);
      
    case 'addBridge':
      return await torService.addBridge(request.bridge);
      
    case 'removeBridge':
      return await torService.removeBridge(request.bridgeAddress);
      
    case 'getConnectionStatus':
      return await torService.getConnectionStatus();
      
    case 'getErrors':
      return await torService.getErrors();
      
    case 'clearErrors':
      return await torService.clearErrors();
      
    case 'setTorConfig':
      return await torService.setConfig(request.config);
      
    case 'getTorConfig':
      return await torService.getConfig();
      
    case 'getTorPerformanceMetrics':
      return await torService.getPerformanceMetrics();
      
    default:
      return null; // Not handled by this module
  }
}

/**
 * Send an email via Tor network
 * 
 * @param {string} recipient - The recipient email
 * @param {string} subject - The email subject
 * @param {string} message - The email message
 * @param {string} publicKey - The recipient's public key
 * @returns {Object} - The result
 */
export async function sendViaTor(recipient, subject, message, publicKey) {
  // Make sure Tor service is initialized
  if (!torService) {
    await initializeTorService();
  }
  
  console.log('Sending email via Tor:', recipient, subject);
  
  try {
    // Ensure Tor is connected
    if (!isConnected) {
      await torService.connect();
    }
    
    // Create email payload
    const payload = {
      recipient,
      subject,
      message,
      publicKey,
      timestamp: Date.now()
    };
    
    // Send through Tor
    const result = await torService.sendThroughTor(payload);
    
    return result;
  } catch (error) {
    console.error('Failed to send email via Tor:', error);
    
    errorLog.push({
      type: TorErrorType.GENERAL_ERROR,
      message: error.message,
      timestamp: Date.now()
    });
    
    return {
      success: false,
      error: error.message
    };
  }
} 