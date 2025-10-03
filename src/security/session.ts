/**
 * Session interface defining the structure of a user session
 */
export interface Session {
  id: string;
  userId: string;
  deviceInfo: {
    fingerprint: string;
    type: 'browser' | 'hardware';
    metadata?: Record<string, any>;
  };
  createdAt: Date;
  lastActivity: Date;
  expiresAt: Date;
  isAuthenticated: boolean;
  permissions: Set<string>;
  mfaVerified: boolean;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Session creation options
 */
export interface SessionOptions {
  userId: string;
  deviceInfo: Session['deviceInfo'];
  ipAddress?: string;
  userAgent?: string;
  duration?: number; // Session duration in milliseconds
}

/**
 * Session verification result
 */
export interface SessionVerificationResult {
  isValid: boolean;
  reason?: string;
  session?: Session;
} 