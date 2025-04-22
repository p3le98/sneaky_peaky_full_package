/**
 * Security tier levels for the application
 * Used across various security modules to configure protection levels
 */
export type SecurityTier = 'essential' | 'enhanced' | 'maximum';

/**
 * Security options interface
 * Common security options used across the application
 */
export interface SecurityOptions {
  encryption: boolean;
  metadataProtection: boolean;
  memoryProtection: boolean;
}

/**
 * Security configuration based on security tier
 */
export const securityConfig: Record<SecurityTier, SecurityOptions> = {
  essential: {
    encryption: true,
    metadataProtection: true,
    memoryProtection: false
  },
  enhanced: {
    encryption: true,
    metadataProtection: true,
    memoryProtection: true
  },
  maximum: {
    encryption: true,
    metadataProtection: true,
    memoryProtection: true
  }
}; 