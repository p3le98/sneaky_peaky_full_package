/**
 * @file audit.ts
 * @description Type definitions for security audit logging system
 */

import { SecurityLevel } from '../../routing/smart-routing-manager';

export enum SeverityLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export enum EventType {
  AUTHENTICATION = 'authentication',
  AUTHORIZATION = 'authorization',
  DATA_ACCESS = 'data-access',
  CONFIGURATION = 'configuration',
  SECURITY = 'security',
  SYSTEM = 'system'
}

export interface AuditEvent {
  eventType: EventType;
  severity: SeverityLevel;
  details: Record<string, any>;
  timestamp: number;
  eventId?: string;
  signature?: string;
}

export interface AuditLoggerConfig {
  securityLevel: SecurityLevel;
  enableTamperDetection: boolean;
  enableAuditTrail: boolean;
  enableEventSigning: boolean;
  useSecureStorage: boolean;
  retentionPeriod: number;
}

export interface AuditLoggerState {
  events: AuditEvent[];
  signatures: Map<string, string>;
  tamperChecks: Map<string, string>;
  securityLevel: SecurityLevel;
  enableTamperDetection: boolean;
  enableAuditTrail: boolean;
  enableEventSigning: boolean;
  useSecureStorage: boolean;
  retentionPeriod: number;
}

export interface AuditResult {
  success: boolean;
  eventId?: string;
  signature?: string;
  error?: string;
}

export interface VerificationResult {
  success: boolean;
  integrityVerified: boolean;
  error?: string;
}

export interface AuditTrail {
  events: AuditEvent[];
  chainHash: string;
  lastVerified: number;
} 