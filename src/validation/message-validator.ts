import { SecurityLevel } from '../core/security-levels';

export interface ValidationResult {
  valid: boolean;
  reason?: string;
  warnings?: string[];
}

export interface ValidationConfig {
  maxMessageLength: number;
  disallowedPatterns: RegExp[];
  requiredPatterns?: RegExp[];
  validateLinks: boolean;
  blockExternalContent: boolean;
  contentSecurityLevel: SecurityLevel;
}

export class MessageValidator {
  private config: ValidationConfig = {
    maxMessageLength: 10000, // Default max length
    disallowedPatterns: [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, // Block script tags
      /javascript:/gi, // Block javascript: URLs
      /data:text\/html/gi, // Block data:text/html URIs
    ],
    validateLinks: true,
    blockExternalContent: true,
    contentSecurityLevel: SecurityLevel.ENHANCED
  };

  constructor(config?: Partial<ValidationConfig>) {
    if (config) {
      this.config = { ...this.config, ...config };
    }
  }

  /**
   * Validates a message content against security and format rules
   * @param content The message content to validate
   * @returns Validation result with valid flag and reason if invalid
   */
  validateMessage(content: string): ValidationResult {
    const warnings: string[] = [];

    // Check for empty content
    if (!content || content.trim() === '') {
      return {
        valid: false,
        reason: 'Message content cannot be empty'
      };
    }

    // Check message length
    if (content.length > this.config.maxMessageLength) {
      return {
        valid: false,
        reason: `Message exceeds maximum length of ${this.config.maxMessageLength} characters`
      };
    }

    // Check for disallowed patterns
    for (const pattern of this.config.disallowedPatterns) {
      if (pattern.test(content)) {
        return {
          valid: false,
          reason: 'Message contains disallowed content pattern'
        };
      }
    }

    // Check for required patterns if specified
    if (this.config.requiredPatterns) {
      for (const pattern of this.config.requiredPatterns) {
        if (!pattern.test(content)) {
          return {
            valid: false,
            reason: 'Message is missing required content pattern'
          };
        }
      }
    }

    // Validate links if enabled
    if (this.config.validateLinks) {
      const links = this.extractLinks(content);
      for (const link of links) {
        if (!this.isValidLink(link)) {
          return {
            valid: false,
            reason: `Message contains invalid or potentially unsafe link: ${link}`
          };
        }

        // Add warning for external links if blockExternalContent is true
        if (this.config.blockExternalContent && this.isExternalLink(link)) {
          warnings.push(`Message contains external link that may be blocked: ${link}`);
        }
      }
    }

    // If we made it here, the message is valid
    return {
      valid: true,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * Extracts URLs from message content
   * @param content Message content
   * @returns Array of extracted URLs
   */
  private extractLinks(content: string): string[] {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const matches = content.match(urlRegex);
    return matches || [];
  }

  /**
   * Validates a link against security rules
   * @param url The URL to validate
   * @returns Boolean indicating if URL is valid and safe
   */
  private isValidLink(url: string): boolean {
    try {
      // Parse the URL
      const parsedUrl = new URL(url);
      
      // Block specific protocols
      const blockedProtocols = ['javascript:', 'data:', 'vbscript:', 'file:'];
      if (blockedProtocols.some(protocol => parsedUrl.protocol.toLowerCase().startsWith(protocol))) {
        return false;
      }
      
      // Additional validation for maximum security level
      if (this.config.contentSecurityLevel === SecurityLevel.MAXIMUM) {
        // In maximum security, only allow specific domains or protocols
        const allowedDomains = ['.onion', 'localhost'];
        const allowedProtocols = ['https:'];
        
        if (!allowedProtocols.includes(parsedUrl.protocol.toLowerCase()) && 
            !allowedDomains.some(domain => parsedUrl.hostname.endsWith(domain))) {
          return false;
        }
      }
      
      return true;
    } catch (error) {
      // Invalid URL format
      return false;
    }
  }

  /**
   * Determines if a link points to an external resource
   * @param url The URL to check
   * @returns Boolean indicating if URL is external
   */
  private isExternalLink(url: string): boolean {
    try {
      // Consider .onion domains as internal
      const parsedUrl = new URL(url);
      if (parsedUrl.hostname.endsWith('.onion')) {
        return false;
      }
      
      // Consider localhost as internal
      if (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1') {
        return false;
      }
      
      return true;
    } catch (error) {
      // Invalid URL format, consider external to be safe
      return true;
    }
  }

  /**
   * Updates the validator configuration
   * @param config New configuration options
   */
  updateConfig(config: Partial<ValidationConfig>): void {
    this.config = { ...this.config, ...config };
  }
} 