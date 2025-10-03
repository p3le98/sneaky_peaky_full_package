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
import { EventEmitter } from 'events';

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
  permissions: string[];
  origins: string[];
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
    permissions: ['notifications', 'storage'],
    origins: ['https://api.example.com']
  },
  enhanced: {
    permissions: ['notifications', 'storage', 'camera', 'microphone', 'geolocation'],
    origins: ['https://api.example.com', 'https://tor.example.com']
  },
  maximum: {
    permissions: ['notifications', 'storage', 'camera', 'microphone', 'geolocation', 'bluetooth', 'nfc', 'usb'],
    origins: ['https://api.example.com', 'https://tor.example.com', 'https://bridge.example.com']
  }
};

// Remove email-related origins
const ALLOWED_ORIGINS = [
  '*://*.sneaky-peaky.com/*',
  '*://localhost/*'
];

/**
 * Permission Hardening Implementation
 */
export class PermissionHardening extends EventEmitter {
  private tier: PermissionTier;
  private permissionManager: PermissionManager;
  private securityAuditor: SecurityAuditor;
  private requiredPermissions: PermissionRequest = {
    permissions: [],
    origins: []
  };
  
  /**
   * Create a new Permission Hardening instance
   * @param tier - Security tier
   */
  constructor(tier: PermissionTier = 'essential') {
    super();
    this.tier = tier;
    this.permissionManager = new PermissionManager();
    this.securityAuditor = new SecurityAuditor();
    
    // Initialize with tier-based permissions
    this.applyTierPermissions(tier);
    
    // Set up permission change listeners
    this.setupPermissionListeners();
  }
  
  /**
   * Set up listeners for permission changes
   */
  private setupPermissionListeners(): void {
    this.on('permissionRequested', async () => {
      await this.securityAuditor.auditPermissions(
        this.requiredPermissions.permissions,
        this.permissionManager.getExcessivePermissions()
      );
    });
  }
  
  /**
   * Apply permissions based on security tier
   * @param tier - Security tier
   */
  private applyTierPermissions(tier: PermissionTier): void {
    switch (tier) {
      case 'essential':
        this.requiredPermissions = {
          permissions: [
            'notifications',
            'storage'
          ],
          origins: [
            'https://api.example.com'
          ]
        };
        break;

      case 'enhanced':
        this.requiredPermissions = {
          permissions: [
            'notifications',
            'storage',
            'camera',
            'microphone',
            'geolocation'
          ],
          origins: [
            'https://api.example.com',
            'https://tor.example.com'
          ]
        };
        break;

      case 'maximum':
        this.requiredPermissions = {
          permissions: [
            'notifications',
            'storage',
            'camera',
            'microphone',
            'geolocation',
            'bluetooth',
            'nfc',
            'usb'
          ],
          origins: [
            'https://api.example.com',
            'https://tor.example.com',
            'https://bridge.example.com'
          ]
        };
        break;
    }

    // Update permission manager with new required permissions
    this.permissionManager.setRequiredPermissions(this.requiredPermissions.permissions);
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
   * Request required permissions for current tier
   */
  private async requestRequiredPermissions(): Promise<boolean> {
    try {
      // Set requested permissions to match required permissions
      this.permissionManager.setRequestedPermissions(this.requiredPermissions.permissions);
      
      // Check if we follow least privilege
      const followsLeastPrivilege = this.permissionManager.followsLeastPrivilege();
      
      this.emit('permissionRequested', { 
        tier: this.tier, 
        followsLeastPrivilege,
        recommendations: this.permissionManager.getRecommendations()
      });
      
      return followsLeastPrivilege;
    } catch (error) {
      this.emit('permissionError', { tier: this.tier, error });
      return false;
    }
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
   * Remove permissions that are not needed for current tier
   */
  private async removeExcessivePermissions(): Promise<void> {
    const excessivePermissions = this.permissionManager.getExcessivePermissions();

    if (excessivePermissions.length > 0) {
      // Update requested permissions to only include required ones
      this.permissionManager.setRequestedPermissions(this.requiredPermissions.permissions);
      this.emit('permissionsRemoved', { permissions: excessivePermissions });
    }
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