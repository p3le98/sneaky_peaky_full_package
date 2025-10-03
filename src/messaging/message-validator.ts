import { Message, MessageMetadata } from './message-types';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { MessageValidator as CoreValidator } from '../validation/message-validator';

/**
 * Extended validation result with metadata analysis
 */
export interface ExtendedValidationResult {
  valid: boolean;
  reason?: string;
  warnings?: string[];
  metadataValid: boolean;
  metadataWarnings?: string[];
  securityLevel: SecurityLevel;
}

/**
 * Message validator for validating both message content and metadata
 */
export class MessageValidator {
  constructor(
    private coreValidator: CoreValidator,
    private maxMessageAge: number = 7 * 24 * 60 * 60 * 1000 // 7 days
  ) {}
  
  /**
   * Validates a complete message including content and metadata
   * @param message The message to validate
   * @returns Extended validation result
   */
  validateMessage(message: Message): ExtendedValidationResult {
    // First validate the content using the core validator
    const contentValidation = this.coreValidator.validateMessage(message.content);
    
    // Then validate the metadata
    const metadataValidation = this.validateMetadata(message.metadata, message.securityLevel);
    
    return {
      valid: contentValidation.valid && metadataValidation.valid,
      reason: contentValidation.valid ? metadataValidation.reason : contentValidation.reason,
      warnings: [...(contentValidation.warnings || []), ...(metadataValidation.warnings || [])],
      metadataValid: metadataValidation.valid,
      metadataWarnings: metadataValidation.warnings,
      securityLevel: message.securityLevel
    };
  }
  
  /**
   * Validates message metadata against security policy
   * @param metadata The metadata to validate
   * @param securityLevel The security level context
   * @returns Validation result for metadata
   */
  validateMetadata(
    metadata?: MessageMetadata,
    securityLevel: SecurityLevel = SecurityLevel.STANDARD
  ): { valid: boolean; reason?: string; warnings?: string[] } {
    const warnings: string[] = [];
    
    // If no metadata, it's valid but with a warning
    if (!metadata) {
      return {
        valid: true,
        warnings: ['Message lacks metadata for tracking and security features']
      };
    }
    
    // Check for expired messages
    if (metadata.expiresAt && metadata.expiresAt < Date.now()) {
      return {
        valid: false,
        reason: 'Message has expired'
      };
    }
    
    // Check for very old messages (potentially replay attacks)
    if (metadata.timestamp && Date.now() - metadata.timestamp > this.maxMessageAge) {
      warnings.push('Message is very old, potential replay attack');
    }
    
    // Apply rules based on security level
    if (securityLevel === SecurityLevel.MAXIMUM) {
      // For maximum security, verify required security flags
      if (!metadata.securityFlags) {
        warnings.push('Maximum security message missing security flags');
      } else {
        if (!metadata.securityFlags.ephemeral) {
          warnings.push('Maximum security message should be ephemeral');
        }
        
        if (!metadata.securityFlags.forwardingDisabled) {
          warnings.push('Maximum security message should disable forwarding');
        }
      }
      
      // Max security messages should have short TTL
      if (!metadata.ttl || metadata.ttl > 24 * 60 * 60 * 1000) {
        warnings.push('Maximum security message has long TTL');
      }
    }
    
    // Check for potentially malicious application data
    if (metadata.applicationData) {
      const jsonStr = JSON.stringify(metadata.applicationData);
      if (jsonStr.length > 10000) {
        warnings.push('Message contains unusually large application data');
      }
      
      // Check for potentially dangerous patterns in application data
      const dangerousPatterns = [
        /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
        /javascript:/gi,
        /data:text\/html/gi
      ];
      
      for (const pattern of dangerousPatterns) {
        if (pattern.test(jsonStr)) {
          return {
            valid: false,
            reason: 'Message contains potentially malicious application data'
          };
        }
      }
    }
    
    // Return result
    return {
      valid: true,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }
  
  /**
   * Validates a message against timing attacks
   * Checks if the message timestamp is within acceptable bounds
   * @param timestamp The message timestamp
   * @param maxSkew Maximum allowed time skew in milliseconds
   * @returns True if timestamp is valid
   */
  validateTimestamp(timestamp: number, maxSkew: number = 5 * 60 * 1000): boolean {
    const now = Date.now();
    const minTime = now - maxSkew;
    const maxTime = now + maxSkew;
    
    return timestamp >= minTime && timestamp <= maxTime;
  }
  
  /**
   * Updates the validator configuration
   * @param config Configuration to update
   */
  updateConfig(config: { maxMessageAge?: number }): void {
    if (config.maxMessageAge !== undefined) {
      this.maxMessageAge = config.maxMessageAge;
    }
  }
} 