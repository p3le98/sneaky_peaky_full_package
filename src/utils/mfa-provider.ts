import { authenticator } from 'otplib';
import { createHash } from 'crypto';

interface MFAOptions {
  issuer: string;
  algorithm?: string;
  digits?: number;
  period?: number;
}

export class MFAProvider {
  private readonly issuer: string;
  private readonly algorithm: string;
  private readonly digits: number;
  private readonly period: number;
  private readonly secrets: Map<string, string>;

  constructor(options: MFAOptions) {
    this.issuer = options.issuer;
    this.algorithm = options.algorithm || 'SHA1';
    this.digits = options.digits || 6;
    this.period = options.period || 30;
    this.secrets = new Map();

    // Configure OTP library
    authenticator.options = {
      algorithm: this.algorithm,
      digits: this.digits,
      period: this.period
    };
  }

  /**
   * Generate a new MFA secret for a user
   */
  async generateSecret(userId: string): Promise<{ secret: string; uri: string }> {
    const secret = authenticator.generateSecret();
    const uri = authenticator.keyuri(userId, this.issuer, secret);
    
    // Store secret with privacy-preserving hash
    const hashedUserId = this.hashUserId(userId);
    this.secrets.set(hashedUserId, secret);

    return { secret, uri };
  }

  /**
   * Verify an MFA code
   */
  async verifyCode(code: string, userId: string): Promise<boolean> {
    const hashedUserId = this.hashUserId(userId);
    const secret = this.secrets.get(hashedUserId);
    
    if (!secret) {
      return false;
    }

    return authenticator.verify({ token: code, secret });
  }

  /**
   * Remove MFA for a user
   */
  async removeMFA(userId: string): Promise<void> {
    const hashedUserId = this.hashUserId(userId);
    this.secrets.delete(hashedUserId);
  }

  /**
   * Check if a user has MFA enabled
   */
  async hasMFA(userId: string): Promise<boolean> {
    const hashedUserId = this.hashUserId(userId);
    return this.secrets.has(hashedUserId);
  }

  /**
   * Hash user ID for privacy
   */
  private hashUserId(userId: string): string {
    return createHash('sha256')
      .update(userId)
      .digest('hex');
  }
} 