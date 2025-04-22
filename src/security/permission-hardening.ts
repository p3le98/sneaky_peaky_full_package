/**
 * @fileoverview Permission Hardening Module
 * 
 * Implements permission hardening and least privilege principles for the browser extension.
 * This module dynamically manages permissions based on the security tier and active features.
 * 
 * Security Controls:
 * - NIST 800-53 AC-3: Access Enforcement
 * - NIST 800-53 AC-6: Least Privilege
 */

import { PermissionManager } from './permission-manager';
import { SecurityAuditor } from './security-auditor';

// Chrome API type definition
declare const chrome: {
  runtime: {
    sendMessage: (message: any) => void;
  };
  permissions: {
    contains: (permissions: PermissionRequest, callback: (result: boolean) => void) => void;
    request: (permissions: PermissionRequest, callback: (granted: boolean) => void) => void;
    remove: (permissions: PermissionRequest, callback: (removed: boolean) => void) => void;
    onAdded: {
      addListener: (callback: (permissions: PermissionRequest) => void) => void;
    };
    onRemoved: {
      addListener: (callback: (permissions: PermissionRequest) => void) => void;
    };
  };
};

/**
 * Permission request structure
 */
export interface PermissionRequest {
  permissions?: string[];
  origins?: string[];
}

/**
 * Permission options for different security tiers
 */
export type PermissionTier = 'essential' | 'enhanced' | 'maximum';

/**
 * Tier-specific permission sets
 */
const TIER_PERMISSIONS: Record<PermissionTier, PermissionRequest> = {
  essential: {
    permissions: ['storage'],
    origins: []
  },
  enhanced: {
    permissions: ['storage', 'alarms'],
    origins: ['*://*.gmail.com/*', '*://*.outlook.com/*', '*://*.protonmail.com/*']
  },
  maximum: {
    permissions: ['storage', 'alarms', 'proxy'],
    origins: [
      '*://*.gmail.com/*', 
      '*://*.outlook.com/*', 
      '*://*.protonmail.com/*',
      '*://*.onion/*',
      '*://meek.bamsoftware.com/*',
      '*://snowflake.bamsoftware.com/*'
    ]
  }
};

/**
 * Feature-specific permission requirements
 */
export enum Feature {
  ENCRYPTION = 'encryption',
  EMAIL_INTEGRATION = 'email_integration',
  SELF_DESTRUCT = 'self_destruct',
  METADATA_PROTECTION = 'metadata_protection',
  TOR_ROUTING = 'tor_routing'
}

const FEATURE_PERMISSIONS: Record<Feature, PermissionRequest> = {
  [Feature.ENCRYPTION]: {
    permissions: ['storage']
  },
  [Feature.EMAIL_INTEGRATION]: {
    permissions: [],
    origins: ['*://*.gmail.com/*', '*://*.outlook.com/*', '*://*.protonmail.com/*']
  },
  [Feature.SELF_DESTRUCT]: {
    permissions: ['alarms']
  },
  [Feature.METADATA_PROTECTION]: {
    permissions: ['webRequest']
  },
  [Feature.TOR_ROUTING]: {
    permissions: ['proxy'],
    origins: ['*://*.onion/*', '*://meek.bamsoftware.com/*', '*://snowflake.bamsoftware.com/*']
  }
};

/**
 * Custom logger for permission hardening
 */
class PermissionLogger {
  private enabled: boolean;
  private prefix: string;

  constructor(prefix: string = 'PermissionHardening', enabled: boolean = false) {
    this.prefix = prefix;
    this.enabled = enabled;
  }

  info(message: string, data?: unknown): void {
    if (this.enabled) {
      console.log(`[${this.prefix}] ${message}`, data || '');
    }
  }

  warn(message: string, data?: unknown): void {
    console.warn(`[${this.prefix}] ${message}`, data || '');
  }

  error(message: string, error?: unknown): void {
    console.error(`[${this.prefix}] ${message}`, error || '');
  }
}

/**
 * Permission Hardening Implementation
 */
export class PermissionHardening {
  private tier: PermissionTier;
  private permissionManager: PermissionManager;
  private securityAuditor: SecurityAuditor;
  private activeFeatures: Set<Feature> = new Set();
  private requiredPermissions: PermissionRequest = {
    permissions: [],
    origins: []
  };
  private logger: PermissionLogger;
  
  /**
   * Create a new Permission Hardening instance
   * @param tier - Security tier
   */
  constructor(tier: PermissionTier = 'essential') {
    this.tier = tier;
    this.permissionManager = new PermissionManager();
    this.securityAuditor = new SecurityAuditor();
    this.logger = new PermissionLogger('PermissionHardening', false); // Disabled in production
    
    // Initialize with tier-based permissions
    this.applyTierPermissions(tier);
    
    // Set up permission change listeners
    this.setupPermissionListeners();
  }
  
  /**
   * Set up listeners for permission changes
   */
  private setupPermissionListeners(): void {
    // Listen for permissions being added
    chrome.permissions.onAdded.addListener((permissions) => {
      this.logger.info('Permissions added:', permissions);
      this.auditPermissions();
    });
    
    // Listen for permissions being removed
    chrome.permissions.onRemoved.addListener((permissions) => {
      this.logger.info('Permissions removed:', permissions);
      this.auditPermissions();
    });
  }
  
  /**
   * Apply permissions based on security tier
   * @param tier - Security tier
   */
  private applyTierPermissions(tier: PermissionTier): void {
    const tierPermissions = TIER_PERMISSIONS[tier];
    
    // Reset required permissions to base tier permissions
    this.requiredPermissions = {
      permissions: [...(tierPermissions.permissions || [])],
      origins: [...(tierPermissions.origins || [])]
    };
    
    // Add permissions for active features
    this.activeFeatures.forEach(feature => {
      this.addFeaturePermissions(feature);
    });
  }
  
  /**
   * Set the security tier
   * @param tier - Security tier
   */
  async setTier(tier: PermissionTier): Promise<boolean> {
    this.tier = tier;
    
    // Apply new tier permissions
    this.applyTierPermissions(tier);
    
    // Request necessary permissions for this tier
    const granted = await this.requestRequiredPermissions();
    
    if (granted) {
      // If higher tier, keep permissions
      // If lower tier, remove excessive permissions
      await this.removeExcessivePermissions();
    }
    
    return granted;
  }
  
  /**
   * Enable a feature and request its required permissions
   * @param feature - Feature to enable
   * @returns True if permissions granted and feature enabled
   */
  async enableFeature(feature: Feature): Promise<boolean> {
    // Check if feature is already active
    if (this.activeFeatures.has(feature)) {
      return true;
    }
    
    // Request permissions needed for this feature
    const featurePermissions = FEATURE_PERMISSIONS[feature];
    const granted = await this.requestPermissions(featurePermissions);
    
    if (granted) {
      // Add to active features
      this.activeFeatures.add(feature);
      
      // Add to required permissions
      this.addFeaturePermissions(feature);
      
      return true;
    }
    
    return false;
  }
  
  /**
   * Disable a feature and remove its permissions if not needed by other features
   * @param feature - Feature to disable
   */
  async disableFeature(feature: Feature): Promise<void> {
    // Check if feature is active
    if (!this.activeFeatures.has(feature)) {
      return;
    }
    
    // Remove from active features
    this.activeFeatures.delete(feature);
    
    // Recalculate required permissions
    this.applyTierPermissions(this.tier);
    
    // Remove excessive permissions
    await this.removeExcessivePermissions();
  }
  
  /**
   * Add a feature's permissions to required permissions
   * @param feature - Feature to add permissions for
   */
  private addFeaturePermissions(feature: Feature): void {
    const featurePermissions = FEATURE_PERMISSIONS[feature];
    
    // Add permissions
    if (featurePermissions.permissions) {
      featurePermissions.permissions.forEach(permission => {
        if (!this.requiredPermissions.permissions?.includes(permission)) {
          this.requiredPermissions.permissions?.push(permission);
        }
      });
    }
    
    // Add origins
    if (featurePermissions.origins) {
      featurePermissions.origins.forEach(origin => {
        if (!this.requiredPermissions.origins?.includes(origin)) {
          this.requiredPermissions.origins?.push(origin);
        }
      });
    }
  }
  
  /**
   * Request permissions needed for the current tier and features
   * @returns True if permissions granted
   */
  private async requestRequiredPermissions(): Promise<boolean> {
    return this.requestPermissions(this.requiredPermissions);
  }
  
  /**
   * Request specific permissions
   * @param permissions - Permissions to request
   * @returns True if permissions granted
   */
  private async requestPermissions(permissions: PermissionRequest): Promise<boolean> {
    // Check if we already have these permissions
    const alreadyHave = await this.checkPermissions(permissions);
    if (alreadyHave) {
      return true;
    }
    
    // Request the permissions
    return new Promise<boolean>((resolve) => {
      chrome.permissions.request(permissions, (granted) => {
        resolve(granted);
      });
    });
  }
  
  /**
   * Check if we have specific permissions
   * @param permissions - Permissions to check
   * @returns True if we have all permissions
   */
  private async checkPermissions(permissions: PermissionRequest): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      chrome.permissions.contains(permissions, (result) => {
        resolve(result);
      });
    });
  }
  
  /**
   * Remove permissions that are no longer needed
   */
  private async removeExcessivePermissions(): Promise<void> {
    // Get current permissions
    const currentPermissions = await this.getCurrentPermissions();
    
    // Calculate excess permissions
    const excessPermissions: PermissionRequest = {
      permissions: [],
      origins: []
    };
    
    // Check for excessive permissions
    if (currentPermissions.permissions && this.requiredPermissions.permissions) {
      excessPermissions.permissions = currentPermissions.permissions.filter(
        p => !this.requiredPermissions.permissions?.includes(p)
      );
    }
    
    // Check for excessive origins
    if (currentPermissions.origins && this.requiredPermissions.origins) {
      excessPermissions.origins = currentPermissions.origins.filter(
        o => !this.requiredPermissions.origins?.includes(o)
      );
    }
    
    // Remove excess permissions if any
    if (
      (excessPermissions.permissions && excessPermissions.permissions.length > 0) || 
      (excessPermissions.origins && excessPermissions.origins.length > 0)
    ) {
      await this.removePermissions(excessPermissions);
    }
  }
  
  /**
   * Remove specific permissions
   * @param permissions - Permissions to remove
   */
  private async removePermissions(permissions: PermissionRequest): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      chrome.permissions.remove(permissions, (removed) => {
        resolve(removed);
      });
    });
  }
  
  /**
   * Get current permissions
   * This is a mock implementation since Chrome doesn't provide a direct way
   * to get all current permissions
   */
  private async getCurrentPermissions(): Promise<PermissionRequest> {
    // In a real implementation, you would track this state
    // For now, we'll assume we have permissions matching our manifest
    return {
      permissions: ['storage', 'alarms', 'proxy'],
      origins: [
        '*://*.gmail.com/*',
        '*://*.outlook.com/*',
        '*://*.protonmail.com/*',
        '*://*.onion/*',
        '*://meek.bamsoftware.com/*',
        '*://snowflake.bamsoftware.com/*'
      ]
    };
  }
  
  /**
   * Audit current permissions against the least privilege principle
   */
  private async auditPermissions(): Promise<void> {
    const currentPermissions = await this.getCurrentPermissions();
    
    // Convert to arrays for the auditor
    const requiredPermissionsArray = [
      ...(this.requiredPermissions.permissions || []),
      ...(this.requiredPermissions.origins || [])
    ];
    
    const currentPermissionsArray = [
      ...(currentPermissions.permissions || []),
      ...(currentPermissions.origins || [])
    ];
    
    // Audit permissions
    const auditResult = await this.securityAuditor.auditPermissions(
      requiredPermissionsArray,
      currentPermissionsArray
    );
    
    // Log audit results
    if (!auditResult.followsLeastPrivilege) {
      this.logger.warn('Permission audit failed - Excessive permissions:', auditResult.excessivePermissions);
      this.logger.info('Recommendations:', auditResult.recommendations);
    } else {
      this.logger.info('Permission audit passed - Follows least privilege principle');
    }
  }
  
  /**
   * Get active features
   * @returns Set of active features
   */
  getActiveFeatures(): Set<Feature> {
    return new Set(this.activeFeatures);
  }
  
  /**
   * Get currently required permissions
   * @returns Copy of current required permissions
   */
  getRequiredPermissions(): PermissionRequest {
    return {
      permissions: [...(this.requiredPermissions.permissions || [])],
      origins: [...(this.requiredPermissions.origins || [])]
    };
  }
} 