/**
 * @file mock-services.ts
 * @description Mock implementations of TorService, I2PService, and P2PTransport for testing
 */

import { EventEmitter } from 'events';

/**
 * Mock implementation of TorService
 */
export class MockTorService extends EventEmitter {
  private failNextSend: boolean = false;
  private circuits: Map<string, { id: string; active: boolean }> = new Map();

  constructor() {
    super();
    // Add a default circuit
    this.circuits.set('default', { id: 'default', active: true });
  }

  /**
   * Set whether the next send operation should fail
   */
  setFailNextSend(fail: boolean): void {
    this.failNextSend = fail;
  }

  /**
   * Add a mock circuit
   */
  addCircuit(circuitId: string): void {
    this.circuits.set(circuitId, { id: circuitId, active: true });
  }

  /**
   * Deactivate a circuit
   */
  deactivateCircuit(circuitId: string): void {
    const circuit = this.circuits.get(circuitId);
    if (circuit) {
      circuit.active = false;
    }
  }

  /**
   * Mock implementation of sendData
   */
  async sendData(circuitId: string, data: Uint8Array, destination?: string): Promise<Uint8Array | null> {
    console.log(`[MockTorService] Sending data through circuit ${circuitId} to ${destination || 'default destination'}`);
    
    if (this.failNextSend) {
      this.failNextSend = false;
      throw new Error('Mock Tor send failure');
    }

    const circuit = this.circuits.get(circuitId);
    if (!circuit) {
      throw new Error(`Circuit not found: ${circuitId}`);
    }

    if (!circuit.active) {
      throw new Error(`Circuit not active: ${circuitId}`);
    }

    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Return mock response data
    return new Uint8Array(data.length);
  }
}

/**
 * Type for I2P destination (simplified for testing)
 */
export interface MockI2PDestination {
  base64: string;
  hash: string;
}

/**
 * Mock implementation of I2PService
 */
export class MockI2PService extends EventEmitter {
  private failNextSend: boolean = false;
  private destinations: Map<string, MockI2PDestination> = new Map();

  constructor() {
    super();
    // Add a default destination
    this.destinations.set('default', { 
      base64: 'default-base64',
      hash: 'default-hash'
    });
  }

  /**
   * Set whether the next send operation should fail
   */
  setFailNextSend(fail: boolean): void {
    this.failNextSend = fail;
  }

  /**
   * Add a mock destination
   */
  addDestination(id: string, destination: MockI2PDestination): void {
    this.destinations.set(id, destination);
  }

  /**
   * Mock implementation of getDestination
   */
  async getDestination(): Promise<MockI2PDestination> {
    return this.destinations.get('default')!;
  }

  /**
   * Mock implementation of sendMessage
   */
  async sendMessage(data: Uint8Array, destination: any): Promise<boolean> {
    console.log(`[MockI2PService] Sending message to destination:`, destination);
    
    if (this.failNextSend) {
      this.failNextSend = false;
      throw new Error('Mock I2P send failure');
    }

    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 150));
    
    return true;
  }
}

/**
 * Mock implementation of P2PTransport
 */
export class MockP2PTransport extends EventEmitter {
  private failNextSend: boolean = false;
  private peers: Map<string, { id: string; active: boolean }> = new Map();

  constructor() {
    super();
    // Add a default peer
    this.peers.set('default', { id: 'default', active: true });
  }

  /**
   * Set whether the next send operation should fail
   */
  setFailNextSend(fail: boolean): void {
    this.failNextSend = fail;
  }

  /**
   * Add a mock peer
   */
  addPeer(peerId: string): void {
    this.peers.set(peerId, { id: peerId, active: true });
  }

  /**
   * Deactivate a peer
   */
  deactivatePeer(peerId: string): void {
    const peer = this.peers.get(peerId);
    if (peer) {
      peer.active = false;
    }
  }

  /**
   * Mock implementation of sendMessage
   */
  async sendMessage(chatId: string, message: any): Promise<void> {
    console.log(`[MockP2PTransport] Sending message to chat/peer: ${chatId}`);
    
    if (this.failNextSend) {
      this.failNextSend = false;
      throw new Error('Mock P2P send failure');
    }

    const peer = this.peers.get(chatId);
    if (!peer) {
      throw new Error(`Peer not found: ${chatId}`);
    }

    if (!peer.active) {
      throw new Error(`Peer not active: ${chatId}`);
    }

    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 80));
  }
} 