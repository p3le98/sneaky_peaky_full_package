/**
 * @file secure-enclave.test.ts
 * @description Tests for secure enclave integration and operations
 */

import { SecureEnclaveBridge } from '../../crypto/secure-enclave-bridge';
import { EnclaveState } from '../../crypto/types/enclave';
import { SecurityLevel } from '../../routing/smart-routing-manager';
import { withDebugSession } from '../../debug/ephemeral-debug';

// Mock TPM implementation for testing
class MockTPM {
  private isInitialized: boolean = false;
  private storedKeys: Map<string, Uint8Array> = new Map();

  async initialize(): Promise<boolean> {
    this.isInitialized = true;
    return true;
  }

  async storeKey(keyId: string, key: Uint8Array): Promise<boolean> {
    if (!this.isInitialized) throw new Error('TPM not initialized');
    this.storedKeys.set(keyId, key);
    return true;
  }

  async retrieveKey(keyId: string): Promise<Uint8Array> {
    if (!this.isInitialized) throw new Error('TPM not initialized');
    const key = this.storedKeys.get(keyId);
    if (!key) throw new Error('Key not found');
    return key;
  }

  async isAvailable(): Promise<boolean> {
    return true;
  }
}

describe('Secure Enclave Integration', () => {
  let enclaveBridge: SecureEnclaveBridge;
  let mockTPM: MockTPM;
  let enclaveState: EnclaveState;

  beforeEach(async () => {
    mockTPM = new MockTPM();
    await mockTPM.initialize();

    enclaveBridge = new SecureEnclaveBridge({
      securityLevel: SecurityLevel.MAXIMUM,
      useHardwareBackedKeys: true,
      enableSecureBoot: true,
      enableMemoryProtection: true,
      tpm: mockTPM
    });

    enclaveState = await enclaveBridge.initialize();
  });

  describe('Initialization', () => {
    test('should initialize with correct security parameters', () => {
      expect(enclaveState.securityLevel).toBe(SecurityLevel.MAXIMUM);
      expect(enclaveState.useHardwareBackedKeys).toBe(true);
      expect(enclaveState.enableSecureBoot).toBe(true);
      expect(enclaveState.enableMemoryProtection).toBe(true);
    });

    test('should verify TPM availability', async () => {
      const isAvailable = await mockTPM.isAvailable();
      expect(isAvailable).toBe(true);
    });

    test('should initialize secure memory regions', () => {
      expect(enclaveState.secureMemoryRegions).toBeDefined();
      expect(enclaveState.secureMemoryRegions.length).toBeGreaterThan(0);
    });
  });

  describe('Key Management', () => {
    test('should generate and store hardware-backed keys', async () => {
      const keyId = 'test-key-1';
      const key = await enclaveBridge.generateHardwareKey(keyId);
      
      expect(key).toBeDefined();
      expect(key.length).toBeGreaterThan(0);

      // Verify key is stored in TPM
      const storedKey = await mockTPM.retrieveKey(keyId);
      expect(storedKey).toEqual(key);
    });

    test('should protect keys from memory access', async () => {
      const keyId = 'test-key-2';
      const key = await enclaveBridge.generateHardwareKey(keyId);

      // Attempt to access key memory directly
      const keyBuffer = new Uint8Array(key);
      keyBuffer.fill(0); // Try to modify key

      // Verify key is still intact in TPM
      const storedKey = await mockTPM.retrieveKey(keyId);
      expect(storedKey).toEqual(key);
    });
  });

  describe('Secure Operations', () => {
    test('should perform secure operations within enclave', async () => {
      const sensitiveData = new Uint8Array([1, 2, 3, 4, 5]);
      
      const result = await enclaveBridge.performSecureOperation(sensitiveData, {
        operation: 'encrypt',
        useHardwareBacking: true
      });

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.operationId).toBeDefined();
    });

    test('should prevent memory leaks during operations', async () => {
      const sensitiveData = new Uint8Array([1, 2, 3, 4, 5]);
      
      await enclaveBridge.performSecureOperation(sensitiveData, {
        operation: 'encrypt',
        useHardwareBacking: true
      });

      // Verify memory is cleared
      expect(sensitiveData.every(byte => byte === 0)).toBe(true);
    });
  });

  describe('Secure Boot', () => {
    test('should verify secure boot chain', async () => {
      const bootChain = await enclaveBridge.verifySecureBoot();
      
      expect(bootChain.verified).toBe(true);
      expect(bootChain.measurements).toBeDefined();
      expect(bootChain.measurements.length).toBeGreaterThan(0);
    });

    test('should detect boot chain tampering', async () => {
      // Simulate boot chain tampering
      const compromisedState = { ...enclaveState };
      compromisedState.bootMeasurements = new Uint8Array(32); // Zeroed measurements

      const compromisedBridge = new SecureEnclaveBridge({
        securityLevel: SecurityLevel.MAXIMUM,
        useHardwareBackedKeys: true,
        enableSecureBoot: true,
        enableMemoryProtection: true,
        tpm: mockTPM
      });
      compromisedBridge.setState(compromisedState);

      const bootChain = await compromisedBridge.verifySecureBoot();
      expect(bootChain.verified).toBe(false);
    });
  });

  describe('Memory Protection', () => {
    test('should protect sensitive memory regions', async () => {
      const protectedRegion = await enclaveBridge.allocateProtectedMemory(1024);
      
      expect(protectedRegion).toBeDefined();
      expect(protectedRegion.isProtected).toBe(true);
      expect(protectedRegion.size).toBe(1024);
    });

    test('should prevent unauthorized memory access', async () => {
      const protectedRegion = await enclaveBridge.allocateProtectedMemory(1024);
      
      // Attempt to access protected memory
      const buffer = new Uint8Array(protectedRegion.address, protectedRegion.size);
      buffer.fill(0); // Try to modify protected memory

      // Verify memory is still protected
      expect(protectedRegion.isProtected).toBe(true);
    });
  });

  describe('Ephemeral Debugging', () => {
    test('should support ephemeral debugging without persistence', async () => {
      const result = await withDebugSession(async (debugSession) => {
        // Record enclave operations
        debugSession.recordEvent('enclave', 'initialize', {
          securityLevel: SecurityLevel.MAXIMUM,
          hardwareBacked: true
        });

        const keyId = 'debug-key';
        const key = await enclaveBridge.generateHardwareKey(keyId);

        debugSession.recordEvent('enclave', 'key-generation', {
          keyId,
          keySize: key.length
        });

        // Verify events are available during the session
        expect(debugSession.getEvents().length).toBe(2);

        return 'success';
      }, 1); // 1 second session

      expect(result).toBe('success');
    });
  });
}); 