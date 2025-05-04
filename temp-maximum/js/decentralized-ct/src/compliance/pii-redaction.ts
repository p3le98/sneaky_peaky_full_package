/**
 * PII Redaction Module
 * 
 * This module provides functionality to detect and redact Personally Identifiable
 * Information (PII) from chat messages, error logs and other text data.
 */

import { createHash } from 'crypto';

/**
 * Configuration options for PII redaction
 */
export interface PIIRedactionConfig {
  /** Patterns to detect PII */
  patterns: RegExp[];
  /** Redaction method */
  method: 'hash' | 'mask' | 'remove';
  /** Salt for hashing (if method is 'hash') */
  salt?: string;
}

/**
 * PII Redactor class
 */
export class PIIRedactor {
  private config: PIIRedactionConfig;
  private defaultPatterns: RegExp[] = [
    // Phone numbers (international format)
    /\+?[\d\s-]{10,}/g,
    // Social Security Numbers (US)
    /\d{3}[-.]?\d{2}[-.]?\d{4}/g,
    // Credit card numbers
    /\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}/g,
    // IP addresses
    /\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/g,
    // MAC addresses
    /([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})/g,
    // User IDs and handles
    /@[\w\d_-]+/g,
    // Location data
    /\b\d+\.\d+,\s*-?\d+\.\d+\b/g,
    // Device identifiers
    /\b[\da-fA-F]{8}-[\da-fA-F]{4}-[\da-fA-F]{4}-[\da-fA-F]{4}-[\da-fA-F]{12}\b/g
  ];

  /**
   * Initialize the PII redactor
   * 
   * @param config Configuration options
   */
  constructor(config: PIIRedactionConfig) {
    this.config = {
      ...config,
      patterns: [...this.defaultPatterns, ...config.patterns],
    };
  }

  /**
   * Redact PII from text
   * 
   * @param text Text to redact
   * @returns Redacted text
   */
  redact(text: string): string {
    let result = text;

    for (const pattern of this.config.patterns) {
      result = result.replace(pattern, (match) => {
        switch (this.config.method) {
          case 'hash':
            return this.hashPII(match);
          case 'mask':
            return this.maskPII(match);
          case 'remove':
            return '[REDACTED]';
          default:
            return match;
        }
      });
    }

    return result;
  }

  /**
   * Hash PII using SHA-256
   * 
   * @param pii PII to hash
   * @returns Hashed PII
   */
  private hashPII(pii: string): string {
    const hash = createHash('sha256');
    if (this.config.salt) {
      hash.update(this.config.salt);
    }
    hash.update(pii);
    return `[HASHED:${hash.digest('hex')}]`;
  }

  /**
   * Mask PII by replacing characters with asterisks
   * 
   * @param pii PII to mask
   * @returns Masked PII
   */
  private maskPII(pii: string): string {
    if (pii.length <= 4) {
      return '*'.repeat(pii.length);
    }
    return pii.substring(0, 2) + '*'.repeat(pii.length - 4) + pii.substring(pii.length - 2);
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    // Nothing to clean up
  }
} 