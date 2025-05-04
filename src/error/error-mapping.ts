/**
 * @fileoverview User-Friendly Error Handling
 * 
 * Maps technical errors to user-friendly messages.
 * 
 * Security Controls:
 * - NIST 800-53 SI-11: Error Handling
 */

/**
 * @enum ErrorSeverity
 * @description Severity levels for errors
 */
export enum ErrorSeverity {
  INFO = 'info',           // Information only, not an error
  WARNING = 'warning',     // Warning, not critical
  ERROR = 'error',         // Error, functionality affected
  CRITICAL = 'critical'    // Critical error, security impacted
}

/**
 * @enum RecoveryAction
 * @description Possible recovery actions for errors
 */
export enum RecoveryAction {
  NONE = 'none',                 // No recovery action possible
  RETRY = 'retry',               // Retry the operation
  REGENERATE = 'regenerate',     // Regenerate keys or credentials
  RECONFIGURE = 'reconfigure',   // Reconfigure the application
  RESTART = 'restart',           // Restart the application
  CONTACT_SUPPORT = 'contact',   // Contact support
  BACKUP_RESTORE = 'backup',     // Restore from backup
  RECOVERY_TOKEN = 'token',      // Use recovery token
  SHARD_RECOVERY = 'shards'      // Use key shards for recovery
}

/**
 * @interface ErrorInfo
 * @description User-friendly error information
 */
export interface ErrorInfo {
  userMessage: string;
  severity: ErrorSeverity;
  recovery: RecoveryAction;
  details?: string;
}

/**
 * Maps error codes to user-friendly error information
 */
export const ERROR_MAP: Record<string, ErrorInfo> = {
  // Connection errors
  'ERR_STREAM_RESET': {
    userMessage: 'Connection interrupted. Please try again.',
    severity: ErrorSeverity.WARNING,
    recovery: RecoveryAction.RETRY
  },
  'ERR_CONNECTION_TIMEOUT': {
    userMessage: 'Connection timed out. Please check your network.',
    severity: ErrorSeverity.WARNING,
    recovery: RecoveryAction.RETRY
  },
  'ERR_CONNECTION_REFUSED': {
    userMessage: 'Could not connect to the server. Please try again later.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.RETRY
  },
  
  // Cryptographic errors
  'ERR_KEY_MISMATCH': {
    userMessage: 'Security keys out of sync. Regenerating...',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.REGENERATE
  },
  'ERR_ENCRYPTION_FAILED': {
    userMessage: 'Could not encrypt your message. Please try again.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.RETRY
  },
  'ERR_DECRYPTION_FAILED': {
    userMessage: 'Could not decrypt the message. It may be corrupted.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.NONE
  },
  'ERR_SIGNATURE_INVALID': {
    userMessage: 'Message signature is invalid. The sender may be impersonated.',
    severity: ErrorSeverity.CRITICAL,
    recovery: RecoveryAction.NONE
  },
  
  // Key management errors
  'ERR_KEY_GENERATION_FAILED': {
    userMessage: 'Could not generate security keys. Please check your device settings.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.RECONFIGURE
  },
  'ERR_KEY_STORAGE_FAILED': {
    userMessage: 'Could not store security keys. Please check your device storage.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.RECONFIGURE
  },
  'ERR_KEY_RETRIEVAL_FAILED': {
    userMessage: 'Could not retrieve security keys. Your session may have expired.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.REGENERATE
  },
  
  // Permission errors
  'ERR_PERMISSION_DENIED': {
    userMessage: 'Permission denied. Please check your app permissions.',
    severity: ErrorSeverity.WARNING,
    recovery: RecoveryAction.RECONFIGURE
  },
  'ERR_CAMERA_PERMISSION_DENIED': {
    userMessage: 'Camera access denied. Please allow camera access in your settings to scan QR codes.',
    severity: ErrorSeverity.WARNING,
    recovery: RecoveryAction.RECONFIGURE
  },
  
  // Hardware errors
  'ERR_TPM_NOT_AVAILABLE': {
    userMessage: 'Enhanced security hardware not available. Using software security instead.',
    severity: ErrorSeverity.INFO,
    recovery: RecoveryAction.NONE
  },
  'ERR_HARDWARE_ERROR': {
    userMessage: 'Hardware security error. Using software security instead.',
    severity: ErrorSeverity.WARNING,
    recovery: RecoveryAction.RECONFIGURE
  },
  
  // Protocol errors
  'ERR_PROTOCOL_VERSION_MISMATCH': {
    userMessage: 'App version mismatch. Please update to the latest version.',
    severity: ErrorSeverity.WARNING,
    recovery: RecoveryAction.RECONFIGURE
  },
  'ERR_PROTOCOL_ERROR': {
    userMessage: 'Communication protocol error. Please try again.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.RETRY
  },
  
  // Memory errors
  'ERR_OUT_OF_MEMORY': {
    userMessage: 'Your device is low on memory. Please close other apps and try again.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.RESTART
  },
  'ERR_MEMORY_CORRUPTION': {
    userMessage: 'Memory error detected. Please restart the app.',
    severity: ErrorSeverity.CRITICAL,
    recovery: RecoveryAction.RESTART
  },
  
  // Generic errors
  'ERR_UNKNOWN': {
    userMessage: 'An unexpected error occurred. Please try again later.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.CONTACT_SUPPORT
  },

  // Key recovery errors
  'ERR_RECOVERY_ATTEMPTS_EXCEEDED': {
    userMessage: 'Too many recovery attempts. Please wait 24 hours or contact support.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.CONTACT_SUPPORT
  },
  'ERR_RECOVERY_TOKEN_INVALID': {
    userMessage: 'Invalid recovery token. Please check your token and try again.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.RETRY
  },
  'ERR_SHARD_INTEGRITY_FAILED': {
    userMessage: 'Key shard integrity check failed. Some shards may be corrupted.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.SHARD_RECOVERY
  },
  'ERR_BACKUP_INTEGRITY_FAILED': {
    userMessage: 'Backup integrity check failed. The backup may be corrupted.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.BACKUP_RESTORE
  },
  'ERR_BACKUP_DECRYPTION_FAILED': {
    userMessage: 'Could not decrypt backup. Please verify your password or encryption key.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.BACKUP_RESTORE
  },
  'ERR_SHARD_THRESHOLD_NOT_MET': {
    userMessage: 'Not enough valid key shards available for recovery.',
    severity: ErrorSeverity.ERROR,
    recovery: RecoveryAction.SHARD_RECOVERY
  },
  'ERR_RECOVERY_TIMEOUT': {
    userMessage: 'Recovery operation timed out. Please try again.',
    severity: ErrorSeverity.WARNING,
    recovery: RecoveryAction.RETRY
  },
  'ERR_RECOVERY_IN_PROGRESS': {
    userMessage: 'Another recovery operation is in progress. Please wait.',
    severity: ErrorSeverity.INFO,
    recovery: RecoveryAction.NONE
  }
};

/**
 * The default error information for unknown errors
 */
export const DEFAULT_ERROR: ErrorInfo = ERROR_MAP['ERR_UNKNOWN'];

/**
 * @class ErrorHandler
 * @description Handles errors and provides user-friendly messages
 */
export class ErrorHandler {
  /**
   * Map a technical error to user-friendly information
   * @param error The error to map
   * @returns User-friendly error information
   */
  static mapError(error: Error | string): ErrorInfo {
    // Handle string error codes
    if (typeof error === 'string') {
      return ERROR_MAP[error] || DEFAULT_ERROR;
    }
    
    // Handle Error objects
    const code = this.extractErrorCode(error);
    return ERROR_MAP[code] || DEFAULT_ERROR;
  }
  
  /**
   * Extract an error code from an Error object
   * @param error The error to extract from
   * @returns The error code
   */
  static extractErrorCode(error: Error): string {
    // Check for code property
    const anyError = error as any;
    if (anyError.code) {
      return anyError.code;
    }
    
    // Check error message for known patterns
    const message = error.message.toUpperCase();
    
    if (message.includes('TIMEOUT')) {
      return 'ERR_CONNECTION_TIMEOUT';
    }
    
    if (message.includes('REFUSED')) {
      return 'ERR_CONNECTION_REFUSED';
    }
    
    if (message.includes('DECRYPT')) {
      return 'ERR_DECRYPTION_FAILED';
    }
    
    if (message.includes('ENCRYPT')) {
      return 'ERR_ENCRYPTION_FAILED';
    }
    
    if (message.includes('SIGNATURE')) {
      return 'ERR_SIGNATURE_INVALID';
    }
    
    if (message.includes('PERMISSION')) {
      return 'ERR_PERMISSION_DENIED';
    }
    
    if (message.includes('CAMERA')) {
      return 'ERR_CAMERA_PERMISSION_DENIED';
    }
    
    if (message.includes('TPM')) {
      return 'ERR_TPM_NOT_AVAILABLE';
    }
    
    if (message.includes('HARDWARE')) {
      return 'ERR_HARDWARE_ERROR';
    }
    
    if (message.includes('VERSION')) {
      return 'ERR_PROTOCOL_VERSION_MISMATCH';
    }
    
    if (message.includes('PROTOCOL')) {
      return 'ERR_PROTOCOL_ERROR';
    }
    
    if (message.includes('MEMORY') && message.includes('LOW')) {
      return 'ERR_OUT_OF_MEMORY';
    }
    
    if (message.includes('MEMORY') && message.includes('CORRUPT')) {
      return 'ERR_MEMORY_CORRUPTION';
    }
    
    if (message.includes('KEY') && message.includes('MISMATCH')) {
      return 'ERR_KEY_MISMATCH';
    }
    
    if (message.includes('KEY') && message.includes('GENERAT')) {
      return 'ERR_KEY_GENERATION_FAILED';
    }
    
    if (message.includes('KEY') && message.includes('STOR')) {
      return 'ERR_KEY_STORAGE_FAILED';
    }
    
    if (message.includes('KEY') && message.includes('RETRIEV')) {
      return 'ERR_KEY_RETRIEVAL_FAILED';
    }
    
    // Default
    return 'ERR_UNKNOWN';
  }
  
  /**
   * Handle an error with the appropriate recovery action
   * @param error The error to handle
   * @param callbacks Callbacks for recovery actions
   */
  static async handleError(
    error: Error | string,
    callbacks: {
      onRetry?: () => Promise<void>;
      onRegenerate?: () => Promise<void>;
      onReconfigure?: () => Promise<void>;
      onRestart?: () => Promise<void>;
      onContactSupport?: () => Promise<void>;
      onShowMessage: (info: ErrorInfo) => Promise<void>;
    }
  ): Promise<void> {
    const info = this.mapError(error);
    
    // Show the message
    await callbacks.onShowMessage(info);
    
    // Perform recovery action
    switch (info.recovery) {
      case RecoveryAction.RETRY:
        if (callbacks.onRetry) {
          await callbacks.onRetry();
        }
        break;
      case RecoveryAction.REGENERATE:
        if (callbacks.onRegenerate) {
          await callbacks.onRegenerate();
        }
        break;
      case RecoveryAction.RECONFIGURE:
        if (callbacks.onReconfigure) {
          await callbacks.onReconfigure();
        }
        break;
      case RecoveryAction.RESTART:
        if (callbacks.onRestart) {
          await callbacks.onRestart();
        }
        break;
      case RecoveryAction.CONTACT_SUPPORT:
        if (callbacks.onContactSupport) {
          await callbacks.onContactSupport();
        }
        break;
    }
  }
} 