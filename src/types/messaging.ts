/**
 * Common type definitions for the messaging system
 */

import { SecurityLevel } from '../core/security-levels';

export enum MessagePriority {
  HIGH = 'HIGH',
  NORMAL = 'NORMAL',
  LOW = 'LOW'
}

export enum Protocol {
  TOR = 'TOR',
  MESH = 'MESH',
  DIRECT = 'DIRECT',
  TOR_LIGHT = 'TOR_LIGHT',
  I2P = 'I2P'
}

export enum DeliveryStatus {
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  READ = 'READ',
  FAILED = 'FAILED',
  PENDING = 'PENDING'
}

export interface TorMessage {
  content: string;
  destination: string;
  securityLevel?: SecurityLevel;
  metadata?: Record<string, any>;
}

export interface MeshMessage {
  content: string;
  destination: string;
  securityLevel?: SecurityLevel;
  metadata?: Record<string, any>;
}

export interface DeliveryStatusInfo {
  protocol: Protocol;
  status: DeliveryStatus;
  timestamp: Date;
  fallback?: boolean;
  metadata?: Record<string, any>;
}

/**
 * Network status information
 */
export interface NetworkStatus {
  isConnected: boolean;
  type: 'wifi' | 'cellular' | 'ethernet' | 'vpn' | 'unknown';
  strength: number; // 0-100
  isMeteringEnabled: boolean;
  isRoaming: boolean;
  // Added properties for routing
  internetAvailable: boolean;
  i2pAccessible: boolean;
  torAccessible: boolean;
  meshPeersAvailable: string[]; // Array of peer IDs
  speed?: {
    download: number; // in kbps
    upload: number; // in kbps
    latency: number; // in ms
  };
}

/**
 * Battery status information
 */
export interface BatteryStatus {
  level: number; // 0-1 where 1 is 100%
  isCharging: boolean;
  isLow: boolean; // true if battery < 20%
  isCritical: boolean; // true if battery < 10%
  remainingTime?: number; // in minutes
}

/**
 * Routing conditions for the smart routing manager
 */
export interface RoutingConditions {
  networkStatus?: NetworkStatus;
  batteryStatus?: BatteryStatus;
  trafficAnalysis?: TrafficAnalysisResult;
  censorshipDetection?: CensorshipDetectionResult;
}

/**
 * Traffic analysis result
 */
export interface TrafficAnalysisResult {
  patternDetected: boolean;
  potentialCorrelation: boolean;
  recommendedActions: string[];
  confidence?: number; // 0-1
  detectedPatterns?: string[];
  recommendations?: string[];
}

/**
 * Censorship detection result
 */
export interface CensorshipDetectionResult {
  censorshipDetected: boolean;
  blockedProtocols: Protocol[];
  recommendedBypass: Protocol | null;
  isCensored?: boolean;
  confidence?: number; // 0-1
  censoredProtocols?: Protocol[];
  recommendedCircumvention?: string[];
} 