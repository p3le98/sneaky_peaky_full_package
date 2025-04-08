/**
 * @fileoverview Legal Compliance Engine
 * 
 * Security Controls:
 * - NIST 800-53 AC-20: Use of External Information Systems
 * - NIST 800-53 SC-7: Boundary Protection
 * - NIST 800-53 SC-8: Transmission Confidentiality
 */

import { ThresholdCrypto } from '../crypto/threshold-crypto';
import { GeoFence, Region } from '../geo/geo-fence';

/**
 * @enum ExportControl
 * @description Export control regulations
 */
export enum ExportControl {
  EAR = 'EAR',    // Export Administration Regulations
  ITAR = 'ITAR'   // International Traffic in Arms Regulations
}

/**
 * @interface ComplianceRule
 * @description Legal compliance rule definition
 */
interface ComplianceRule {
  country: string;
  regulation: ExportControl;
  restriction: string;
  maxKeySize: number;
}

/**
 * @class LegalComplianceEngine
 * @description Implements automated legal compliance checks
 */
export class LegalComplianceEngine {
  private geoFence: GeoFence;
  private thresholdCrypto: ThresholdCrypto;
  private canarySigners: string[];
  private complianceRules: Map<string, ComplianceRule[]>;

  constructor() {
    this.geoFence = new GeoFence();
    this.thresholdCrypto = new ThresholdCrypto();
    this.canarySigners = [];
    this.complianceRules = this.initializeRules();
  }

  /**
   * Initialize compliance rules
   */
  private initializeRules(): Map<string, ComplianceRule[]> {
    return new Map([
      ['SY', [{  // Syria
        country: 'SY',
        regulation: ExportControl.EAR,
        restriction: '742.15',
        maxKeySize: 128  // AES-128 only
      }]],
      ['IR', [{  // Iran
        country: 'IR',
        regulation: ExportControl.EAR,
        restriction: '742.15',
        maxKeySize: 128
      }]],
      ['CU', [{  // Cuba
        country: 'CU',
        regulation: ExportControl.EAR,
        restriction: '742.15',
        maxKeySize: 128
      }]]
    ]);
  }

  /**
   * Check if encryption strength is allowed in region
   */
  async checkEncryptionStrength(keySize: number): Promise<boolean> {
    const region = await this.geoFence.getCurrentRegion();
    const rules = this.complianceRules.get(region) || [];
    
    for (const rule of rules) {
      if (keySize > rule.maxKeySize) {
        return false;
      }
    }
    
    return true;
  }

  /**
   * Update warrant canary
   */
  async updateWarrantCanary(message: string): Promise<void> {
    // Generate threshold signature
    const signature = await this.thresholdCrypto.sign(message);
    
    // Propagate to all signers
    for (const signer of this.canarySigners) {
      await this.propagateCanary(signer, message, signature);
    }
  }

  /**
   * Propagate canary to signer
   */
  private async propagateCanary(
    signer: string,
    message: string,
    signature: string
  ): Promise<void> {
    // Implementation details omitted
    // Would use secure channel to propagate canary
  }

  /**
   * Verify warrant canary
   */
  async verifyWarrantCanary(message: string, signature: string): Promise<boolean> {
    return this.thresholdCrypto.verify(message, signature);
  }

  /**
   * Check export control compliance
   */
  async checkExportControl(
    algorithm: string,
    keySize: number
  ): Promise<boolean> {
    const region = await this.geoFence.getCurrentRegion();
    const rules = this.complianceRules.get(region) || [];
    
    for (const rule of rules) {
      if (keySize > rule.maxKeySize) {
        console.warn(
          `Export control violation: ${algorithm}-${keySize} not allowed in ${region} ` +
          `(${rule.regulation} ${rule.restriction})`
        );
        return false;
      }
    }
    
    return true;
  }

  /**
   * Enforce compliance rules
   */
  async enforceCompliance(
    algorithm: string,
    keySize: number
  ): Promise<number> {
    const region = await this.geoFence.getCurrentRegion();
    const rules = this.complianceRules.get(region) || [];
    
    // Find most restrictive rule
    let maxAllowedKeySize = keySize;
    for (const rule of rules) {
      if (rule.maxKeySize < maxAllowedKeySize) {
        maxAllowedKeySize = rule.maxKeySize;
      }
    }
    
    return maxAllowedKeySize;
  }
} 