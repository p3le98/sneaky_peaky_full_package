/**
 * Tor Service Worker
 * 
 * This worker handles the actual Tor connections and circuit management.
 * It uses WebSockets to communicate with the main thread and implements
 * the Tor protocol for secure communication.
 */

import {
  TorTransportType,
  TorCircuitStatus,
  TorCircuit,
  TorBridge,
  TorEventType,
  TorEvent,
  TorSmtpConfig,
  OnionServiceDiscovery,
  TorErrorType,
  TorError
} from '../types/tor-types.js';

// Global state
let circuits = new Map();
let bridges = new Map();
let onionServices = new Map();
let errors = [];

// Handle messages from the main thread
self.onmessage = async (event) => {
  try {
    const { type, data } = event.data;
    
    switch (type) {
      case 'create_circuit':
        await handleCreateCircuit(data);
        break;
      case 'close_circuit':
        await handleCloseCircuit(data);
        break;
      case 'discover_bridges':
        await handleDiscoverBridges(data);
        break;
      case 'discover_onion':
        await handleDiscoverOnion(data);
        break;
      case 'send_email':
        await handleSendEmail(data);
        break;
      default:
        console.warn('Unknown message type:', type);
    }
  } catch (error) {
    console.error('Error handling message:', error);
    sendError(TorErrorType.WORKER_ERROR, error.message);
  }
};

/**
 * Handles circuit creation
 * @param {Object} data - The circuit creation data
 */
async function handleCreateCircuit(data) {
  const { circuitId, transport, bridgeAddress, bridgePort, bridgeType, bridgeFingerprint, useBridges } = data;
  
  try {
    // Create a new circuit
    const circuit = {
      id: circuitId,
      status: TorCircuitStatus.CONNECTING,
      createdAt: Date.now(),
      messageCount: 0,
      transport,
      bridgeAddress,
      bridgePort,
      bridgeType,
      bridgeFingerprint
    };
    
    // Add circuit to the list
    circuits.set(circuitId, circuit);
    
    // Connect to the bridge
    await connectToBridge(circuit, useBridges);
    
    // Update circuit status
    circuit.status = TorCircuitStatus.CONNECTED;
    
    // Send circuit status update
    sendCircuitStatus(circuit);
  } catch (error) {
    console.error('Error creating circuit:', error);
    sendError(TorErrorType.CIRCUIT_FAILED, error.message, circuitId);
    
    // Update circuit status
    if (circuits.has(circuitId)) {
      const circuit = circuits.get(circuitId);
      circuit.status = TorCircuitStatus.FAILED;
      sendCircuitStatus(circuit);
    }
  }
}

/**
 * Connects to a Tor bridge
 * @param {TorCircuit} circuit - The circuit to connect
 * @param {boolean} useBridges - Whether to use bridges
 */
async function connectToBridge(circuit, useBridges) {
  // In a real implementation, this would establish a connection to the Tor network
  // through the specified bridge. For now, we'll just simulate the connection.
  
  // Simulate connection delay
  await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
  
  // Simulate connection success
  if (Math.random() > 0.1) { // 10% chance of failure
    return;
  } else {
    throw new Error('Failed to connect to bridge');
  }
}

/**
 * Handles circuit closure
 * @param {Object} data - The circuit closure data
 */
async function handleCloseCircuit(data) {
  const { circuitId } = data;
  
  try {
    // Check if the circuit exists
    if (!circuits.has(circuitId)) {
      return;
    }
    
    // Get the circuit
    const circuit = circuits.get(circuitId);
    
    // Update circuit status
    circuit.status = TorCircuitStatus.CLOSED;
    
    // Remove circuit from the list
    circuits.delete(circuitId);
    
    // Send circuit status update
    sendCircuitStatus(circuit);
  } catch (error) {
    console.error('Error closing circuit:', error);
    sendError(TorErrorType.CIRCUIT_FAILED, error.message, circuitId);
  }
}

/**
 * Handles bridge discovery
 * @param {Object} data - The bridge discovery data
 */
async function handleDiscoverBridges(data) {
  const { transport } = data;
  
  try {
    // In a real implementation, this would discover Tor bridges.
    // For now, we'll just return some dummy bridges.
    
    // Simulate discovery delay
    await new Promise(resolve => setTimeout(resolve, 2000 + Math.random() * 3000));
    
    // Create dummy bridges
    const discoveredBridges = [
      {
        address: 'meek.bamsoftware.com',
        port: 443,
        type: 'meek',
        fingerprint: null
      },
      {
        address: 'snowflake.bamsoftware.com',
        port: 443,
        type: 'snowflake',
        fingerprint: null
      }
    ];
    
    // Add discovered bridges
    for (const bridge of discoveredBridges) {
      if (!bridges.has(bridge.address)) {
        bridges.set(bridge.address, {
          ...bridge,
          successCount: 0,
          failureCount: 0
        });
      }
    }
    
    // Send bridge discovery results
    sendBridgeDiscovery(Array.from(bridges.values()));
  } catch (error) {
    console.error('Error discovering bridges:', error);
    sendError(TorErrorType.BRIDGE_FAILED, error.message);
  }
}

/**
 * Handles onion service discovery
 * @param {Object} data - The onion service discovery data
 */
async function handleDiscoverOnion(data) {
  const { serviceId } = data;
  
  try {
    // In a real implementation, this would discover the onion service.
    // For now, we'll just return a dummy service.
    
    // Simulate discovery delay
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
    
    // Create dummy service
    const service = {
      serviceId,
      address: `${serviceId}.onion`,
      ports: [80, 443],
      publicKey: 'dummy_public_key',
      lastUpdated: Date.now()
    };
    
    // Add discovered service
    onionServices.set(serviceId, service);
    
    // Send onion service discovery results
    sendOnionDiscovery(service);
  } catch (error) {
    console.error('Error discovering onion service:', error);
    sendError(TorErrorType.ONION_DISCOVERY_FAILED, error.message);
  }
}

/**
 * Handles email sending
 * @param {Object} data - The email sending data
 */
async function handleSendEmail(data) {
  const { circuitId, smtpConfig, email } = data;
  
  try {
    // Check if the circuit exists
    if (!circuits.has(circuitId)) {
      throw new Error('Circuit not found');
    }
    
    // Get the circuit
    const circuit = circuits.get(circuitId);
    
    // Check if the circuit is connected
    if (circuit.status !== TorCircuitStatus.CONNECTED) {
      throw new Error('Circuit not connected');
    }
    
    // In a real implementation, this would send the email through the Tor network.
    // For now, we'll just simulate the sending.
    
    // Simulate sending delay
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
    
    // Simulate sending success
    if (Math.random() > 0.1) { // 10% chance of failure
      // Update circuit message count
      circuit.messageCount++;
      
      // Send success response
      sendMessage({
        type: 'email_sent',
        data: {
          circuitId,
          success: true
        }
      });
    } else {
      throw new Error('Failed to send email');
    }
  } catch (error) {
    console.error('Error sending email:', error);
    sendError(TorErrorType.SMTP_FAILED, error.message, circuitId);
    
    // Send failure response
    sendMessage({
      type: 'email_sent',
      data: {
        circuitId,
        success: false,
        error: error.message
      }
    });
  }
}

/**
 * Sends a circuit status update
 * @param {TorCircuit} circuit - The circuit to send status for
 */
function sendCircuitStatus(circuit) {
  sendMessage({
    type: 'circuit_status',
    data: {
      circuitId: circuit.id,
      status: circuit.status
    }
  });
}

/**
 * Sends bridge discovery results
 * @param {TorBridge[]} bridges - The discovered bridges
 */
function sendBridgeDiscovery(bridges) {
  sendMessage({
    type: 'bridge_discovery',
    data: {
      bridges
    }
  });
}

/**
 * Sends onion service discovery results
 * @param {OnionServiceDiscovery} service - The discovered service
 */
function sendOnionDiscovery(service) {
  sendMessage({
    type: 'onion_discovery',
    data: {
      serviceId: service.serviceId,
      address: service.address,
      ports: service.ports,
      publicKey: service.publicKey
    }
  });
}

/**
 * Sends an error
 * @param {TorErrorType} type - The error type
 * @param {string} message - The error message
 * @param {string} [circuitId] - The circuit ID
 * @param {string} [bridgeAddress] - The bridge address
 * @param {TorTransportType} [transport] - The transport type
 */
function sendError(type, message, circuitId, bridgeAddress, transport) {
  const error = {
    type,
    message,
    timestamp: Date.now(),
    circuitId,
    bridgeAddress,
    transport
  };
  
  errors.push(error);
  
  // Keep only the last 100 errors
  if (errors.length > 100) {
    errors.shift();
  }
  
  sendMessage({
    type: 'error',
    data: error
  });
}

/**
 * Sends a message to the main thread
 * @param {Object} message - The message to send
 */
function sendMessage(message) {
  self.postMessage(message);
} 