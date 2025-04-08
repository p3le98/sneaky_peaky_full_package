/**
 * Regulatory Compliance Module
 * 
 * This module provides regulatory-compliant data handling features including:
 * - PII redaction in error logs
 * - Right-to-erasure workflows
 * - Zero-knowledge receipts
 * - Secure audit trails
 */

import { PIIRedactor } from './pii-redaction';
import { RightToErasure } from './right-to-erasure';
import { ZeroKnowledgeReceipts } from './zero-knowledge-receipts';
import { SecureAuditTrail } from './secure-audit-trail';
import { DPIA } from './dpia';

/**
 * Configuration options for regulatory compliance
 */
export interface ComplianceConfig {
  /** PII redaction configuration */
  piiRedaction: {
    /** Patterns to detect PII */
    patterns: RegExp[];
    /** Redaction method (e.g., 'hash', 'mask', 'remove') */
    method: 'hash' | 'mask' | 'remove';
    /** Salt for hashing (if method is 'hash') */
    salt?: string;
  };
  /** Right to erasure configuration */
  rightToErasure: {
    /** Retention period in days */
    retentionPeriod: number;
    /** Proof of deletion method */
    proofMethod: 'merkle' | 'zkp';
  };
  /** Zero-knowledge receipts configuration */
  zkReceipts: {
    /** Circuit configuration */
    circuit: {
      /** Maximum number of attributes */
      maxAttributes: number;
      /** Attribute types */
      attributeTypes: string[];
    };
    /** Verification key */
    verificationKey: string;
  };
  /** Secure audit trail configuration */
  auditTrail: {
    /** Encryption parameters */
    encryption: {
      /** Public key for SEAL */
      publicKey: string;
      /** Security level */
      securityLevel: number;
    };
    /** Retention period in days */
    retentionPeriod: number;
  };
}

/**
 * Regulatory Compliance class
 */
export class RegulatoryCompliance {
  private piiRedactor: PIIRedactor;
  private rightToErasure: RightToErasure;
  private zkReceipts: ZeroKnowledgeReceipts;
  private auditTrail: SecureAuditTrail;
  private dpia: DPIA;
  private config: ComplianceConfig;

  /**
   * Initialize the regulatory compliance module
   * 
   * @param config Configuration options
   */
  constructor(config: ComplianceConfig) {
    this.config = config;
    this.piiRedactor = new PIIRedactor(config.piiRedaction);
    this.rightToErasure = new RightToErasure(config.rightToErasure);
    this.zkReceipts = new ZeroKnowledgeReceipts(config.zkReceipts);
    this.auditTrail = new SecureAuditTrail(config.auditTrail);
    this.dpia = new DPIA();
  }

  /**
   * Redact PII from error logs
   * 
   * @param log Log message to redact
   * @returns Redacted log message
   */
  redactPII(log: string): string {
    return this.piiRedactor.redact(log);
  }

  /**
   * Process a right-to-erasure request
   * 
   * @param userId User ID to erase
   * @returns Promise that resolves with proof of deletion
   */
  async processErasureRequest(userId: string): Promise<string> {
    return this.rightToErasure.processRequest(userId);
  }

  /**
   * Generate a zero-knowledge receipt
   * 
   * @param attributes Attributes to include in receipt
   * @returns Promise that resolves with the receipt
   */
  async generateReceipt(attributes: Record<string, any>): Promise<string> {
    return this.zkReceipts.generate(attributes);
  }

  /**
   * Add an entry to the secure audit trail
   * 
   * @param entry Audit trail entry
   * @returns Promise that resolves with the encrypted entry
   */
  async addAuditEntry(entry: any): Promise<string> {
    return this.auditTrail.addEntry(entry);
  }

  /**
   * Perform a Data Protection Impact Assessment
   * 
   * @param operation Operation to assess
   * @returns Promise that resolves with the assessment results
   */
  async performDPIA(operation: string): Promise<any> {
    return this.dpia.assess(operation);
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    this.piiRedactor.cleanup();
    this.rightToErasure.cleanup();
    this.zkReceipts.cleanup();
    this.auditTrail.cleanup();
  }
} 