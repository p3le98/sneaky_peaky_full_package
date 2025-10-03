/**
 * @file quantum.ts
 * @description Type definitions for quantum-resistant cryptography
 */

import { SecurityLevel } from '../../routing/smart-routing-manager';

export interface QuantumResistantSession {
  securityLevel: SecurityLevel;
  quantumAlgorithm: string;
  classicalAlgorithm: string;
  enableHybridMode: boolean;
  enableQuantumKeyRotation: boolean;
  quantumPublicKey: Uint8Array;
  quantumPrivateKey: Uint8Array;
  hybridParameters: {
    quantumStrength: number;
    classicalStrength: number;
  };
  lastKeyRotation?: number;
}

export interface QuantumResistantHeader {
  algorithm: string;
  parameters: {
    keySize: number;
    securityLevel: number;
    hybridMode: boolean;
  };
}

export interface QuantumResistantMessage {
  quantumCiphertext: Uint8Array;
  classicalCiphertext: Uint8Array;
  quantumResistantHeader: QuantumResistantHeader;
  quantumResistantSignature: Uint8Array;
}

export interface QuantumKeyPair {
  publicKey: Uint8Array;
  privateKey: Uint8Array;
  algorithm: string;
  parameters: {
    keySize: number;
    securityLevel: number;
  };
}

export interface QuantumResistantConfig {
  securityLevel: SecurityLevel;
  quantumAlgorithm: string;
  classicalAlgorithm: string;
  enableHybridMode: boolean;
  enableQuantumKeyRotation: boolean;
}

export interface QuantumResistantState {
  session: QuantumResistantSession;
  keyPair: QuantumKeyPair;
  lastRotation: number;
  messageCounter: number;
} 