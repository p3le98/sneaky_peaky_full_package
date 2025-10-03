/**
 * @file device-manager.test.ts
 * @description Tests for the device management system (refactored to match implementation)
 */

import { DeviceManager, DeviceTrustLevel } from '../../crypto/device-manager';
import { SecurityLevel } from '../../routing/smart-routing-manager';

describe('Device Manager', () => {
  let deviceManager: DeviceManager;
  let mockStorage: any;
  let mockKeyManager: any;
  let mockCryptoProvider: any;
  const currentDeviceId = 'test-device-0';

  beforeEach(() => {
    mockStorage = {
      retrieveKey: jest.fn().mockResolvedValue(undefined),
      storeKey: jest.fn().mockResolvedValue(undefined),
      deleteKey: jest.fn().mockResolvedValue(undefined)
    };
    mockKeyManager = {};
    mockCryptoProvider = {
      generateKeyPair: jest.fn().mockResolvedValue({
        publicKey: new Uint8Array([1, 2, 3]),
        privateKey: new Uint8Array([4, 5, 6])
      }),
      isHardwareSecurityAvailable: jest.fn().mockResolvedValue(true)
    };
    deviceManager = new DeviceManager(
      mockStorage,
      mockKeyManager,
      mockCryptoProvider,
      currentDeviceId
    );
  });

  describe('Initialization', () => {
    test('should register current device if not present', async () => {
      await deviceManager.initialize();
      const device = deviceManager.getDevice(currentDeviceId);
      expect(device).toBeDefined();
      expect(device!.id).toBe(currentDeviceId);
      expect(device!.capabilities.has('hardware-security')).toBe(true);
    });
  });

  describe('Device Management', () => {
    test('should register new device', async () => {
      await deviceManager.initialize();
      await deviceManager.registerDevice(
        'test-device-1',
        'Test Device 1',
        new Uint8Array([7, 8, 9]),
        DeviceTrustLevel.BASIC,
        ['encryption', 'signing']
      );
      const device = deviceManager.getDevice('test-device-1');
      expect(device).toBeDefined();
      expect(device!.name).toBe('Test Device 1');
      expect(device!.capabilities.has('encryption')).toBe(true);
    });

    test('should not register duplicate device', async () => {
      await deviceManager.initialize();
      await deviceManager.registerDevice(
        'test-device-2',
        'Test Device 2',
        new Uint8Array([10, 11, 12])
      );
      await expect(deviceManager.registerDevice(
        'test-device-2',
        'Test Device 2',
        new Uint8Array([10, 11, 12])
      )).rejects.toThrow('Device with ID test-device-2 already exists');
    });

    test('should remove device', async () => {
      await deviceManager.initialize();
      await deviceManager.registerDevice(
        'test-device-3',
        'Test Device 3',
        new Uint8Array([13, 14, 15])
      );
      await deviceManager.removeDevice('test-device-3');
      expect(deviceManager.getDevice('test-device-3')).toBeNull();
    });

    test('should not remove current device', async () => {
      await deviceManager.initialize();
      await expect(deviceManager.removeDevice(currentDeviceId)).rejects.toThrow('Cannot remove the current device');
    });
  });

  describe('Device Info', () => {
    test('should get all devices', async () => {
      await deviceManager.initialize();
      await deviceManager.registerDevice(
        'test-device-4',
        'Test Device 4',
        new Uint8Array([16, 17, 18])
      );
      const allDevices = deviceManager.getAllDevices();
      expect(allDevices.length).toBeGreaterThanOrEqual(2); // current + new
    });

    test('should get device trust level', async () => {
      await deviceManager.initialize();
      await deviceManager.registerDevice(
        'test-device-5',
        'Test Device 5',
        new Uint8Array([19, 20, 21]),
        DeviceTrustLevel.VERIFIED
      );
      expect(deviceManager.getDeviceTrustLevel('test-device-5')).toBe(DeviceTrustLevel.VERIFIED);
    });
  });
}); 