/**
 * Tor Types and Interfaces
 * 
 * This file contains TypeScript type definitions for Tor-related functionality
 * in the Sneaky Peaky extension.
 */

/**
 * Tor transport types
 */
export enum TorTransportType {
  MEEK = 'meek',
  SNOWFLAKE = 'snowflake',
  DIRECT = 'direct'
}

/**
 * Tor circuit status
 */
export enum TorCircuitStatus {
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  FAILED = 'failed',
  CLOSED = 'closed'
}

/**
 * Tor connection configuration
 */
export interface TorConfig {
  transport: TorTransportType;
  bridgeAddress?: string;
  bridgePort?: number;
  bridgeType?: string;
  bridgeFingerprint?: string;
  useBridges: boolean;
  circuitRotationThreshold: number;
  stealthMode: boolean;
}

/**
 * Tor circuit information
 */
export interface TorCircuit {
  id: string;
  status: TorCircuitStatus;
  createdAt: number;
  messageCount: number;
  transport: TorTransportType;
  bridgeAddress?: string;
  bridgePort?: number;
  bridgeType?: string;
  bridgeFingerprint?: string;
}

/**
 * Tor bridge information
 */
export interface TorBridge {
  address: string;
  port: number;
  type: string;
  fingerprint?: string;
  lastUsed?: number;
  successCount: number;
  failureCount: number;
}

/**
 * Tor event types
 */
export enum TorEventType {
  CIRCUIT_CREATED = 'circuit_created',
  CIRCUIT_CONNECTED = 'circuit_connected',
  CIRCUIT_FAILED = 'circuit_failed',
  CIRCUIT_CLOSED = 'circuit_closed',
  CIRCUIT_ROTATED = 'circuit_rotated',
  BRIDGE_DISCOVERED = 'bridge_discovered',
  BRIDGE_FAILED = 'bridge_failed',
  TRANSPORT_CHANGED = 'transport_changed',
  CONNECTION_STATUS_CHANGED = 'connection_status_changed'
}

/**
 * Tor event data
 */
export interface TorEvent {
  type: TorEventType;
  timestamp: number;
  data: any;
}

/**
 * Tor connection status
 */
export interface TorConnectionStatus {
  connected: boolean;
  currentCircuit?: TorCircuit;
  messageCount: number;
  transport: TorTransportType;
  bridges: TorBridge[];
  lastRotation: number;
}

/**
 * Tor SMTP configuration
 */
export interface TorSmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
  useTor: boolean;
  circuitId?: string;
}

/**
 * Tor onion service discovery result
 */
export interface OnionServiceDiscovery {
  serviceId: string;
  address: string;
  ports: number[];
  publicKey?: string;
  lastUpdated: number;
}

/**
 * Tor stealth mode configuration
 */
export interface StealthModeConfig {
  enabled: boolean;
  mimicGmail: boolean;
  randomizeHeaders: boolean;
  timeVariance: number;
  userAgent: string;
}

/**
 * Tor error types
 */
export enum TorErrorType {
  CONNECTION_FAILED = 'connection_failed',
  CIRCUIT_FAILED = 'circuit_failed',
  BRIDGE_FAILED = 'bridge_failed',
  TRANSPORT_FAILED = 'transport_failed',
  SMTP_FAILED = 'smtp_failed',
  ONION_DISCOVERY_FAILED = 'onion_discovery_failed',
  STEALTH_MODE_FAILED = 'stealth_mode_failed'
}

/**
 * Tor error information
 */
export interface TorError {
  type: TorErrorType;
  message: string;
  timestamp: number;
  circuitId?: string;
  bridgeAddress?: string;
  transport?: TorTransportType;
} 