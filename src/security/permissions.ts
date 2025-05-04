/**
 * @fileoverview Permission Manager for fine-grained permission control
 * 
 * Security Controls:
 * - NIST 800-53 AC-3: Access Enforcement
 * - NIST 800-53 AC-6: Least Privilege
 */

// Define Chrome permissions interface
interface Chrome {
  runtime: {
    sendMessage: (message: any) => void;
  };
  permissions: {
    onAdded: {
      addListener: (callback: (permissions: PermissionRequest) => void) => void;
    };
    onRemoved: {
      addListener: (callback: (permissions: PermissionRequest) => void) => void;
    };
    contains: (permissions: PermissionRequest, callback: (result: boolean) => void) => void;
    request: (permissions: PermissionRequest, callback: (granted: boolean) => void) => void;
    getAll: (callback: (permissions: PermissionRequest) => void) => void;
    remove: (permissions: PermissionRequest, callback: (removed: boolean) => void) => void;
  };
}

// Add the chrome variable with the defined type
declare const chrome: Chrome;

/**
 * Permission Management System
 * 
 * This module handles all aspects of permission management for the extension,
 * including requesting, checking, removing, and auditing permissions.
 */

/**
 * Type definitions for permission-related data structures
 */
export interface PermissionRequest {
  permissions?: string[];
  origins?: string[];
}

export interface PermissionChangeEvent {
  type: 'added' | 'removed';
  permissions: string[];
  origins: string[];
}

/**
 * Permission types
 */
export type Permission =
  | 'STORAGE'
  | 'NOTIFICATIONS'
  | 'BACKGROUND'
  | 'NETWORK'
  | 'SECURE_CHAT'
  | 'FILE_SHARING'
  | 'VOICE_CALL'
  | 'VIDEO_CALL'
  | 'TOR_NETWORK'
  | 'PROXY';

/**
 * Permission definitions
 */
export const PERMISSIONS: Record<Permission, {
  permissions?: string[];
  origins?: string[];
}> = {
  STORAGE: {
    permissions: ['storage']
  },
  NOTIFICATIONS: {
    permissions: ['notifications']
  },
  BACKGROUND: {
    permissions: ['background']
  },
  NETWORK: {
    permissions: ['webRequest', 'webRequestBlocking']
  },
  SECURE_CHAT: {
    permissions: ['chat'],
    origins: ['*://*.sneaky-peaky.com/*']
  },
  FILE_SHARING: {
    permissions: ['fileSystem'],
    origins: ['*://*.sneaky-peaky.com/*']
  },
  VOICE_CALL: {
    permissions: ['microphone'],
    origins: ['*://*.sneaky-peaky.com/*']
  },
  VIDEO_CALL: {
    permissions: ['camera', 'microphone'],
    origins: ['*://*.sneaky-peaky.com/*']
  },
  TOR_NETWORK: {
    permissions: ['proxy'],
    origins: ['*://*.onion/*']
  },
  PROXY: {
    permissions: ['proxy'],
    origins: ['<all_urls>']
  }
};

/**
 * High-level operation types that map to specific permissions
 */
export type OperationType = 
  | 'USE_TOR_NETWORK'
  | 'ACCESS_GMAIL'
  | 'ACCESS_OUTLOOK'
  | 'ACCESS_PROTONMAIL'
  | 'SECURE_EMAIL_SENDING'
  | 'READ_CONTACTS'
  | 'MODIFY_HEADERS'
  | 'NETWORK_ACCESS';

/**
 * Manager class for handling all permission-related operations
 */
export class PermissionManager {
  private permissionListeners: ((event: PermissionChangeEvent) => void)[] = [];
  
  /**
   * Maps high-level operations to the specific Chrome permissions they require
   */
  private readonly operationPermissionMap: Record<OperationType, PermissionRequest> = {
    USE_TOR_NETWORK: {
      permissions: ['proxy']
    },
    ACCESS_GMAIL: {
      origins: ['*://*.gmail.com/*']
    },
    ACCESS_OUTLOOK: {
      origins: ['*://*.outlook.com/*']
    },
    ACCESS_PROTONMAIL: {
      origins: ['*://*.protonmail.com/*']
    },
    SECURE_EMAIL_SENDING: {
      permissions: ['storage', 'notifications', 'proxy'],
      origins: ['*://*.gmail.com/*', '*://*.outlook.com/*', '*://*.protonmail.com/*']
    },
    READ_CONTACTS: {
      permissions: ['contacts']
    },
    MODIFY_HEADERS: {
      permissions: ['webRequest', 'webRequestBlocking']
    },
    NETWORK_ACCESS: {
      permissions: ['webRequest']
    }
  };
  
  constructor() {
    this.setupListeners();
  }
  
  /**
   * Set up permission change listeners
   */
  private setupListeners(): void {
    chrome.permissions.onAdded.addListener((permissions) => {
      this.notifyListeners({
        type: 'added',
        permissions: permissions.permissions || [],
        origins: permissions.origins || []
      });
    });
    
    chrome.permissions.onRemoved.addListener((permissions) => {
      this.notifyListeners({
        type: 'removed',
        permissions: permissions.permissions || [],
        origins: permissions.origins || []
      });
    });
  }
  
  /**
   * Checks if the extension has permissions to perform a specific operation
   * 
   * @param operation - The high-level operation to check
   * @returns A promise resolving to true if permission exists, false otherwise
   */
  async canPerformOperation(operation: OperationType): Promise<boolean> {
    const requiredPermissions = this.operationPermissionMap[operation];
    if (!requiredPermissions) {
      console.error(`Unknown operation: ${operation}`);
      return false;
    }
    
    return new Promise<boolean>((resolve) => {
      chrome.permissions.contains(requiredPermissions, (result) => {
        resolve(result);
      });
    });
  }
  
  /**
   * Requests permissions needed for a specific operation
   * 
   * @param operation - The high-level operation requiring permissions
   * @returns A promise resolving to true if granted, false if denied
   */
  async requestPermission(operation: OperationType): Promise<boolean> {
    const requiredPermissions = this.operationPermissionMap[operation];
    if (!requiredPermissions) {
      console.error(`Unknown operation: ${operation}`);
      return false;
    }
    
    return new Promise<boolean>((resolve) => {
      chrome.permissions.request(requiredPermissions, (granted) => {
        resolve(granted);
      });
    });
  }
  
  /**
   * Gets all currently granted permissions
   * 
   * @returns A promise resolving to the current permissions
   */
  async getAllPermissions(): Promise<PermissionRequest> {
    return new Promise<PermissionRequest>((resolve) => {
      chrome.permissions.getAll((permissions) => {
        resolve({
          permissions: permissions.permissions || [],
          origins: permissions.origins || []
        });
      });
    });
  }
  
  /**
   * Removes a specific permission
   * 
   * @param operation - The operation whose permissions to remove
   * @returns A promise resolving to true if removed, false otherwise
   */
  async removePermission(operation: OperationType): Promise<boolean> {
    const permissionsToRemove = this.operationPermissionMap[operation];
    if (!permissionsToRemove) {
      console.error(`Unknown operation: ${operation}`);
      return false;
    }
    
    return new Promise<boolean>((resolve) => {
      chrome.permissions.remove(permissionsToRemove, (removed) => {
        resolve(removed);
      });
    });
  }
  
  /**
   * Audits all current permissions and removes any that aren't required
   * 
   * @param requiredPermissions - The permissions that should be kept
   * @returns A promise resolving to the unnecessary permissions that were removed
   */
  async auditAndRevokeUnnecessaryPermissions(
    requiredPermissions: PermissionRequest
  ): Promise<PermissionRequest> {
    const currentPermissions = await this.getAllPermissions();
    
    // Determine which permissions are unnecessary
    const unnecessaryPermissions: string[] = [];
    const unnecessaryOrigins: string[] = [];
    
    // Check permissions
    if (currentPermissions.permissions && requiredPermissions.permissions) {
      for (const permission of currentPermissions.permissions) {
        if (!requiredPermissions.permissions.includes(permission)) {
          unnecessaryPermissions.push(permission);
        }
      }
    }
    
    // Check origins
    if (currentPermissions.origins && requiredPermissions.origins) {
      for (const origin of currentPermissions.origins) {
        if (!requiredPermissions.origins.includes(origin)) {
          unnecessaryOrigins.push(origin);
        }
      }
    }
    
    // If there are unnecessary permissions, remove them
    if (unnecessaryPermissions.length > 0 || unnecessaryOrigins.length > 0) {
      const permissionsToRemove: PermissionRequest = {
        permissions: unnecessaryPermissions,
        origins: unnecessaryOrigins
      };
      
      await new Promise<boolean>((resolve) => {
        chrome.permissions.remove(permissionsToRemove, (removed) => {
          resolve(removed);
        });
      });
      
      return permissionsToRemove;
    }
    
    return { permissions: [], origins: [] };
  }
  
  /**
   * Adds a listener for permission changes
   * 
   * @param listener - The function to call when permissions change
   */
  addPermissionChangeListener(listener: (event: PermissionChangeEvent) => void): void {
    this.permissionListeners.push(listener);
  }
  
  /**
   * Removes a previously added permission change listener
   * 
   * @param listener - The listener to remove
   */
  removePermissionChangeListener(listener: (event: PermissionChangeEvent) => void): void {
    const index = this.permissionListeners.indexOf(listener);
    if (index !== -1) {
      this.permissionListeners.splice(index, 1);
    }
  }
  
  /**
   * Notifies all listeners of a permission change
   * 
   * @param event - The permission change event
   */
  private notifyListeners(event: PermissionChangeEvent): void {
    for (const listener of this.permissionListeners) {
      listener(event);
    }
  }
} 