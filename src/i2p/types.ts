/**
 * @file I2P types and interfaces
 * @description Type definitions for the I2P network implementation
 */

import { SecurityLevel } from '../routing/smart-routing-manager';

/**
 * I2P connection status
 */
export enum I2PStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error'
}

/**
 * I2P connection options
 */
export interface I2POptions {
  /** Use built-in I2P router (if false, connects to external router) */
  useInternalRouter: boolean;
  
  /** Address of external I2P router if using one */
  externalRouterAddress?: string;
  
  /** Port of external I2P router if using one */
  externalRouterPort?: number;
  
  /** Number of tunnels to create */
  tunnelQuantity: number;
  
  /** Length of tunnels (number of hops) */
  tunnelLength: number;
  
  /** Tunnel backup quantity */
  tunnelBackupQuantity: number;
  
  /** Automatically reconnect on failure */
  autoReconnect: boolean;
  
  /** Connection timeout in milliseconds */
  connectionTimeout: number;
  
  /** Allow communication with clearnet */
  allowClearnetConnections: boolean;
  
  /** Whether to enable traffic pattern normalization */
  enableTrafficNormalization: boolean;
  
  /** Security level for traffic normalization */
  securityLevel: SecurityLevel;
}

/**
 * Default I2P configuration
 */
export const DEFAULT_I2P_OPTIONS: I2POptions = {
  useInternalRouter: true,
  tunnelQuantity: 3,
  tunnelLength: 3,
  tunnelBackupQuantity: 1,
  autoReconnect: true,
  connectionTimeout: 60000,
  allowClearnetConnections: false,
  enableTrafficNormalization: true,
  securityLevel: SecurityLevel.STANDARD
};

/**
 * I2P destination (address)
 */
export interface I2PDestination {
  /** Base64 representation of destination */
  base64: string;
  
  /** Hash of destination */
  hash: string;
  
  /** Human-readable name (if available) */
  name?: string;
}

/**
 * I2P tunnel information
 */
export interface I2PTunnel {
  /** Unique tunnel ID */
  id: string;
  
  /** Tunnel gateway */
  gateway: string;
  
  /** Tunnel endpoint */
  endpoint: string;
  
  /** Number of hops in the tunnel */
  length: number;
  
  /** Tunnel creation time */
  createdAt: number;
  
  /** Tunnel expiration time */
  expiresAt: number;
  
  /** Traffic statistics */
  stats: {
    messagesSent: number;
    messagesReceived: number;
    bytesIn: number;
    bytesOut: number;
  };
} 