import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ComplianceVerifier } from '../../src/security/compliance-verifier';
import { DataProtectionManager } from '../../src/security/data-protection-manager';
import { EncryptionManager } from '../../src/security/encryption-manager';
import { AccessControlManager } from '../../src/security/access-control-manager';
import { AuditLogger } from '../../src/security/audit-logger';
import { PaymentProcessor } from '../../src/security/payment-processor';

describe('Compliance Verification Tests', () => {
  let verifier: ComplianceVerifier;
  let dataProtectionManager: DataProtectionManager;
  let encryptionManager: EncryptionManager;
  let accessControlManager: AccessControlManager;
  let auditLogger: AuditLogger;
  let paymentProcessor: PaymentProcessor;

  beforeEach(() => {
    verifier = new ComplianceVerifier();
    dataProtectionManager = new DataProtectionManager();
    encryptionManager = new EncryptionManager();
    accessControlManager = new AccessControlManager();
    auditLogger = new AuditLogger();
    paymentProcessor = new PaymentProcessor();
    vi.clearAllMocks();
  });

  describe('GDPR Compliance', () => {
    it('should verify data subject rights implementation', async () => {
      const rightsCheck = await verifier.verifyGDPRDataSubjectRights();
      expect(rightsCheck.rightToAccess).toBe(true);
      expect(rightsCheck.rightToErasure).toBe(true);
      expect(rightsCheck.rightToRectification).toBe(true);
      expect(rightsCheck.rightToDataPortability).toBe(true);
    });

    it('should verify data processing agreements', async () => {
      const agreementsCheck = await verifier.verifyGDPRDataProcessingAgreements();
      expect(agreementsCheck.hasValidDPAs).toBe(true);
      expect(agreementsCheck.subprocessorsListed).toBe(true);
      expect(agreementsCheck.dataTransferMechanisms).toBe(true);
    });

    it('should verify data protection impact assessments', async () => {
      const dpiaCheck = await verifier.verifyGDPRDPIAs();
      expect(dpiaCheck.riskAssessmentsComplete).toBe(true);
      expect(dpiaCheck.mitigationMeasuresImplemented).toBe(true);
      expect(dpiaCheck.regularReviewProcess).toBe(true);
    });
  });

  describe('CCPA Compliance', () => {
    it('should verify consumer rights implementation', async () => {
      const rightsCheck = await verifier.verifyCCPAConsumerRights();
      expect(rightsCheck.rightToKnow).toBe(true);
      expect(rightsCheck.rightToDelete).toBe(true);
      expect(rightsCheck.rightToOptOut).toBe(true);
      expect(rightsCheck.rightToNonDiscrimination).toBe(true);
    });

    it('should verify data collection and sharing practices', async () => {
      const practicesCheck = await verifier.verifyCCPADataPractices();
      expect(practicesCheck.dataCollectionDisclosed).toBe(true);
      expect(practicesCheck.thirdPartySharingDisclosed).toBe(true);
      expect(practicesCheck.dataRetentionPolicies).toBe(true);
    });
  });

  describe('HIPAA Compliance', () => {
    it('should verify protected health information (PHI) handling', async () => {
      const phiCheck = await verifier.verifyHIPAACompliance();
      expect(phiCheck.encryptionAtRest).toBe(true);
      expect(phiCheck.encryptionInTransit).toBe(true);
      expect(phiCheck.accessControls).toBe(true);
      expect(phiCheck.auditLogging).toBe(true);
    });

    it('should verify business associate agreements', async () => {
      const baaCheck = await verifier.verifyHIPAAAgreements();
      expect(baaCheck.validBAAsInPlace).toBe(true);
      expect(baaCheck.securityIncidentProcedures).toBe(true);
      expect(baaCheck.breachNotificationProcess).toBe(true);
    });
  });

  describe('BSI TR-02102 Compliance', () => {
    it('should verify cryptographic requirements', async () => {
      const cryptoCheck = await verifier.verifyBSICryptographicRequirements();
      expect(cryptoCheck.keyLengthsCompliant).toBe(true);
      expect(cryptoCheck.algorithmsApproved).toBe(true);
      expect(cryptoCheck.randomNumberGeneration).toBe(true);
    });

    it('should verify key management practices', async () => {
      const keyManagementCheck = await verifier.verifyBSIKeyManagement();
      expect(keyManagementCheck.keyGenerationSecure).toBe(true);
      expect(keyManagementCheck.keyStorageSecure).toBe(true);
      expect(keyManagementCheck.keyRotationCompliant).toBe(true);
    });
  });

  describe('NIST 800-53 Security Controls', () => {
    it('should verify access control implementation', async () => {
      const accessControlCheck = await verifier.verifyNISTAccessControls();
      expect(accessControlCheck.authenticationMechanisms).toBe(true);
      expect(accessControlCheck.authorizationMechanisms).toBe(true);
      expect(accessControlCheck.accountManagement).toBe(true);
    });

    it('should verify audit and accountability controls', async () => {
      const auditCheck = await verifier.verifyNISTAuditControls();
      expect(auditCheck.eventLoggingEnabled).toBe(true);
      expect(auditCheck.logProtectionMechanisms).toBe(true);
      expect(auditCheck.auditReviewProcess).toBe(true);
    });

    it('should verify system and communications protection', async () => {
      const commsCheck = await verifier.verifyNISTCommunicationsProtection();
      expect(commsCheck.boundaryProtection).toBe(true);
      expect(commsCheck.transmissionConfidentiality).toBe(true);
      expect(commsCheck.cryptographicProtection).toBe(true);
    });
  });

  describe('PCI DSS Compliance', () => {
    it('should verify cardholder data protection', async () => {
      const dataProtectionCheck = await verifier.verifyPCIDataProtection();
      expect(dataProtectionCheck.encryptionInTransit).toBe(true);
      expect(dataProtectionCheck.encryptionAtRest).toBe(true);
      expect(dataProtectionCheck.dataMasking).toBe(true);
      expect(dataProtectionCheck.dataRetention).toBe(true);
    });

    it('should verify access control measures', async () => {
      const accessCheck = await verifier.verifyPCIAccessControls();
      expect(accessCheck.uniqueUserIDs).toBe(true);
      expect(accessCheck.roleBasedAccess).toBe(true);
      expect(accessCheck.leastPrivilege).toBe(true);
      expect(accessCheck.authenticationMechanisms).toBe(true);
    });

    it('should verify monitoring and testing', async () => {
      const monitoringCheck = await verifier.verifyPCIMonitoring();
      expect(monitoringCheck.loggingEnabled).toBe(true);
      expect(monitoringCheck.vulnerabilityScanning).toBe(true);
      expect(monitoringCheck.penetrationTesting).toBe(true);
      expect(monitoringCheck.securityMonitoring).toBe(true);
    });
  });
}); 