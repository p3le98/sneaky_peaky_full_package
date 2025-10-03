/**
 * @file security-config-validator.ts
 * @description Validates security configuration changes to prevent unsafe modifications
 */

import { SecurityLevel } from '../routing/smart-routing-manager';
import { MetadataProtectionOptions } from './metadata-protection';

export class SecurityConfigValidator {
  private readonly minimumSecurityLevel: SecurityLevel = SecurityLevel.STANDARD;
  private readonly requiredProtections: (keyof MetadataProtectionOptions)[] = [
    'encryptTimestamps',
    'encryptParticipants',
    'timingProtection',
    'patternProtection'
  ];
  
  /**
   * Validate security level change
   */
  validateSecurityLevelChange(
    currentLevel: SecurityLevel,
    newLevel: SecurityLevel
  ): { valid: boolean; reason?: string } {
    // Prevent downgrading below minimum security level
    if (newLevel < this.minimumSecurityLevel) {
      return {
        valid: false,
        reason: `Cannot downgrade security below ${SecurityLevel[this.minimumSecurityLevel] || 'STANDARD'}`
      };
    }
    
    // Prevent downgrading from maximum security
    if (currentLevel === SecurityLevel.MAXIMUM && newLevel < SecurityLevel.MAXIMUM) {
      return {
        valid: false,
        reason: 'Cannot downgrade from maximum security level'
      };
    }
    
    return { valid: true };
  }
  
  /**
   * Validate protection options
   */
  validateProtectionOptions(
    currentOptions: MetadataProtectionOptions,
    newOptions: Partial<MetadataProtectionOptions>,
    securityLevel: SecurityLevel
  ): { valid: boolean; reason?: string } {
    // Check required protections
    for (const protection of this.requiredProtections) {
      if (currentOptions[protection] && !newOptions[protection]) {
        return {
          valid: false,
          reason: `Cannot disable required protection: ${protection}`
        };
      }
    }
    
    // Validate minimum padded size
    if (newOptions.minimumPaddedSize !== undefined) {
      const minSize = this.getMinimumPaddedSize(securityLevel);
      if (newOptions.minimumPaddedSize < minSize) {
        return {
          valid: false,
          reason: `Minimum padded size cannot be less than ${minSize} bytes`
        };
      }
    }
    
    // Validate normalization interval
    if (newOptions.normalizeInterval !== undefined) {
      const minInterval = this.getMinimumNormalizeInterval(securityLevel);
      if (newOptions.normalizeInterval < minInterval) {
        return {
          valid: false,
          reason: `Normalization interval cannot be less than ${minInterval}ms`
        };
      }
    }
    
    return { valid: true };
  }
  
  /**
   * Get minimum padded size based on security level
   */
  private getMinimumPaddedSize(securityLevel: SecurityLevel): number {
    switch (securityLevel) {
      case SecurityLevel.MAXIMUM:
        return 4096;
      case SecurityLevel.HIGH:
        return 2048;
      case SecurityLevel.STANDARD:
        return 1024;
      default:
        return 512;
    }
  }
  
  /**
   * Get minimum normalization interval based on security level
   */
  private getMinimumNormalizeInterval(securityLevel: SecurityLevel): number {
    switch (securityLevel) {
      case SecurityLevel.MAXIMUM:
        return 60000; // 1 minute
      case SecurityLevel.HIGH:
        return 120000; // 2 minutes
      case SecurityLevel.STANDARD:
        return 300000; // 5 minutes
      default:
        return 600000; // 10 minutes
    }
  }
} 