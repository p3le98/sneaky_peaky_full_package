/**
 * @file security-audit-logger.test.ts
 * @description Tests for the security audit logging system
 */

import { SecurityAuditLogger } from '../../crypto/security-audit-logger';
import { SecurityLevel } from '../../routing/smart-routing-manager';
import { withDebugSession } from '../../debug/ephemeral-debug';
import { EventType, SeverityLevel } from '../../crypto/types/audit';

describe('Security Audit Logger', () => {
  let auditLogger: SecurityAuditLogger;

  beforeEach(() => {
    auditLogger = new SecurityAuditLogger({
      securityLevel: SecurityLevel.MAXIMUM,
      enableTamperDetection: true,
      enableAuditTrail: true,
      enableEventSigning: true,
      useSecureStorage: true,
      retentionPeriod: 90
    });
  });

  describe('Initialization', () => {
    test('should initialize with correct security parameters', () => {
      const state = auditLogger.getState();
      expect(state.securityLevel).toBe(SecurityLevel.MAXIMUM);
      expect(state.enableTamperDetection).toBe(true);
      expect(state.enableAuditTrail).toBe(true);
      expect(state.enableEventSigning).toBe(true);
      expect(state.useSecureStorage).toBe(true);
      expect(state.retentionPeriod).toBe(90);
    });

    test('should initialize logger state', () => {
      const state = auditLogger.getState();
      expect(state.events).toBeDefined();
      expect(state.signatures).toBeDefined();
      expect(state.tamperChecks).toBeDefined();
    });
  });

  describe('Event Logging', () => {
    test('should log security event', async () => {
      const event = {
        eventType: EventType.AUTHENTICATION,
        severity: SeverityLevel.HIGH,
        details: {
          userId: 'test-user',
          action: 'login',
          ip: '127.0.0.1'
        },
        timestamp: Date.now()
      };

      const result = await auditLogger.logEvent(event);
      
      expect(result.success).toBe(true);
      expect(result.eventId).toBeDefined();
      expect(result.signature).toBeDefined();
    });

    test('should verify event integrity', async () => {
      const event = {
        eventType: EventType.AUTHORIZATION,
        severity: SeverityLevel.MEDIUM,
        details: {
          userId: 'test-user',
          action: 'permission-change',
          resource: 'admin-panel'
        },
        timestamp: Date.now()
      };

      const logResult = await auditLogger.logEvent(event);
      const verification = await auditLogger.verifyEvent(logResult.eventId!);
      
      expect(verification.success).toBe(true);
      expect(verification.integrityVerified).toBe(true);
    });
  });

  describe('Audit Trail', () => {
    test('should maintain chronological order', async () => {
      const events = [
        {
          eventType: EventType.AUTHENTICATION,
          severity: SeverityLevel.HIGH,
          details: { action: 'login' },
          timestamp: Date.now()
        },
        {
          eventType: EventType.AUTHORIZATION,
          severity: SeverityLevel.MEDIUM,
          details: { action: 'permission-change' },
          timestamp: Date.now() + 1000
        }
      ];

      for (const event of events) {
        await auditLogger.logEvent(event);
      }

      const trail = await auditLogger.getAuditTrail();
      
      expect(trail.events).toHaveLength(2);
      expect(trail.events[0].timestamp).toBeLessThan(trail.events[1].timestamp);
    });

    test('should enforce retention policy', async () => {
      const oldEvent = {
        eventType: EventType.AUTHENTICATION,
        severity: SeverityLevel.HIGH,
        details: { action: 'login' },
        timestamp: Date.now() - (91 * 24 * 60 * 60 * 1000) // 91 days old
      };

      await auditLogger.logEvent(oldEvent);
      await auditLogger.enforceRetentionPolicy();

      const trail = await auditLogger.getAuditTrail();
      expect(trail.events).not.toContainEqual(expect.objectContaining({
        timestamp: oldEvent.timestamp
      }));
    });
  });

  describe('Tamper Detection', () => {
    test('should detect event modification', async () => {
      const event = {
        eventType: EventType.AUTHENTICATION,
        severity: SeverityLevel.HIGH,
        details: {
          userId: 'test-user',
          action: 'login'
        },
        timestamp: Date.now()
      };

      const logResult = await auditLogger.logEvent(event);
      
      // Attempt to modify event
      const modifiedEvent = { ...event, severity: SeverityLevel.LOW };
      await auditLogger.updateEvent(logResult.eventId!, modifiedEvent);
      
      const verification = await auditLogger.verifyEvent(logResult.eventId!);
      expect(verification.success).toBe(false);
      expect(verification.error).toContain('tampered');
    });

    test('should detect chain tampering', async () => {
      const events = [
        {
          eventType: EventType.AUTHENTICATION,
          severity: SeverityLevel.HIGH,
          details: { action: 'login' },
          timestamp: Date.now()
        },
        {
          eventType: EventType.AUTHORIZATION,
          severity: SeverityLevel.MEDIUM,
          details: { action: 'permission-change' },
          timestamp: Date.now() + 1000
        }
      ];

      for (const event of events) {
        await auditLogger.logEvent(event);
      }

      // Attempt to modify chain
      await auditLogger.deleteEvent(events[0].timestamp);
      
      const verification = await auditLogger.verifyChain();
      expect(verification.success).toBe(false);
      expect(verification.error).toContain('chain');
    });
  });

  describe('Security', () => {
    test('should prevent unauthorized access', async () => {
      const event = {
        eventType: EventType.AUTHENTICATION,
        severity: SeverityLevel.HIGH,
        details: {
          userId: 'test-user',
          action: 'login'
        },
        timestamp: Date.now()
      };

      await auditLogger.logEvent(event);
      
      // Simulate unauthorized access
      auditLogger.setAuthorizationRequired(true);
      
      await expect(auditLogger.getAuditTrail()).rejects.toThrow('Unauthorized access');
    });

    test('should verify log integrity', async () => {
      const events = [
        {
          eventType: EventType.AUTHENTICATION,
          severity: SeverityLevel.HIGH,
          details: { action: 'login' },
          timestamp: Date.now()
        },
        {
          eventType: EventType.AUTHORIZATION,
          severity: SeverityLevel.MEDIUM,
          details: { action: 'permission-change' },
          timestamp: Date.now() + 1000
        }
      ];

      for (const event of events) {
        await auditLogger.logEvent(event);
      }

      const integrity = await auditLogger.verifyLogIntegrity();
      
      expect(integrity.success).toBe(true);
      expect(integrity.integrityVerified).toBe(true);
    });
  });

  describe('Debug Session', () => {
    test('should provide ephemeral debugging without persistence', async () => {
      const result = await withDebugSession(async (debugSession) => {
        // Record some debug info
        debugSession.recordEvent('audit', 'logging-start', {
          eventType: EventType.AUTHENTICATION,
          timestamp: Date.now()
        });
        
        // Log event
        const event = {
          eventType: EventType.AUTHENTICATION,
          severity: SeverityLevel.HIGH,
          details: {
            userId: 'test-user',
            action: 'login'
          },
          timestamp: Date.now()
        };
        
        await auditLogger.logEvent(event);
        
        // Record completion
        debugSession.recordEvent('audit', 'logging-complete', {
          eventType: EventType.AUTHENTICATION,
          success: true
        });
        
        // Verify events are recorded during session
        const events = debugSession.getEvents();
        expect(events.length).toBe(2);
        
        return true;
      }, 1); // 1 second session
      
      expect(result).toBe(true);
    });
  });
}); 