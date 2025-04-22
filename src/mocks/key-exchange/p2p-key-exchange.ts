/**
 * Mock implementation of P2PKeyExchange
 */

import { TPMKeyStorage } from '../../security/tpm-key-storage';
import { EventEmitter } from 'events';

// Supported quantum-resistant algorithms
export const QUANTUM_RESISTANT_ALGORITHMS = ["CRYSTALS-Kyber", "NTRU", "SABER", "FrodoKEM", "Classic McEliece"] as const;
export type QuantumResistantAlgorithm = typeof QUANTUM_RESISTANT_ALGORITHMS[number];

export class P2PKeyExchangeMock extends EventEmitter {
  private keyStore: TPMKeyStorage;
  private peerConnections: Map<string, any>;
  private network: any;
  
  constructor(keyStore?: TPMKeyStorage, network?: any) {
    super();
    this.keyStore = keyStore || { 
      storeKey: async () => Promise.resolve(), 
      retrieveKey: async () => Promise.resolve(new Uint8Array(32)),
      deleteKey: async () => Promise.resolve()
    } as any;
    this.network = network || { connect: () => {}, disconnect: () => {} };
    this.peerConnections = new Map();
  }
  
  async initiateKeyExchange(peerId: string): Promise<string> {
    return Promise.resolve('mock-exchange-id');
  }
  
  async acceptKeyExchange(exchangeId: string): Promise<void> {
    return Promise.resolve();
  }
  
  async getSharedSecret(peerId: string): Promise<Uint8Array> {
    return Promise.resolve(new Uint8Array(32));
  }
  
  async disconnect(): Promise<void> {
    return Promise.resolve();
  }

  // Additional methods needed for the auditor
  getCurrentSuite(): QuantumResistantAlgorithm {
    return "CRYSTALS-Kyber";
  }

  getKeyLength(): number {
    return 3072; // Mock key length in bits
  }

  getKeyAgreementProtocols(): string[] {
    return ["X25519+Kyber768", "ECDH-P256+NTRU"];
  }

  usesEphemeralKeys(): boolean {
    return true;
  }

  getKeyRotationInterval(): number {
    return 86400; // 24 hours in seconds
  }

  hasPerfectForwardSecrecy(): boolean {
    return true;
  }
}

export default P2PKeyExchangeMock; 