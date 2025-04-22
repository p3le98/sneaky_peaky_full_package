import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FingerprintingAuditor } from '../../src/security/fingerprinting-auditor';

describe('Browser Fingerprinting Resistance', () => {
  let auditor: FingerprintingAuditor;

  beforeEach(() => {
    auditor = new FingerprintingAuditor();
    vi.clearAllMocks();
  });

  describe('Canvas Fingerprinting', () => {
    it('should detect and prevent canvas fingerprinting', async () => {
      const results = await auditor.checkCanvasFingerprinting();
      expect(results.canvasProtected).toBe(true);
      expect(results.fingerprintUnique).toBe(false);
      expect(results.issues).toHaveLength(0);
    });

    it('should verify canvas noise implementation', async () => {
      const results = await auditor.verifyCanvasNoise();
      expect(results.noiseApplied).toBe(true);
      expect(results.randomizationEffective).toBe(true);
      expect(results.issues).toHaveLength(0);
    });
  });

  describe('WebGL Fingerprinting', () => {
    it('should assess WebGL fingerprinting resistance', async () => {
      const results = await auditor.assessWebGLFingerprinting();
      expect(results.webglProtected).toBe(true);
      expect(results.rendererInfoMasked).toBe(true);
      expect(results.issues).toHaveLength(0);
    });

    it('should verify WebGL parameter randomization', async () => {
      const results = await auditor.verifyWebGLRandomization();
      expect(results.parametersRandomized).toBe(true);
      expect(results.fingerprintStable).toBe(false);
      expect(results.issues).toHaveLength(0);
    });
  });

  describe('Audio Fingerprinting', () => {
    it('should check audio fingerprinting protection', async () => {
      const results = await auditor.checkAudioFingerprinting();
      expect(results.audioProtected).toBe(true);
      expect(results.fingerprintUnique).toBe(false);
      expect(results.issues).toHaveLength(0);
    });

    it('should verify audio context protection', async () => {
      const results = await auditor.verifyAudioContext();
      expect(results.contextProtected).toBe(true);
      expect(results.audioDataMasked).toBe(true);
      expect(results.issues).toHaveLength(0);
    });
  });

  describe('Font Fingerprinting', () => {
    it('should assess font fingerprinting resistance', async () => {
      const results = await auditor.assessFontFingerprinting();
      expect(results.fontsProtected).toBe(true);
      expect(results.fontListMasked).toBe(true);
      expect(results.issues).toHaveLength(0);
    });

    it('should verify font enumeration protection', async () => {
      const results = await auditor.verifyFontEnumeration();
      expect(results.enumerationBlocked).toBe(true);
      expect(results.fontMetricsMasked).toBe(true);
      expect(results.issues).toHaveLength(0);
    });
  });

  describe('Hardware Fingerprinting', () => {
    it('should check hardware fingerprinting protection', async () => {
      const results = await auditor.checkHardwareFingerprinting();
      expect(results.hardwareProtected).toBe(true);
      expect(results.deviceInfoMasked).toBe(true);
      expect(results.issues).toHaveLength(0);
    });

    it('should verify sensor data protection', async () => {
      const results = await auditor.verifySensorProtection();
      expect(results.sensorsProtected).toBe(true);
      expect(results.motionDataMasked).toBe(true);
      expect(results.issues).toHaveLength(0);
    });
  });

  describe('Network Fingerprinting', () => {
    it('should assess network fingerprinting resistance', async () => {
      const results = await auditor.assessNetworkFingerprinting();
      expect(results.networkProtected).toBe(true);
      expect(results.connectionInfoMasked).toBe(true);
      expect(results.issues).toHaveLength(0);
    });

    it('should verify IP address protection', async () => {
      const results = await auditor.verifyIPProtection();
      expect(results.ipMasked).toBe(true);
      expect(results.locationInfoProtected).toBe(true);
      expect(results.issues).toHaveLength(0);
    });
  });
}); 