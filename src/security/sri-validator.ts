/**
 * @fileoverview Subresource Integrity (SRI) Validator
 * 
 * Implements SRI validation for external resources to ensure they haven't been tampered with.
 * This module supports different security tiers with appropriate hash algorithms.
 * 
 * Security Controls:
 * - NIST 800-53 SC-8: Transmission Confidentiality and Integrity
 * - NIST 800-53 SI-7: Software, Firmware, and Information Integrity
 */

import { createHash } from 'crypto';
import * as ssri from 'ssri'; // Reuse existing library from dependencies

/**
 * SRI options for different security tiers
 */
export type SRITier = 'essential' | 'enhanced' | 'maximum';

export interface SRIOptions {
  algorithms: string[];
  strictMode: boolean;
  reportViolations: boolean;
}

/**
 * Tier-specific options for SRI validation
 */
const SRI_TIER_OPTIONS: Record<SRITier, SRIOptions> = {
  essential: {
    algorithms: ['sha256'],
    strictMode: false,
    reportViolations: false
  },
  enhanced: {
    algorithms: ['sha384'],
    strictMode: true,
    reportViolations: true
  },
  maximum: {
    algorithms: ['sha512'],
    strictMode: true,
    reportViolations: true
  }
};

/**
 * Interface for SRI violation reports
 */
export interface SRIViolation {
  resource: string;
  expectedIntegrity: string;
  actualIntegrity: string;
  timestamp: number;
}

/**
 * SRI Validator class
 */
export class SRIValidator {
  private tier: SRITier;
  private options: SRIOptions;
  private violations: SRIViolation[] = [];
  private reportEndpoint?: string;

  /**
   * Creates a new SRI validator
   * @param tier - Security tier to use
   * @param reportEndpoint - Optional endpoint for reporting violations
   */
  constructor(tier: SRITier = 'essential', reportEndpoint?: string) {
    this.tier = tier;
    this.options = SRI_TIER_OPTIONS[tier];
    this.reportEndpoint = reportEndpoint;
  }

  /**
   * Set the security tier
   * @param tier - Security tier to use
   */
  setTier(tier: SRITier): void {
    this.tier = tier;
    this.options = SRI_TIER_OPTIONS[tier];
  }

  /**
   * Generate SRI hash for a resource
   * @param content - Resource content
   * @returns SRI integrity string
   */
  generateIntegrityHash(content: string | Buffer): string {
    return ssri.fromData(content, {
      algorithms: this.options.algorithms
    }).toString();
  }

  /**
   * Validate the integrity of a resource
   * @param content - Resource content
   * @param expectedIntegrity - Expected SRI integrity string
   * @param resourceUrl - URL of the resource (for reporting)
   * @returns true if valid, false otherwise
   */
  validateIntegrity(content: string | Buffer, expectedIntegrity: string, resourceUrl?: string): boolean {
    try {
      const integrity = ssri.parse(expectedIntegrity);
      const valid = ssri.checkData(content, integrity);
      
      if (!valid && this.options.reportViolations && resourceUrl) {
        const actualIntegrity = this.generateIntegrityHash(content);
        this.recordViolation({
          resource: resourceUrl,
          expectedIntegrity,
          actualIntegrity,
          timestamp: Date.now()
        });
      }
      
      return valid;
    } catch (error) {
      console.error('SRI validation error:', error);
      return false;
    }
  }

  /**
   * Record an SRI violation
   * @param violation - Violation details
   */
  private recordViolation(violation: SRIViolation): void {
    this.violations.push(violation);
    
    if (this.reportEndpoint) {
      this.reportViolation(violation).catch(err => {
        console.error('Failed to report SRI violation:', err);
      });
    }
  }

  /**
   * Report an SRI violation to the configured endpoint
   * @param violation - Violation details
   */
  private async reportViolation(violation: SRIViolation): Promise<void> {
    if (!this.reportEndpoint) return;
    
    try {
      const response = await fetch(this.reportEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(violation)
      });
      
      if (!response.ok) {
        throw new Error(`Failed to report violation: ${response.status}`);
      }
    } catch (error) {
      console.error('Error reporting SRI violation:', error);
      throw error;
    }
  }

  /**
   * Get recent SRI violations
   * @returns Array of recorded violations
   */
  getViolations(): SRIViolation[] {
    return [...this.violations];
  }

  /**
   * Clear recorded violations
   */
  clearViolations(): void {
    this.violations = [];
  }
} 