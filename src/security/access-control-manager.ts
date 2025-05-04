import { SecureStorage } from '../crypto/secure-storage';
import { SecureStorage as SecureStorageClass } from '../security/secure-storage';
import { createHmac } from 'crypto';

export class AccessControlManager {
  private roles: Map<string, Set<string>>;
  private userRoles: Map<string, Set<string>>;
  private sessions: Map<string, Session>;
  private permissionCache: Map<string, Set<string>>;
  private sessionManager: SessionManager;
  private acls: Map<string, Set<string>>;
  private mfaSettings: Map<string, MFASettings>;
  private timeRestrictions: Map<string, TimeRestriction>;
  private deviceFingerprints: Map<string, string>;
  private ipWhitelist: Set<string>;
  private secureStorage: SecureStorageClass;
  private errorRecovery: ErrorRecoverySystem;
  private recoveryAttempts: Map<string, number>;
  private maxRecoveryAttempts: number;
  private recoveryTimeout: number;
  private deviceFingerprintManager: DeviceFingerprintManager;
  private taskPermissionManager: TaskBasedPermissionManager;
  private mfaAttempts: Map<string, number>;

  constructor() {
    this.roles = new Map();
    this.userRoles = new Map();
    this.sessions = new Map();
    this.permissionCache = new Map();
    this.sessionManager = new SessionManager();
    this.acls = new Map();
    this.mfaSettings = new Map();
    this.timeRestrictions = new Map();
    this.deviceFingerprints = new Map();
    this.ipWhitelist = new Set();
    this.secureStorage = new SecureStorageClass('enhanced');
    this.errorRecovery = new ErrorRecoverySystem(this.secureStorage);
    this.recoveryAttempts = new Map();
    this.maxRecoveryAttempts = 3;
    this.recoveryTimeout = 24 * 60 * 60 * 1000; // 24 hours
    this.deviceFingerprintManager = new DeviceFingerprintManager(this.secureStorage);
    this.taskPermissionManager = new TaskBasedPermissionManager();
    this.mfaAttempts = new Map();
    this.initializeDefaultRoles();
    setInterval(() => this.deviceFingerprintManager.cleanupExpiredFingerprints(), 24 * 60 * 60 * 1000);
  }

  private initializeDefaultRoles() {
    // Define default roles with their permissions
    this.roles.set('admin', new Set([
      'manage_users',
      'manage_roles',
      'view_audit_log',
      'manage_settings',
      'access_all'
    ]));

    this.roles.set('user', new Set([
      'view_own_data',
      'edit_own_data',
      'manage_own_keys'
    ]));

    this.roles.set('auditor', new Set([
      'view_audit_log',
      'view_user_activity'
    ]));
  }

  async verifyAuthentication(token: string): Promise<boolean> {
    return this.sessionManager.verifySession(token);
  }

  async verifyAuthorization(userId: string, permission: string): Promise<boolean> {
    // Check permission cache first
    const cachedPermissions = this.permissionCache.get(userId);
    if (cachedPermissions?.has(permission)) {
      return true;
    }

    // Check task-based permissions
    if (await this.taskPermissionManager.verifyTaskPermission(userId, permission)) {
      return true;
    }

    // Get user roles
    const userRoles = this.userRoles.get(userId);
    if (!userRoles) return false;

    // Check each role for the permission
    for (const role of userRoles) {
      const rolePermissions = this.roles.get(role);
      if (rolePermissions?.has(permission)) {
        // Cache the permission
        if (!cachedPermissions) {
          this.permissionCache.set(userId, new Set([permission]));
        } else {
          cachedPermissions.add(permission);
        }
        return true;
      }
    }

    return false;
  }

  async assignRole(userId: string, role: string): Promise<boolean> {
    if (!this.roles.has(role)) return false;

    let userRoles = this.userRoles.get(userId);
    if (!userRoles) {
      userRoles = new Set();
      this.userRoles.set(userId, userRoles);
    }

    userRoles.add(role);
    this.permissionCache.delete(userId); // Invalidate cache

    return true;
  }

  async removeRole(userId: string, role: string): Promise<boolean> {
    const userRoles = this.userRoles.get(userId);
    if (!userRoles) return false;

    const removed = userRoles.delete(role);
    if (removed) {
      this.permissionCache.delete(userId); // Invalidate cache
    }

    return removed;
  }

  async createRole(roleName: string, permissions: Set<string>): Promise<boolean> {
    if (this.roles.has(roleName)) return false;

    this.roles.set(roleName, permissions);

    return true;
  }

  async updateRole(roleName: string, permissions: Set<string>): Promise<boolean> {
    if (!this.roles.has(roleName)) return false;

    this.roles.set(roleName, permissions);
    this.permissionCache.clear(); // Invalidate all caches

    return true;
  }

  async verifyAccess(userId: string, resource: string, action: string, context: AccessContext): Promise<boolean> {
    // Check MFA if required
    if (await this.isMFARequired(userId, context)) {
      if (!await this.verifyMFA(userId, context.mfaToken)) {
        return false;
      }
    }

    // Check time restrictions
    if (!await this.verifyTimeRestriction(userId)) {
      return false;
    }

    // Check IP restrictions
    if (!await this.verifyIP(context.ipAddress)) {
      return false;
    }

    // Check device fingerprint
    if (!await this.verifyDevice(userId, context.deviceFingerprint)) {
      return false;
    }

    // Check ACLs
    if (!await this.verifyACL(userId, resource, action)) {
      return false;
    }

    // Check role-based permissions
    return this.verifyAuthorization(userId, action);
  }

  private async isMFARequired(userId: string, context: AccessContext): Promise<boolean> {
    const settings = this.mfaSettings.get(userId);
    if (!settings) return false;

    // Check if MFA is required based on sensitivity level
    return settings.sensitivityLevel >= context.sensitivityLevel;
  }

  private async verifyMFA(userId: string, mfaToken: string): Promise<boolean> {
    const settings = this.mfaSettings.get(userId);
    if (!settings) return true; // MFA not required

    // Check rate limiting
    if (!await this.checkMFARateLimit(userId)) {
      return false;
    }

    try {
      // Get stored MFA data for the user
      const mfaData = await this.secureStorage.retrieve(`mfa_${userId}`) as MFAData;
      if (!mfaData) {
        return false;
      }

      // Check device binding if enabled
      if (settings.deviceBinding) {
        const deviceValid = await this.verifyDeviceBinding(userId, mfaData);
        if (!deviceValid) {
          return false;
        }
      }

      // Check location if enabled
      if (settings.locationCheck) {
        const locationValid = await this.verifyLocation(userId);
        if (!locationValid) {
          return false;
        }
      }

      // Verify based on MFA method
      let verified = false;
      switch (settings.method) {
        case 'TOTP':
          if (!mfaData.secret) return false;
          verified = await this.verifyTOTP(mfaToken, mfaData.secret);
          break;
        case 'SMS':
          if (!mfaData.phoneNumber) return false;
          verified = await this.verifySMSCode(mfaToken, mfaData.phoneNumber);
          break;
        case 'Email':
          if (!mfaData.email) return false;
          verified = await this.verifyEmailCode(mfaToken, mfaData.email);
          break;
        case 'Hardware':
          if (!mfaData.deviceId) return false;
          verified = await this.verifyHardwareToken(mfaToken, mfaData.deviceId);
          break;
        default:
          return false;
      }

      if (verified) {
        // Update successful verification timestamp
        await this.updateMFASuccess(userId);
      }

      return verified;
    } catch (error) {
      return false;
    }
  }

  private async checkMFARateLimit(userId: string): Promise<boolean> {
    const attempts = this.mfaAttempts.get(userId) || [];
    const now = Date.now();
    
    // Remove attempts older than 1 hour
    const recentAttempts = attempts.filter(time => now - time < 3600000);
    
    // Check if we've exceeded the rate limit (5 attempts per hour)
    if (recentAttempts.length >= 5) {
      return false;
    }
    
    // Add current attempt
    recentAttempts.push(now);
    this.mfaAttempts.set(userId, recentAttempts);
    
    return true;
  }

  private async verifyDeviceBinding(userId: string, mfaData: MFAData): Promise<boolean> {
    const session = this.getActiveSession();
    if (!session?.deviceInfo) return false;
    
    // Create a DeviceFingerprint object from session info
    const fingerprint: DeviceFingerprint = {
      id: session.deviceInfo.fingerprint,
      type: 'browser',
      createdAt: new Date(),
      lastUsed: new Date(),
      metadata: {
        browser: {
          name: navigator.userAgent.split(' ')[0],
          version: navigator.userAgent.split(' ')[1],
          platform: navigator.platform
        }
      }
    };
    
    // Check if the device fingerprint matches
    return await this.deviceFingerprintManager.verifyFingerprint(
      userId,
      fingerprint
    );
  }

  private async verifyLocation(userId: string): Promise<boolean> {
    const session = this.getActiveSession();
    if (!session) return false;
    
    // Get location info
    const location = await this.getLocationInfo();
    if (!location) return false;
    
    // Check if location is in allowed list
    const allowedLocations = await this.secureStorage.retrieve(`mfa_locations_${userId}`) as string[];
    if (!allowedLocations) return true; // No restrictions
    
    return allowedLocations.includes(location.country || '');
  }

  private async updateMFASuccess(userId: string): Promise<void> {
    const now = Date.now();
    
    // Update last successful verification
    await this.secureStorage.store(`mfa_last_success_${userId}`, now);
    
    // Clear rate limit attempts
    this.mfaAttempts.delete(userId);
  }

  private async verifyTOTP(token: string, secret: string): Promise<boolean> {
    // Implement TOTP verification using RFC 6238
    const currentTime = Math.floor(Date.now() / 1000);
    const timeStep = 30; // 30-second time step
    
    // Check current and previous time steps to account for clock drift
    for (let i = -1; i <= 1; i++) {
      const time = currentTime + (i * timeStep);
      const counter = Math.floor(time / timeStep);
      
      // Generate TOTP code
      const hmac = createHmac('sha1', secret);
      const counterBuffer = Buffer.alloc(8);
      counterBuffer.writeBigInt64BE(BigInt(counter));
      const hash = hmac.update(counterBuffer).digest();
      
      // Get dynamic offset
      const offset = hash[hash.length - 1] & 0xf;
      
      // Get 4 bytes starting from offset
      const binary = ((hash[offset] & 0x7f) << 24) |
                    ((hash[offset + 1] & 0xff) << 16) |
                    ((hash[offset + 2] & 0xff) << 8) |
                    (hash[offset + 3] & 0xff);
      
      // Generate 6-digit code
      const code = (binary % 1000000).toString().padStart(6, '0');
      
      if (code === token) {
        return true;
      }
    }
    
          return false;
  }

  private async verifySMSCode(token: string, phoneNumber: string): Promise<boolean> {
    // Get stored verification code
    const storedCode = await this.secureStorage.retrieve(`sms_${phoneNumber}`) as VerificationCode;
    if (!storedCode) return false;

    // Check if code is expired
    if (Date.now() > storedCode.expiresAt) {
      await this.secureStorage.remove(`sms_${phoneNumber}`);
        return false;
    }

    // Verify code
    const isValid = token === storedCode.code;
    if (isValid) {
      await this.secureStorage.remove(`sms_${phoneNumber}`);
    }
    return isValid;
  }

  private async verifyEmailCode(token: string, email: string): Promise<boolean> {
    // Get stored verification code
    const storedCode = await this.secureStorage.retrieve(`email_${email}`) as VerificationCode;
    if (!storedCode) return false;

    // Check if code is expired
    if (Date.now() > storedCode.expiresAt) {
      await this.secureStorage.remove(`email_${email}`);
      return false;
    }

    // Verify code
    const isValid = token === storedCode.code;
    if (isValid) {
      await this.secureStorage.remove(`email_${email}`);
    }
    return isValid;
  }

  private async verifyHardwareToken(token: string, deviceId: string): Promise<boolean> {
    // Get stored hardware token data
    const tokenData = await this.secureStorage.retrieve(`hardware_${deviceId}`) as MFAData;
    if (!tokenData || !tokenData.credentialId) return false;

    // Verify using WebAuthn
    try {
      const publicKeyCredentialRequestOptions: PublicKeyCredentialRequestOptions = {
        challenge: new Uint8Array(32),
        rpId: window.location.hostname,
        allowCredentials: [{
          type: 'public-key',
          id: tokenData.credentialId,
          transports: ['internal'] as AuthenticatorTransport[]
        }],
        userVerification: 'required' as UserVerificationRequirement,
        timeout: 60000
      };

      const assertion = await navigator.credentials.get({
        publicKey: publicKeyCredentialRequestOptions
      });

      return assertion !== null;
    } catch (error) {
      console.error('Hardware token verification failed:', error);
      return false;
    }
  }

  private async verifyTimeRestriction(userId: string): Promise<boolean> {
    const restriction = this.timeRestrictions.get(userId);
    if (!restriction) return true;

    const now = new Date();
    const currentHour = now.getHours();
    const currentDay = now.getDay();

    return restriction.allowedDays.includes(currentDay) &&
           currentHour >= restriction.startHour &&
           currentHour <= restriction.endHour;
  }

  private async verifyIP(ipAddress: string): Promise<boolean> {
    if (this.ipWhitelist.size === 0) return true;
    return this.ipWhitelist.has(ipAddress);
  }

  private async verifyDevice(userId: string, deviceFingerprint: DeviceFingerprint): Promise<boolean> {
    return this.deviceFingerprintManager.verifyFingerprint(userId, deviceFingerprint);
  }

  private async verifyACL(userId: string, resource: string, action: string): Promise<boolean> {
    const acl = this.acls.get(resource);
    if (!acl) return true; // No ACL defined for this resource

    return acl.has(action);
  }

  async configureMFA(userId: string, settings: MFASettings): Promise<void> {
    this.mfaSettings.set(userId, settings);
  }

  async setTimeRestriction(userId: string, restriction: TimeRestriction): Promise<void> {
    this.timeRestrictions.set(userId, restriction);
  }

  async addIPToWhitelist(ipAddress: string): Promise<void> {
    this.ipWhitelist.add(ipAddress);
  }

  async removeIPFromWhitelist(ipAddress: string): Promise<void> {
    this.ipWhitelist.delete(ipAddress);
  }

  async addDeviceFingerprint(userId: string): Promise<DeviceFingerprint> {
    const fingerprint = await this.deviceFingerprintManager.generateFingerprint(userId);
    return fingerprint;
  }

  async removeDeviceFingerprint(userId: string, fingerprintId: string): Promise<void> {
    await this.deviceFingerprintManager.removeFingerprint(userId, fingerprintId);
  }

  async setACL(resource: string, acl: Set<string>): Promise<void> {
    this.acls.set(resource, acl);
  }

  async handleError(error: SecurityError): Promise<RecoveryResult> {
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
    if (attempts.count >= this.maxRecoveryAttempts) {
      // Lock the account
      const lockedUntil = new Date(Date.now() + this.recoveryTimeout);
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

    // Attempt recovery
    try {
      const result = await this.errorRecovery.attemptRecovery(error);
      
      if (result.success) {
        // Reset recovery attempts on success
        this.recoveryAttempts.delete(error.userId);
      } else {
        // Increment recovery attempts
        this.recoveryAttempts.set(error.userId, {
          count: attempts.count + 1,
          lastAttempt: new Date(),
          lockedUntil: new Date(0)
        });
      }

      return result;
    } catch (recoveryError) {
      return {
        success: false,
        error: 'Recovery process failed',
        retryAfter: new Date(Date.now() + 300000) // 5 minutes
      };
    }
  }

  async resetRecoveryAttempts(userId: string): Promise<void> {
    this.recoveryAttempts.delete(userId);
  }

  async getRecoveryStatus(userId: string): Promise<RecoveryStatus> {
    const attempts = this.recoveryAttempts.get(userId);
    if (!attempts) {
      return {
        attemptsRemaining: this.maxRecoveryAttempts,
        isLocked: false,
        lockedUntil: null
      };
    }

    return {
      attemptsRemaining: this.maxRecoveryAttempts - attempts.count,
      isLocked: attempts.lockedUntil > new Date(),
      lockedUntil: attempts.lockedUntil > new Date() ? attempts.lockedUntil : null
    };
  }

  private async handlePasswordReset(error: SecurityError): Promise<RecoveryResult> {
    try {
      const { userId } = error;
      
      // Generate a secure password reset token
      const resetToken = await this.generateSecureResetToken(userId);
      
      // Store the reset token with metadata
      await this.storeResetToken(userId, resetToken);
      
      // Send reset instructions via secure channel
      await this.sendResetInstructions(userId, resetToken);
      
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

  private async generateSecureResetToken(userId: string): Promise<string> {
    // Generate a cryptographically secure random token
    const tokenBytes = new Uint8Array(32);
    crypto.getRandomValues(tokenBytes);
    
    // Hash the token with user-specific salt
    const salt = await this.getUserSalt(userId);
    const tokenHash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(tokenBytes.toString() + salt)
    );
    
    // Convert to base64 for storage and transmission
    return btoa(String.fromCharCode(...new Uint8Array(tokenHash)));
  }

  private async storeResetToken(userId: string, token: string): Promise<void> {
    const tokenData = {
      token,
      expiresAt: new Date(Date.now() + 3600000), // 1 hour expiration
      attempts: 0,
      maxAttempts: 3
    };
    
    // Store in secure storage with encryption
    await this.secureStorage.store(
      'password_reset_' + userId,
      tokenData
    );
  }

  private async sendResetInstructions(userId: string, token: string): Promise<void> {
    // In a real implementation, this would send an email or other secure notification
    // For now, we'll just log it for testing
    console.log(`Password reset instructions sent to user ${userId}`);
    
    // Log the reset request
    this.logAuditEntry({
      userId,
      action: 'password_reset_requested',
      details: { token },
      timestamp: new Date()
    });
  }

  private async getUserSalt(userId: string): Promise<string> {
    // In a real implementation, this would fetch from secure storage
    // For now, we'll generate a consistent salt for testing
    const saltBytes = new Uint8Array(16);
    crypto.getRandomValues(saltBytes);
    return btoa(String.fromCharCode(...saltBytes));
  }

  async startTask(userId: string, taskId: string): Promise<TaskInstance | null> {
    return this.taskPermissionManager.startTask(userId, taskId);
  }

  async completeTask(instanceId: string, status: 'completed' | 'failed'): Promise<void> {
    return this.taskPermissionManager.completeTask(instanceId, status);
  }
}

interface AccessContext {
  ipAddress: string;
  deviceFingerprint: DeviceFingerprint;
  mfaToken?: string;
  sensitivityLevel: number;
}

interface MFASettings {
  enabled: boolean;
  sensitivityLevel: number;
  method: 'TOTP' | 'SMS' | 'Email' | 'Hardware';
  deviceBinding: boolean;
  locationCheck: boolean;
}

interface TimeRestriction {
  allowedDays: number[]; // 0-6 for Sunday-Saturday
  startHour: number; // 0-23
  endHour: number; // 0-23
}

interface SecurityError {
  userId: string;
  type: string;
  details: Record<string, any>;
  timestamp: Date;
}

interface RecoveryResult {
  success: boolean;
  message?: string;
  error?: string;
  retryAfter?: Date;
}

interface RecoveryStatus {
  attemptsRemaining: number;
  isLocked: boolean;
  lockedUntil: Date | null;
}

interface RecoveryAttempt {
  count: number;
  lastAttempt: Date;
  lockedUntil: Date;
}

interface RecoveryMethod {
  name: string;
  priority: number;
  handler: (error: SecurityError) => Promise<RecoveryResult>;
}

interface MFAData {
  secret?: string;
  phoneNumber?: string;
  email?: string;
  deviceId?: string;
  credentialId?: Uint8Array;
}

interface VerificationCode {
  code: string;
  expiresAt: number;
}

interface DeviceFingerprint {
  id: string;
  type: 'browser' | 'hardware';
  createdAt: Date;
  lastUsed: Date;
  metadata: {
    browser?: {
      name: string;
      version: string;
      platform: string;
    };
    hardware?: {
      type: string;
      model: string;
    };
  };
}

class DeviceFingerprintManager {
  private static readonly FINGERPRINT_LIFETIME = 30 * 24 * 60 * 60 * 1000; // 30 days
  private static readonly MAX_DEVICES_PER_USER = 5;

  private fingerprints: Map<string, Set<DeviceFingerprint>>;
  private secureStorage: SecureStorageClass;

  constructor(secureStorage: SecureStorageClass) {
    this.fingerprints = new Map();
    this.secureStorage = secureStorage;
  }

  async generateFingerprint(userId: string): Promise<DeviceFingerprint> {
    try {
      // Generate a unique device ID using WebAuthn if available
      let deviceId: string;
      let deviceType: 'browser' | 'hardware' = 'browser';
      let metadata: DeviceFingerprint['metadata'] = {};

      if (navigator.credentials && navigator.credentials.create) {
        try {
          // Try to use WebAuthn for hardware-based identification
          const publicKeyCredentialCreationOptions: PublicKeyCredentialCreationOptions = {
            challenge: crypto.getRandomValues(new Uint8Array(32)),
            rp: {
              name: 'Sneaky Peaky',
              id: window.location.hostname
            },
            user: {
              id: crypto.getRandomValues(new Uint8Array(16)),
              name: userId,
              displayName: userId
            },
            pubKeyCredParams: [
              {
                type: 'public-key',
                alg: -7 // ES256
              }
            ],
            authenticatorSelection: {
              authenticatorAttachment: 'platform',
              userVerification: 'preferred',
              requireResidentKey: false
            },
            timeout: 60000
          };

          const credential = await navigator.credentials.create({
            publicKey: publicKeyCredentialCreationOptions
          }) as PublicKeyCredential;

          if (credential) {
            deviceId = Buffer.from(credential.rawId).toString('base64url');
            deviceType = 'hardware';
            metadata.hardware = {
              type: 'platform',
              model: 'WebAuthn'
            };
          }
        } catch (error) {
          console.warn('WebAuthn not available, falling back to browser fingerprint:', error);
        }
      }

      // Fallback to browser fingerprint if WebAuthn failed
      if (!deviceId) {
        // Collect browser characteristics
        const browserInfo = {
          name: navigator.userAgent.split(' ')[0],
          version: navigator.userAgent.split(' ')[1],
          platform: navigator.platform,
          language: navigator.language,
          colorDepth: window.screen.colorDepth,
          pixelRatio: window.devicePixelRatio,
          screenResolution: `${window.screen.width}x${window.screen.height}`,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          plugins: Array.from(navigator.plugins).map(p => p.name).join(','),
          canvas: await this.getCanvasFingerprint(),
          webgl: await this.getWebGLFingerprint(),
          audio: await this.getAudioFingerprint(),
          fonts: await this.getFontFingerprint()
        };

        // Create a hash of browser characteristics
        const encoder = new TextEncoder();
        const data = encoder.encode(JSON.stringify(browserInfo));
        const hash = await crypto.subtle.digest('SHA-256', data);
        deviceId = Array.from(new Uint8Array(hash))
          .map(b => b.toString(16).padStart(2, '0'))
          .join('');

        metadata.browser = browserInfo;
      }

      const fingerprint: DeviceFingerprint = {
        id: deviceId,
        type: deviceType,
        createdAt: new Date(),
        lastUsed: new Date(),
        metadata
      };

      // Store the fingerprint
      await this.storeFingerprint(userId, fingerprint);

      return fingerprint;
    } catch (error) {
      console.error('Error generating device fingerprint:', error);
      throw new Error('Failed to generate device fingerprint');
    }
  }

  private async getCanvasFingerprint(): Promise<string> {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';

      // Draw text
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#f60';
      ctx.fillRect(125, 1, 62, 20);
      ctx.fillStyle = '#069';
      ctx.fillText('Sneaky Peaky', 2, 15);
      ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
      ctx.fillText('Sneaky Peaky', 4, 17);

      // Get canvas data
      return canvas.toDataURL();
    } catch (error) {
      console.error('Error getting canvas fingerprint:', error);
      return '';
    }
  }

  private async getWebGLFingerprint(): Promise<string> {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl') as WebGLRenderingContext;
      if (!gl) return '';

      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (!debugInfo) return '';

      const vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
      const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);

      return `${vendor}|${renderer}`;
    } catch (error) {
      console.error('Error getting WebGL fingerprint:', error);
      return '';
    }
  }

  private async getAudioFingerprint(): Promise<string> {
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const analyser = audioContext.createAnalyser();
      const gainNode = audioContext.createGain();
      const scriptProcessor = audioContext.createScriptProcessor(4096, 1, 1);

      oscillator.connect(analyser);
      analyser.connect(scriptProcessor);
      scriptProcessor.connect(gainNode);
      gainNode.connect(audioContext.destination);

      let fingerprint = '';
      scriptProcessor.onaudioprocess = (e) => {
        const data = e.inputBuffer.getChannelData(0);
        fingerprint += data.reduce((a, b) => a + b, 0).toString(16);
      };

      oscillator.start(0);
      await new Promise(resolve => setTimeout(resolve, 100));
      oscillator.stop();
      audioContext.close();

      return fingerprint;
    } catch (error) {
      console.error('Error getting audio fingerprint:', error);
      return '';
    }
  }

  private async getFontFingerprint(): Promise<string[]> {
    const fonts = [
      'Arial', 'Arial Black', 'Arial Narrow', 'Calibri', 'Cambria', 'Cambria Math',
      'Comic Sans MS', 'Courier', 'Courier New', 'Georgia', 'Helvetica', 'Impact',
      'Lucida Console', 'Lucida Sans Unicode', 'Microsoft Sans Serif', 'Palatino Linotype',
      'Tahoma', 'Times', 'Times New Roman', 'Trebuchet MS', 'Verdana'
    ];

    const availableFonts: string[] = [];
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];

    const baseFont = ctx.font;
    for (const font of fonts) {
      ctx.font = `12px "${font}"`;
      if (ctx.font === `12px "${font}"`) {
        availableFonts.push(font);
      }
    }
    ctx.font = baseFont;

    return availableFonts;
  }

  private async storeFingerprint(userId: string, fingerprint: DeviceFingerprint): Promise<void> {
    let userFingerprints = this.fingerprints.get(userId);
    if (!userFingerprints) {
      userFingerprints = new Set();
      this.fingerprints.set(userId, userFingerprints);
    }

    // Check device limit
    if (userFingerprints.size >= DeviceFingerprintManager.MAX_DEVICES_PER_USER) {
      // Remove oldest unused fingerprint
      const oldestFingerprint = Array.from(userFingerprints)
        .sort((a, b) => a.lastUsed.getTime() - b.lastUsed.getTime())[0];
      userFingerprints.delete(oldestFingerprint);
    }

    userFingerprints.add(fingerprint);

    // Store in secure storage
    await this.secureStorage.store(
      `device_${userId}_${fingerprint.id}`,
      fingerprint
    );
  }

  async verifyFingerprint(userId: string, fingerprint: DeviceFingerprint): Promise<boolean> {
    try {
      const userFingerprints = this.fingerprints.get(userId);
      if (!userFingerprints) return false;

      // Check if fingerprint exists and is not expired
      const storedFingerprint = Array.from(userFingerprints)
        .find(f => f.id === fingerprint.id);

      if (!storedFingerprint) return false;

      // Update last used timestamp
      storedFingerprint.lastUsed = new Date();
      await this.storeFingerprint(userId, storedFingerprint);

      return true;
    } catch (error) {
      console.error('Error verifying device fingerprint:', error);
      return false;
    }
  }

  async removeFingerprint(userId: string, fingerprintId: string): Promise<void> {
    const userFingerprints = this.fingerprints.get(userId);
    if (userFingerprints) {
      const fingerprint = Array.from(userFingerprints)
        .find(f => f.id === fingerprintId);
      
      if (fingerprint) {
        userFingerprints.delete(fingerprint);
        await this.secureStorage.remove(`device_${userId}_${fingerprintId}`);
      }
    }
  }

  async cleanupExpiredFingerprints(): Promise<void> {
    const now = Date.now();
    for (const [userId, fingerprints] of this.fingerprints) {
      for (const fingerprint of fingerprints) {
        if (now - fingerprint.lastUsed.getTime() > DeviceFingerprintManager.FINGERPRINT_LIFETIME) {
          await this.removeFingerprint(userId, fingerprint.id);
        }
      }
    }
  }
}

interface Task {
  id: string;
  name: string;
  requiredPermissions: Set<string>;
  dependencies: Set<string>; // Task IDs that must be completed first
  maxConcurrentInstances: number;
  timeout: number; // in milliseconds
}

interface TaskInstance {
  id: string;
  taskId: string;
  userId: string;
  startTime: Date;
  status: 'pending' | 'running' | 'completed' | 'failed';
  permissions: Set<string>;
}

class TaskBasedPermissionManager {
  private tasks: Map<string, Task>;
  private activeInstances: Map<string, TaskInstance>;
  private userTasks: Map<string, Set<string>>; // Maps user ID to their active task IDs

  constructor() {
    this.tasks = new Map();
    this.activeInstances = new Map();
    this.userTasks = new Map();
    this.initializeDefaultTasks();
  }

  private initializeDefaultTasks() {
    // Define default tasks with their required permissions
    this.tasks.set('view_own_data', {
      id: 'view_own_data',
      name: 'View Own Data',
      requiredPermissions: new Set(['read:own_data']),
      dependencies: new Set(),
      maxConcurrentInstances: 1,
      timeout: 300000 // 5 minutes
    });

    this.tasks.set('edit_own_data', {
      id: 'edit_own_data',
      name: 'Edit Own Data',
      requiredPermissions: new Set(['read:own_data', 'write:own_data']),
      dependencies: new Set(['view_own_data']),
      maxConcurrentInstances: 1,
      timeout: 300000
    });

    this.tasks.set('manage_own_keys', {
      id: 'manage_own_keys',
      name: 'Manage Own Keys',
      requiredPermissions: new Set(['read:own_data', 'write:own_data', 'manage:keys']),
      dependencies: new Set(['edit_own_data']),
      maxConcurrentInstances: 1,
      timeout: 300000
    });
  }

  async startTask(userId: string, taskId: string): Promise<TaskInstance | null> {
    const task = this.tasks.get(taskId);
    if (!task) return null;

    // Check if user has active instances of this task
    const userActiveTasks = this.userTasks.get(userId) || new Set();
    const activeInstances = Array.from(this.activeInstances.values())
      .filter(instance => instance.userId === userId && instance.taskId === taskId && instance.status === 'running');
    
    if (activeInstances.length >= task.maxConcurrentInstances) {
      return null;
    }

    // Check dependencies
    for (const dependencyId of task.dependencies) {
      const dependencyInstances = Array.from(this.activeInstances.values())
        .filter(instance => instance.userId === userId && instance.taskId === dependencyId && instance.status === 'completed');
      
      if (dependencyInstances.length === 0) {
        return null;
      }
    }

    // Create new task instance
    const instance: TaskInstance = {
      id: crypto.randomUUID(),
      taskId,
      userId,
      startTime: new Date(),
      status: 'running',
      permissions: new Set(task.requiredPermissions)
    };

    this.activeInstances.set(instance.id, instance);
    userActiveTasks.add(instance.id);
    this.userTasks.set(userId, userActiveTasks);

    // Set timeout for task completion
    setTimeout(() => {
      const currentInstance = this.activeInstances.get(instance.id);
      if (currentInstance && currentInstance.status === 'running') {
        this.completeTask(instance.id, 'failed');
      }
    }, task.timeout);

    return instance;
  }

  async completeTask(instanceId: string, status: 'completed' | 'failed'): Promise<void> {
    const instance = this.activeInstances.get(instanceId);
    if (!instance) return;

    instance.status = status;
    this.activeInstances.set(instanceId, instance);

    // Update user's active tasks
    const userActiveTasks = this.userTasks.get(instance.userId);
    if (userActiveTasks) {
      userActiveTasks.delete(instanceId);
      this.userTasks.set(instance.userId, userActiveTasks);
    }
  }

  async getActivePermissions(userId: string): Promise<Set<string>> {
    const activePermissions = new Set<string>();
    const userActiveTasks = this.userTasks.get(userId) || new Set();

    for (const instanceId of userActiveTasks) {
      const instance = this.activeInstances.get(instanceId);
      if (instance && instance.status === 'running') {
        instance.permissions.forEach(permission => activePermissions.add(permission));
      }
    }

    return activePermissions;
  }

  async verifyTaskPermission(userId: string, permission: string): Promise<boolean> {
    const activePermissions = await this.getActivePermissions(userId);
    return activePermissions.has(permission);
  }
} 