/**
 * @file enclave.ts
 * @description Type definitions for secure enclave operations
 */

import { SecurityLevel } from '../../routing/smart-routing-manager';

export interface EnclaveState {
  securityLevel: SecurityLevel;
  useHardwareBackedKeys: boolean;
  enableSecureBoot: boolean;
  enableMemoryProtection: boolean;
  secureMemoryRegions: SecureMemoryRegion[];
  bootMeasurements: Uint8Array;
}

export interface SecureMemoryRegion {
  address: number;
  size: number;
  isProtected: boolean;
  permissions: MemoryPermissions;
}

export interface MemoryPermissions {
  read: boolean;
  write: boolean;
  execute: boolean;
}

export interface SecureOperationResult {
  success: boolean;
  operationId: string;
  timestamp: number;
  error?: string;
}

export interface SecureOperationConfig {
  operation: 'encrypt' | 'decrypt' | 'sign' | 'verify';
  useHardwareBacking: boolean;
  memoryProtection?: boolean;
}

export interface TPMInterface {
  initialize(): Promise<boolean>;
  storeKey(keyId: string, key: Uint8Array): Promise<boolean>;
  retrieveKey(keyId: string): Promise<Uint8Array>;
  isAvailable(): Promise<boolean>;
}

export interface SecureBootChain {
  verified: boolean;
  measurements: Uint8Array[];
  timestamp: number;
  error?: string;
}

export interface EnclaveConfig {
  securityLevel: SecurityLevel;
  useHardwareBackedKeys: boolean;
  enableSecureBoot: boolean;
  enableMemoryProtection: boolean;
  tpm: TPMInterface;
}

export interface HardwareKey {
  id: string;
  key: Uint8Array;
  algorithm: string;
  isHardwareBacked: boolean;
  creationTime: number;
} 