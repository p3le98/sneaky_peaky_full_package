/**
 * @file session-synchronizer.test.ts
 * @description Tests for the session synchronization system (refactored to match implementation)
 */

import { SessionSynchronizer } from '../../crypto/session-synchronizer';

describe('Session Synchronizer', () => {
  let sessionSynchronizer: SessionSynchronizer;
  let mockStorage: any;
  let mockCryptoProvider: any;
  let mockKeyManager: any;
  let mockSessionManager: any;
  let mockDeviceManager: any;

  beforeEach(() => {
    mockStorage = {
      retrieveKey: jest.fn().mockResolvedValue(undefined),
      storeKey: jest.fn().mockResolvedValue(undefined)
    };
    mockCryptoProvider = {
      getRandomBytes: jest.fn().mockReturnValue(new Uint8Array(32)),
      deriveKey: jest.fn().mockResolvedValue(new Uint8Array(32)),
      encrypt: jest.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
      decrypt: jest.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
      calculateMAC: jest.fn().mockResolvedValue(new Uint8Array([4, 5, 6]))
    };
    mockKeyManager = {};
    mockSessionManager = {
      hasSession: jest.fn().mockReturnValue(true),
      getSessionState: jest.fn().mockResolvedValue(new Uint8Array([7, 8, 9])),
      restoreSession: jest.fn().mockResolvedValue(undefined),
      listSessions: jest.fn().mockReturnValue([{ chatId: 'chat1', peerId: 'peer1' }])
    };
    mockDeviceManager = {
      getCurrentDeviceId: jest.fn().mockReturnValue('device-1'),
      getDevice: jest.fn().mockReturnValue({ id: 'device-1' })
    };
    sessionSynchronizer = new SessionSynchronizer(
      mockStorage,
      mockCryptoProvider,
      mockKeyManager,
      mockSessionManager,
      mockDeviceManager
    );
  });

  describe('Sync Packet Creation', () => {
    test('should create a sync packet', async () => {
      const packet = await sessionSynchronizer.createSyncPacket('chat1', 'peer1', 'device-2');
      expect(packet).toBeDefined();
      expect(packet.sessionId).toBe('chat1:peer1');
      expect(packet.sourceDeviceId).toBe('device-1');
      expect(packet.targetDeviceId).toBe('device-2');
      expect(packet.encryptedState).toBeInstanceOf(Uint8Array);
      expect(packet.authTag).toBeInstanceOf(Uint8Array);
    });
  });

  describe('Sync Packet Processing', () => {
    test('should process a valid sync packet', async () => {
      const packet = await sessionSynchronizer.createSyncPacket('chat1', 'peer1', 'device-1');
      const result = await sessionSynchronizer.processSyncPacket(packet);
      expect(result).toBe(true);
    });

    test('should fail to process an invalid sync packet', async () => {
      const packet = await sessionSynchronizer.createSyncPacket('chat1', 'peer1', 'device-1');
      // Tamper with packet
      packet.targetDeviceId = 'invalid-device';
      const result = await sessionSynchronizer.processSyncPacket(packet);
      expect(result).toBe(false);
    });
  });

  describe('Sync Status', () => {
    test('should get sync status for a session', async () => {
      await sessionSynchronizer.createSyncPacket('chat1', 'peer1', 'device-1');
      const status = sessionSynchronizer.getSyncStatus('chat1:peer1');
      expect(status).toBeDefined();
      expect(status!.sessionId).toBe('chat1:peer1');
    });
  });
}); 