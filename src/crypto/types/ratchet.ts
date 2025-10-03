/**
 * @file ratchet.ts
 * @description Type definitions for the Double Ratchet protocol
 */

import { SecurityLevel } from '../../routing/smart-routing-manager';

export interface RatchetState {
  securityLevel: SecurityLevel;
  useQuantumResistant: boolean;
  enablePerfectForwardSecrecy: boolean;
  enablePostCompromiseSecurity: boolean;
  publicKey: Uint8Array;
  privateKey: Uint8Array;
  sendingChainKey: Uint8Array;
  receivingChainKey: Uint8Array;
  sendingChainLength: number;
  receivingChainLength: number;
  quantumResistantAlgorithm?: string;
  quantumResistantParameters?: {
    keySize: number;
    securityLevel: number;
  };
}

export interface RatchetMessage {
  ciphertext: Uint8Array;
  header: RatchetHeader;
  quantumResistantHeader?: QuantumResistantHeader;
  quantumResistantSignature?: Uint8Array;
}

export interface RatchetHeader {
  publicKey: Uint8Array;
  chainIndex: number;
  messageNumber: number;
  timestamp: number;
}

export interface QuantumResistantHeader {
  algorithm: string;
  parameters: {
    keySize: number;
    securityLevel: number;
  };
}

export interface RatchetConfig {
  securityLevel: SecurityLevel;
  useQuantumResistant: boolean;
  enablePerfectForwardSecrecy: boolean;
  enablePostCompromiseSecurity: boolean;
}

export interface RatchetKeyPair {
  publicKey: Uint8Array;
  privateKey: Uint8Array;
  algorithm: string;
}

export interface RatchetChain {
  key: Uint8Array;
  length: number;
  messages: Map<number, Uint8Array>;
}

export interface RatchetSession {
  state: RatchetState;
  sendingChain: RatchetChain;
  receivingChain: RatchetChain;
  skippedMessages: Map<string, Uint8Array>;
  lastMessageTimestamp: number;
} 