import { AirGapProtocol, AirGapConfig, TransferData } from '../air-gap-protocol';
import { randomBytes, createHash } from 'crypto';

describe('AirGapProtocol', () => {
  let airGap: AirGapProtocol;
  let config: Partial<AirGapConfig>;
  let testData: Uint8Array;

  beforeEach(() => {
    config = {
      enableRFProtection: true,
      enableHardwareSecurity: true,
      maxTransferSize: 1024 * 1024, // 1MB
      qrCodeVersion: 40,
      errorCorrectionLevel: 'H'
    };
    airGap = new AirGapProtocol(config);
    testData = randomBytes(1024); // 1KB of random data
  });

  describe('initialization', () => {
    it('should initialize with default config', () => {
      const defaultAirGap = new AirGapProtocol();
      expect(defaultAirGap).toBeInstanceOf(AirGapProtocol);
    });

    it('should initialize with custom config', () => {
      expect(airGap).toBeInstanceOf(AirGapProtocol);
    });

    it('should emit initialized event after successful initialization', async () => {
      const initPromise = new Promise<void>((resolve) => {
        airGap.once('initialized', () => resolve());
      });

      await airGap.initialize();
      await expect(initPromise).resolves.toBeUndefined();
    });
  });

  describe('prepareTransfer', () => {
    beforeEach(async () => {
      await airGap.initialize();
    });

    it('should prepare transfer with valid data', async () => {
      const transfer = await airGap.prepareTransfer(testData);

      expect(transfer).toHaveProperty('id');
      expect(transfer).toHaveProperty('data');
      expect(transfer).toHaveProperty('hash');
      expect(transfer).toHaveProperty('timestamp');
      expect(transfer.data).toEqual(testData);
    });

    it('should throw error when data exceeds max size', async () => {
      const largeData = randomBytes(config.maxTransferSize! + 1);
      await expect(airGap.prepareTransfer(largeData))
        .rejects
        .toThrow('Data exceeds maximum transfer size');
    });

    it('should throw error when not initialized', async () => {
      const uninitializedAirGap = new AirGapProtocol();
      await expect(uninitializedAirGap.prepareTransfer(testData))
        .rejects
        .toThrow('Air-gap protocol not initialized');
    });
  });

  describe('generateTransferCodes', () => {
    let transfer: TransferData;

    beforeEach(async () => {
      await airGap.initialize();
      transfer = await airGap.prepareTransfer(testData);
    });

    it('should generate QR codes for transfer', async () => {
      const codes = await airGap.generateTransferCodes(transfer.id);

      expect(Array.isArray(codes)).toBe(true);
      expect(codes.length).toBeGreaterThan(0);
      codes.forEach(code => {
        expect(typeof code).toBe('string');
        expect(code.length).toBeGreaterThan(0);
      });
    });

    it('should throw error for non-existent transfer', async () => {
      await expect(airGap.generateTransferCodes('non-existent-id'))
        .rejects
        .toThrow('Transfer not found');
    });
  });

  describe('verifyAndReconstruct', () => {
    let transfer: TransferData;
    let codes: string[];

    beforeEach(async () => {
      await airGap.initialize();
      transfer = await airGap.prepareTransfer(testData);
      codes = await airGap.generateTransferCodes(transfer.id);
    });

    it('should verify and reconstruct data correctly', async () => {
      const reconstructedData = await airGap.verifyAndReconstruct(transfer.id, codes);

      expect(reconstructedData).toBeInstanceOf(Uint8Array);
      expect(reconstructedData).toEqual(testData);
    });

    it('should throw error for invalid QR codes', async () => {
      const invalidCodes = codes.map(code => code + 'invalid');
      await expect(airGap.verifyAndReconstruct(transfer.id, invalidCodes))
        .rejects
        .toThrow();
    });

    it('should throw error for non-existent transfer', async () => {
      await expect(airGap.verifyAndReconstruct('non-existent-id', codes))
        .rejects
        .toThrow('Transfer not found');
    });
  });

  describe('cleanupTransfer', () => {
    let transfer: TransferData;

    beforeEach(async () => {
      await airGap.initialize();
      transfer = await airGap.prepareTransfer(testData);
    });

    it('should cleanup transfer data', async () => {
      await airGap.cleanupTransfer(transfer.id);
      await expect(airGap.generateTransferCodes(transfer.id))
        .rejects
        .toThrow('Transfer not found');
    });

    it('should not throw error for non-existent transfer', async () => {
      await expect(airGap.cleanupTransfer('non-existent-id'))
        .resolves
        .toBeUndefined();
    });
  });

  describe('Security Properties', () => {
    beforeEach(async () => {
      await airGap.initialize();
    });

    it('should maintain data integrity during transfer', async () => {
      const transfer = await airGap.prepareTransfer(testData);
      const codes = await airGap.generateTransferCodes(transfer.id);
      const reconstructedData = await airGap.verifyAndReconstruct(transfer.id, codes);

      // Verify data integrity
      const originalHash = createHash('sha256').update(testData).digest();
      const reconstructedHash = createHash('sha256').update(reconstructedData).digest();
      expect(reconstructedHash).toEqual(originalHash);
    });

    it('should handle concurrent transfers', async () => {
      const transfers = await Promise.all([
        airGap.prepareTransfer(randomBytes(512)),
        airGap.prepareTransfer(randomBytes(512)),
        airGap.prepareTransfer(randomBytes(512))
      ]);

      const codes = await Promise.all(
        transfers.map(t => airGap.generateTransferCodes(t.id))
      );

      const reconstructed = await Promise.all(
        transfers.map((t, i) => airGap.verifyAndReconstruct(t.id, codes[i]))
      );

      transfers.forEach((t, i) => {
        expect(reconstructed[i]).toEqual(t.data);
      });
    });
  });
}); 