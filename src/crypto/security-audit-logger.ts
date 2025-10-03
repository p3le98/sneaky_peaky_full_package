/**
 * @file security-audit-logger.ts
 * @description Implementation of the security audit logging system
 */

import { 
  AuditEvent, 
  AuditLoggerConfig, 
  AuditLoggerState, 
  AuditResult, 
  AuditTrail, 
  EventType, 
  SeverityLevel, 
  VerificationResult 
} from './types/audit';
import { SecurityLevel } from '../routing/smart-routing-manager';
import { SecureStorage } from './secure-storage';
import { createHash } from 'crypto';

export class SecurityAuditLogger {
  private state: AuditLoggerState;
  private storage: SecureStorage;
  private authorizationRequired: boolean = false;

  constructor(config: AuditLoggerConfig) {
    this.state = {
      events: [],
      signatures: new Map(),
      tamperChecks: new Map(),
      securityLevel: config.securityLevel,
      enableTamperDetection: config.enableTamperDetection,
      enableAuditTrail: config.enableAuditTrail,
      enableEventSigning: config.enableEventSigning,
      useSecureStorage: config.useSecureStorage,
      retentionPeriod: config.retentionPeriod
    };

    this.storage = new SecureStorage({
      securityLevel: config.securityLevel,
      enableEncryption: true,
      enableCompression: true
    });
  }

  public getState(): AuditLoggerState {
    return { ...this.state };
  }

  public setAuthorizationRequired(required: boolean): void {
    this.authorizationRequired = required;
  }

  public async logEvent(event: Partial<AuditEvent> & { eventType: EventType }): Promise<AuditResult> {
    if (this.authorizationRequired) {
      return {
        success: false,
        error: 'Unauthorized access'
      };
    }

    const fullEvent: AuditEvent = {
      eventType: event.eventType,
      severity: event.severity || SeverityLevel.MEDIUM,
      details: event.details || {},
      timestamp: event.timestamp || Date.now(),
      eventId: this.generateEventId()
    };

    if (this.state.enableEventSigning) {
      fullEvent.signature = this.signEvent(fullEvent);
    }

    this.state.events.push(fullEvent);
    
    if (this.state.enableTamperDetection) {
      this.updateTamperChecks();
    }

    if (this.state.useSecureStorage) {
      await this.persistEvent(fullEvent);
    }

    return {
      success: true,
      eventId: fullEvent.eventId,
      signature: fullEvent.signature
    };
  }

  public async verifyEvent(eventId: string): Promise<VerificationResult> {
    const event = this.state.events.find(e => e.eventId === eventId);
    if (!event) {
      return {
        success: false,
        integrityVerified: false,
        error: 'Event not found'
      };
    }

    if (this.state.enableEventSigning && event.signature) {
      const currentSignature = this.signEvent(event);
      if (currentSignature !== event.signature) {
        return {
          success: false,
          integrityVerified: false,
          error: 'Event has been tampered with'
        };
      }
    }

    return {
      success: true,
      integrityVerified: true
    };
  }

  public async getAuditTrail(): Promise<AuditTrail> {
    if (this.authorizationRequired) {
      throw new Error('Unauthorized access');
    }

    const events = [...this.state.events].sort((a, b) => a.timestamp - b.timestamp);
    const chainHash = this.calculateChainHash(events);

    return {
      events,
      chainHash,
      lastVerified: Date.now()
    };
  }

  public async enforceRetentionPolicy(): Promise<void> {
    const cutoffTime = Date.now() - (this.state.retentionPeriod * 24 * 60 * 60 * 1000);
    this.state.events = this.state.events.filter(event => event.timestamp >= cutoffTime);
    
    if (this.state.useSecureStorage) {
      await this.persistState();
    }
  }

  public async updateEvent(eventId: string, updatedEvent: Partial<AuditEvent>): Promise<AuditResult> {
    const index = this.state.events.findIndex(e => e.eventId === eventId);
    if (index === -1) {
      return {
        success: false,
        error: 'Event not found'
      };
    }

    const originalEvent = this.state.events[index];
    const newEvent = { ...originalEvent, ...updatedEvent };

    if (this.state.enableEventSigning) {
      newEvent.signature = this.signEvent(newEvent);
    }

    this.state.events[index] = newEvent;
    
    if (this.state.enableTamperDetection) {
      this.updateTamperChecks();
    }

    if (this.state.useSecureStorage) {
      await this.persistState();
    }

    return {
      success: true,
      eventId: newEvent.eventId,
      signature: newEvent.signature
    };
  }

  public async deleteEvent(timestamp: number): Promise<AuditResult> {
    const index = this.state.events.findIndex(e => e.timestamp === timestamp);
    if (index === -1) {
      return {
        success: false,
        error: 'Event not found'
      };
    }

    this.state.events.splice(index, 1);
    
    if (this.state.enableTamperDetection) {
      this.updateTamperChecks();
    }

    if (this.state.useSecureStorage) {
      await this.persistState();
    }

    return { success: true };
  }

  public async verifyChain(): Promise<VerificationResult> {
    const events = [...this.state.events].sort((a, b) => a.timestamp - b.timestamp);
    const currentHash = this.calculateChainHash(events);
    const storedHash = this.state.tamperChecks.get('chain');

    if (!storedHash || currentHash !== storedHash) {
      return {
        success: false,
        integrityVerified: false,
        error: 'Audit chain has been tampered with'
      };
    }

    return {
      success: true,
      integrityVerified: true
    };
  }

  public async verifyLogIntegrity(): Promise<VerificationResult> {
    const chainVerification = await this.verifyChain();
    if (!chainVerification.success) {
      return chainVerification;
    }

    for (const event of this.state.events) {
      const eventVerification = await this.verifyEvent(event.eventId!);
      if (!eventVerification.success) {
        return eventVerification;
      }
    }

    return {
      success: true,
      integrityVerified: true
    };
  }

  private generateEventId(): string {
    return createHash('sha256')
      .update(Date.now().toString() + Math.random().toString())
      .digest('hex');
  }

  private signEvent(event: AuditEvent): string {
    const eventString = JSON.stringify({
      eventType: event.eventType,
      severity: event.severity,
      details: event.details,
      timestamp: event.timestamp
    });

    return createHash('sha256')
      .update(eventString)
      .digest('hex');
  }

  private calculateChainHash(events: AuditEvent[]): string {
    const eventHashes = events.map(event => this.signEvent(event));
    return createHash('sha256')
      .update(eventHashes.join(''))
      .digest('hex');
  }

  private updateTamperChecks(): void {
    const events = [...this.state.events].sort((a, b) => a.timestamp - b.timestamp);
    const chainHash = this.calculateChainHash(events);
    this.state.tamperChecks.set('chain', chainHash);
  }

  private async persistEvent(event: AuditEvent): Promise<void> {
    await this.storage.set(`event:${event.eventId}`, JSON.stringify(event));
  }

  private async persistState(): Promise<void> {
    await this.storage.set('audit:state', JSON.stringify({
      events: this.state.events,
      signatures: Array.from(this.state.signatures.entries()),
      tamperChecks: Array.from(this.state.tamperChecks.entries())
    }));
  }
} 