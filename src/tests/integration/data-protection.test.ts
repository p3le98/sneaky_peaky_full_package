import { DataProtectionManager } from '../../security/data-protection';
import { DataSubject } from '../../types/data-protection';

describe('DataProtectionManager Integration Tests', () => {
  let dataProtectionManager: DataProtectionManager;
  let testSubject: DataSubject;

  beforeEach(() => {
    dataProtectionManager = new DataProtectionManager();
    testSubject = {
      id: 'test-subject-1',
      name: 'Test User',
      email: 'test@example.com',
      dataCategories: ['authentication_data', 'account_data'],
      consentStatus: {
        'user-authentication': true,
        'messaging': true
      },
      lastUpdated: new Date()
    };
  });

  describe('GDPR Compliance Verification', () => {
    it('should verify GDPR compliance for all processing activities', async () => {
      const result = await dataProtectionManager.verifyGDPRCompliance();
      
      expect(result).toBeDefined();
      expect(result.gdprCompliant).toBeDefined();
      expect(result.issues).toBeInstanceOf(Array);
      expect(result.dataMinimization).toBeDefined();
      expect(result.purposeLimitation).toBeDefined();
      expect(result.storageLimitation).toBeDefined();
      expect(result.dataSubjectRights).toBeDefined();
      expect(result.securityMeasures).toBeDefined();
    });

    it('should identify data minimization issues', async () => {
      const result = await dataProtectionManager.verifyGDPRCompliance();
      
      if (!result.dataMinimization) {
        expect(result.issues).toContain(expect.stringContaining('unnecessary data categories'));
      }
    });

    it('should verify purpose limitation compliance', async () => {
      const result = await dataProtectionManager.verifyGDPRCompliance();
      
      if (!result.purposeLimitation) {
        expect(result.issues).toContain(expect.stringContaining('invalid legal basis'));
      }
    });
  });

  describe('Data Subject Rights', () => {
    it('should process access requests', async () => {
      const result = await dataProtectionManager.processDataSubjectRequest(
        testSubject.id,
        'access'
      );
      
      expect(result).toBe(true);
    });

    it('should process erasure requests', async () => {
      const result = await dataProtectionManager.processDataSubjectRequest(
        testSubject.id,
        'erasure'
      );
      
      expect(result).toBe(true);
    });

    it('should process rectification requests', async () => {
      const result = await dataProtectionManager.processDataSubjectRequest(
        testSubject.id,
        'rectification'
      );
      
      expect(result).toBe(true);
    });

    it('should process portability requests', async () => {
      const result = await dataProtectionManager.processDataSubjectRequest(
        testSubject.id,
        'portability'
      );
      
      expect(result).toBe(true);
    });

    it('should throw error for non-existent data subject', async () => {
      await expect(
        dataProtectionManager.processDataSubjectRequest(
          'non-existent-id',
          'access'
        )
      ).rejects.toThrow('Data subject non-existent-id not found');
    });
  });

  describe('Security Measures', () => {
    it('should verify encryption measures', async () => {
      const result = await dataProtectionManager.verifyGDPRCompliance();
      
      if (!result.securityMeasures) {
        expect(result.issues).toContain(expect.stringContaining('encryption measures'));
      }
    });

    it('should verify access controls', async () => {
      const result = await dataProtectionManager.verifyGDPRCompliance();
      
      if (!result.securityMeasures) {
        expect(result.issues).toContain(expect.stringContaining('access controls'));
      }
    });

    it('should verify logging measures', async () => {
      const result = await dataProtectionManager.verifyGDPRCompliance();
      
      if (!result.securityMeasures) {
        expect(result.issues).toContain(expect.stringContaining('logging measures'));
      }
    });
  });
}); 