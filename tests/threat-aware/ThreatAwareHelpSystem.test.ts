import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ThreatAwareHelpSystem } from '../../src/threat-aware/ThreatAwareHelpSystem';
import { AttackPatternDetector } from '../../src/threat-aware/AttackPatternDetector';
import { CVERemediationMapper } from '../../src/threat-aware/CVERemediationMapper';
import { GPGRevocationGenerator } from '../../src/threat-aware/GPGRevocationGenerator';
import { Logger } from '../../src/threat-aware/Logger';

// Mock dependencies
vi.mock('../../src/threat-aware/AttackPatternDetector', () => ({
  AttackPatternDetector: vi.fn(() => ({
    detectThreats: vi.fn()
  }))
}));

vi.mock('../../src/threat-aware/CVERemediationMapper', () => ({
  CVERemediationMapper: vi.fn(() => ({
    getRemediation: vi.fn()
  }))
}));

vi.mock('../../src/threat-aware/GPGRevocationGenerator', () => ({
  GPGRevocationGenerator: vi.fn(() => ({
    generateRevocationCertificate: vi.fn(),
    revokeKey: vi.fn()
  }))
}));

vi.mock('../../src/threat-aware/Logger', () => ({
  Logger: vi.fn(() => ({
    info: vi.fn(),
    error: vi.fn()
  }))
}));

describe('ThreatAwareHelpSystem', () => {
  let helpSystem: ThreatAwareHelpSystem;
  let mockDetectThreats: any;
  let mockGetRemediation: any;
  let mockGenerateRevocationCertificate: any;
  let mockRevokeKey: any;
  
  beforeEach(() => {
    // Reset all mocks
    vi.clearAllMocks();
    
    // Create new instance with mocked dependencies
    helpSystem = new ThreatAwareHelpSystem('path/to/model.onnx', 'gpg');
    
    // Get references to mocked methods
    mockDetectThreats = AttackPatternDetector.mock.results[0].value.detectThreats;
    mockGetRemediation = CVERemediationMapper.mock.results[0].value.getRemediation;
    mockGenerateRevocationCertificate = GPGRevocationGenerator.mock.results[0].value.generateRevocationCertificate;
    mockRevokeKey = GPGRevocationGenerator.mock.results[0].value.revokeKey;
    
    // Set up default return values for mocks
    mockDetectThreats.mockResolvedValue([
      { type: 'SQL Injection', confidence: 0.95, details: 'Detected SQL injection attempt' },
      { type: 'XSS Attack', confidence: 0.85, details: 'Detected XSS attack' }
    ]);
    
    mockGetRemediation.mockImplementation(async (cveId) => {
      return {
        cveId,
        title: `Remediation for ${cveId}`,
        description: `Steps to remediate ${cveId}`,
        steps: ['Step 1', 'Step 2', 'Step 3']
      };
    });
    
    mockGenerateRevocationCertificate.mockResolvedValue(undefined);
    mockRevokeKey.mockResolvedValue(undefined);
  });
  
  describe('constructor', () => {
    it('should initialize with default dependencies', () => {
      expect(AttackPatternDetector).toHaveBeenCalledWith('path/to/model.onnx');
      expect(CVERemediationMapper).toHaveBeenCalled();
      expect(GPGRevocationGenerator).toHaveBeenCalledWith('gpg');
      expect(Logger).toHaveBeenCalledWith('ThreatAwareHelpSystem');
    });
  });
  
  describe('analyzeThreats', () => {
    it('should detect patterns and map them to remediations', async () => {
      const inputData = [1, 2, 3, 4];
      
      const result = await helpSystem.analyzeThreats(inputData);
      
      // Verify pattern detection call
      expect(mockDetectThreats).toHaveBeenCalledWith(inputData);
      
      // Verify remediation mapping calls
      expect(mockGetRemediation).toHaveBeenCalledTimes(2);
      expect(mockGetRemediation).toHaveBeenCalledWith('CVE-2023-1234'); // Mapped from SQL Injection
      expect(mockGetRemediation).toHaveBeenCalledWith('CVE-2023-5678'); // Mapped from XSS Attack
      
      // Verify return structure
      expect(result).toHaveProperty('patterns');
      expect(result).toHaveProperty('remediations');
      expect(result.patterns).toHaveLength(2);
      expect(result.remediations).toHaveLength(2);
    });
    
    it('should handle errors during analysis', async () => {
      // Mock error during threat detection
      mockDetectThreats.mockRejectedValue(new Error('Detection failed'));
      
      // Get reference to logger.error
      const mockLoggerError = Logger.mock.results[0].value.error;
      
      await expect(helpSystem.analyzeThreats([1, 2, 3, 4])).rejects.toThrow('Detection failed');
      
      // Verify error logging
      expect(mockLoggerError).toHaveBeenCalledWith(
        'Failed to analyze threats',
        expect.any(Error)
      );
    });
  });
  
  describe('generateSecurityGuidance', () => {
    it('should generate context-sensitive guidance for high severity', async () => {
      const context = {
        isWebApplication: true,
        hasSensitiveData: true
      };
      
      const guidance = await helpSystem.generateSecurityGuidance(context, 'HIGH');
      
      // Verify we got all types of guidance
      expect(guidance).toContain('Review and update access controls'); // General
      expect(guidance).toContain('Immediately isolate affected systems'); // High severity
      expect(guidance).toContain('Review web application firewall rules'); // Web app
      expect(guidance).toContain('Review data encryption implementation'); // Sensitive data
      
      // Should have at least 9 guidance items (3 general + 3 high severity + 2 web app + 2 sensitive data)
      expect(guidance.length).toBeGreaterThanOrEqual(9);
    });
    
    it('should generate context-sensitive guidance for low severity', async () => {
      const context = {
        isWebApplication: false,
        hasSensitiveData: false
      };
      
      const guidance = await helpSystem.generateSecurityGuidance(context, 'LOW');
      
      // Should only have general guidance for low severity
      expect(guidance).toContain('Review and update access controls');
      expect(guidance).not.toContain('Immediately isolate affected systems');
      expect(guidance).not.toContain('Review web application firewall rules');
      
      // Should have at least 3 guidance items (general recommendations)
      expect(guidance.length).toBeGreaterThanOrEqual(3);
    });
  });
  
  describe('handleKeyCompromise', () => {
    it('should generate revocation certificate and revoke key', async () => {
      const keyId = 'ABC123';
      const reason = 'key-compromised';
      
      await helpSystem.handleKeyCompromise(keyId, reason);
      
      const expectedCertPath = `revoke_${keyId}.asc`;
      
      // Verify certificate generation
      expect(mockGenerateRevocationCertificate).toHaveBeenCalledWith(
        keyId,
        reason,
        expectedCertPath
      );
      
      // Verify key revocation
      expect(mockRevokeKey).toHaveBeenCalledWith(
        keyId,
        expectedCertPath
      );
      
      // Verify logging
      const mockLoggerInfo = Logger.mock.results[0].value.info;
      expect(mockLoggerInfo).toHaveBeenCalledWith(
        'Key compromise handled successfully',
        {
          keyId,
          reason
        }
      );
    });
    
    it('should handle errors during key revocation', async () => {
      // Mock error during certificate generation
      mockGenerateRevocationCertificate.mockRejectedValue(
        new Error('Certificate generation failed')
      );
      
      const keyId = 'ABC123';
      const reason = 'key-compromised';
      
      // Get reference to logger.error
      const mockLoggerError = Logger.mock.results[0].value.error;
      
      await expect(
        helpSystem.handleKeyCompromise(keyId, reason)
      ).rejects.toThrow('Certificate generation failed');
      
      // Verify error logging
      expect(mockLoggerError).toHaveBeenCalledWith(
        'Failed to handle key compromise',
        expect.any(Error)
      );
    });
  });
  
  describe('mapPatternToCVE', () => {
    it('should map known patterns to CVE IDs', async () => {
      // To test private method, we'll use analyzeThreats which calls it internally
      mockDetectThreats.mockResolvedValue([
        { type: 'SQL Injection', confidence: 0.95 }
      ]);
      
      await helpSystem.analyzeThreats([1, 2, 3, 4]);
      
      // SQL Injection maps to CVE-2023-1234
      expect(mockGetRemediation).toHaveBeenCalledWith('CVE-2023-1234');
    });
    
    it('should use default CVE ID for unknown patterns', async () => {
      // Set up detection result with unknown pattern type
      mockDetectThreats.mockResolvedValue([
        { type: 'Unknown Attack', confidence: 0.95 }
      ]);
      
      await helpSystem.analyzeThreats([1, 2, 3, 4]);
      
      // Unknown pattern should map to default CVE-2023-0000
      expect(mockGetRemediation).toHaveBeenCalledWith('CVE-2023-0000');
    });
  });
}); 