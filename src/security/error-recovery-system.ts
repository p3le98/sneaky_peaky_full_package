import { SecureStorage } from '../crypto/secure-storage';

export interface SecurityError {
  userId: string;
  type: string;
  details: Record<string, any>;
  timestamp: Date;
}

export interface RecoveryResult {
  success: boolean;
  message?: string;
  error?: string;
  retryAfter?: Date;
}

export interface RecoveryAttempt {
  count: number;
  lastAttempt: Date;
  lockedUntil: Date;
}

export class ErrorRecoverySystem {
  private static readonly MAX_RECOVERY_ATTEMPTS = 3;
  private static readonly RECOVERY_TIMEOUT = 24 * 60 * 60 * 1000; // 24 hours
  private static readonly RECOVERY_METHODS: RecoveryMethod[] = [
    {
      name: 'password_reset',
      priority: 1,
      handler: async (error: SecurityError, storage: SecureStorage): Promise<RecoveryResult> => {
        try {
          // Generate a secure reset token
          const resetToken = await this.generateSecureResetToken(error.userId);
          
          // Store the reset token with metadata
          await storage.store(`password_reset_${error.userId}`, {
            token: resetToken,
            expiresAt: new Date(Date.now() + 3600000), // 1 hour
            attempts: 0
          });
          
          // In a real implementation, send reset instructions via secure channel
          console.log(`Password reset instructions sent to user ${error.userId}`);
          
          return {
            success: true,
            message: 'Password reset instructions sent successfully'
          };
        } catch (error) {
          return {
            success: false,
            error: 'Failed to process password reset request'
          };
        }
      }
    },
    {
      name: 'mfa_reset',
      priority: 2,
      handler: async (error: SecurityError, storage: SecureStorage): Promise<RecoveryResult> => {
        try {
          // Reset MFA settings for the user
          await storage.remove(`mfa_${error.userId}`);
          await storage.remove(`mfa_locations_${error.userId}`);
          
          return {
            success: true,
            message: 'MFA settings reset successfully'
          };
        } catch (error) {
          return {
            success: false,
            error: 'Failed to reset MFA settings'
          };
        }
      }
    }
  ];

  private secureStorage: SecureStorage;
  private recoveryAttempts: Map<string, RecoveryAttempt>;

  constructor(secureStorage: SecureStorage) {
    this.secureStorage = secureStorage;
    this.recoveryAttempts = new Map();
  }

  /**
   * Attempt to recover from a security error
   */
  async attemptRecovery(error: SecurityError): Promise<RecoveryResult> {
    // Check if we've exceeded recovery attempts
    const attempts = this.recoveryAttempts.get(error.userId) || {
      count: 0,
      lastAttempt: new Date(0),
      lockedUntil: new Date(0)
    };

    // Check if account is locked
    if (attempts.lockedUntil > new Date()) {
      return {
        success: false,
        error: 'Account locked due to too many recovery attempts',
        retryAfter: attempts.lockedUntil
      };
    }

    // Check if we've exceeded max attempts
    if (attempts.count >= ErrorRecoverySystem.MAX_RECOVERY_ATTEMPTS) {
      // Lock the account
      const lockedUntil = new Date(Date.now() + ErrorRecoverySystem.RECOVERY_TIMEOUT);
      this.recoveryAttempts.set(error.userId, {
        ...attempts,
        lockedUntil
      });

      return {
        success: false,
        error: 'Maximum recovery attempts exceeded',
        retryAfter: lockedUntil
      };
    }

    // Try recovery methods in order of priority
    for (const method of ErrorRecoverySystem.RECOVERY_METHODS) {
      try {
        const result = await method.handler(error, this.secureStorage);
        
        if (result.success) {
          // Reset recovery attempts on success
          this.recoveryAttempts.delete(error.userId);
          return result;
        }
      } catch (error) {
        console.error(`Recovery method ${method.name} failed:`, error);
      }
    }

    // Increment recovery attempts
    this.recoveryAttempts.set(error.userId, {
      count: attempts.count + 1,
      lastAttempt: new Date(),
      lockedUntil: new Date(0)
    });

    return {
      success: false,
      error: 'All recovery methods failed',
      retryAfter: new Date(Date.now() + 300000) // 5 minutes
    };
  }

  /**
   * Reset recovery attempts for a user
   */
  async resetRecoveryAttempts(userId: string): Promise<void> {
    this.recoveryAttempts.delete(userId);
  }

  /**
   * Get recovery status for a user
   */
  async getRecoveryStatus(userId: string): Promise<{
    attemptsRemaining: number;
    isLocked: boolean;
    lockedUntil: Date | null;
  }> {
    const attempts = this.recoveryAttempts.get(userId);
    if (!attempts) {
      return {
        attemptsRemaining: ErrorRecoverySystem.MAX_RECOVERY_ATTEMPTS,
        isLocked: false,
        lockedUntil: null
      };
    }

    return {
      attemptsRemaining: ErrorRecoverySystem.MAX_RECOVERY_ATTEMPTS - attempts.count,
      isLocked: attempts.lockedUntil > new Date(),
      lockedUntil: attempts.lockedUntil > new Date() ? attempts.lockedUntil : null
    };
  }

  /**
   * Generate a secure reset token
   */
  private async generateSecureResetToken(userId: string): Promise<string> {
    const tokenBytes = new Uint8Array(32);
    crypto.getRandomValues(tokenBytes);
    
    // Hash the token with user-specific salt
    const salt = await this.getUserSalt(userId);
    const tokenHash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(tokenBytes.toString() + salt)
    );
    
    return btoa(String.fromCharCode(...new Uint8Array(tokenHash)));
  }

  /**
   * Get user-specific salt for token generation
   */
  private async getUserSalt(userId: string): Promise<string> {
    const saltBytes = new Uint8Array(16);
    crypto.getRandomValues(saltBytes);
    return btoa(String.fromCharCode(...saltBytes));
  }
}

interface RecoveryMethod {
  name: string;
  priority: number;
  handler: (error: SecurityError, storage: SecureStorage) => Promise<RecoveryResult>;
} 