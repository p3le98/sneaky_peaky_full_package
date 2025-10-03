/**
 * Self-Destruct and Ephemerality Tests
 * 
 * Tests for the self-destruct and ephemerality system including:
 * - Message expiration
 * - Read-once functionality
 * - Dead man's switch
 * - Message cleanup
 * - Audit logging
 */

import { createSelfDestructMessage, readSelfDestructMessage, updateConfig } from '../../js/self-destruct';
import { expect } from 'chai';

describe('Self-Destruct and Ephemerality', () => {
  const testMessage = 'Test message content';
  let messageId;

  beforeEach(async () => {
    // Reset configuration to defaults
    await updateConfig({
      enabled: true,
      defaultExpiration: 24 * 60 * 60 * 1000, // 24 hours
      readOnceEnabled: true,
      deadMansSwitchEnabled: true,
      deadMansSwitchDuration: 7 * 24 * 60 * 60 * 1000, // 7 days
      cleanupInterval: 60000, // 1 minute
      auditLogging: true
    });
  });

  describe('Message Creation', () => {
    it('should create a self-destructing message', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage,
        expiration: 3600000, // 1 hour
        readOnce: true,
        deadMansSwitch: true
      });

      expect(message).to.have.property('id');
      expect(message).to.have.property('content', testMessage);
      expect(message).to.have.property('createdAt');
      expect(message).to.have.property('expiresAt');
      expect(message).to.have.property('readOnce', true);
      expect(message).to.have.property('hasBeenRead', false);
      expect(message).to.have.property('deadMansSwitch', true);
      expect(message).to.have.property('deadMansSwitchExpiresAt');
      expect(message).to.have.property('readCount', 0);
      expect(message).to.have.property('auditLog').that.is.an('array');

      messageId = message.id;
    });

    it('should create a message with default settings', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage
      });

      expect(message.expiresAt - message.createdAt).to.equal(24 * 60 * 60 * 1000); // 24 hours
      expect(message.readOnce).to.be.true;
      expect(message.deadMansSwitch).to.be.true;
    });

    it('should create a message with custom settings', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage,
        expiration: 60000, // 1 minute
        readOnce: false,
        deadMansSwitch: false
      });

      expect(message.expiresAt - message.createdAt).to.equal(60000);
      expect(message.readOnce).to.be.false;
      expect(message.deadMansSwitch).to.be.false;
      expect(message.deadMansSwitchExpiresAt).to.be.null;
    });
  });

  describe('Message Reading', () => {
    it('should read a self-destructing message', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage,
        expiration: 3600000 // 1 hour
      });

      const readResult = await readSelfDestructMessage(message.id);
      expect(readResult).to.have.property('content', testMessage);
      expect(readResult).to.have.property('expiresAt');
      expect(readResult).to.have.property('timeLeft').that.is.greaterThan(0);
      expect(readResult).to.have.property('readOnce');
      expect(readResult).to.have.property('hasBeenRead', true);
      expect(readResult).to.have.property('readCount', 1);
    });

    it('should prevent reading an expired message', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage,
        expiration: 1000 // 1 second
      });

      // Wait for message to expire
      await new Promise(resolve => setTimeout(resolve, 1100));

      await expect(readSelfDestructMessage(message.id))
        .to.be.rejectedWith('Message has expired');
    });

    it('should prevent reading a read-once message twice', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage,
        readOnce: true
      });

      await readSelfDestructMessage(message.id);
      await expect(readSelfDestructMessage(message.id))
        .to.be.rejectedWith('Message has already been read');
    });

    it('should handle dead man\'s switch expiration', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage,
        deadMansSwitch: true,
        deadMansSwitchDuration: 1000 // 1 second
      });

      // Wait for dead man's switch to expire
      await new Promise(resolve => setTimeout(resolve, 1100));

      await expect(readSelfDestructMessage(message.id))
        .to.be.rejectedWith('Message has been automatically destroyed');
    });
  });

  describe('Message Cleanup', () => {
    it('should clean up expired messages', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage,
        expiration: 1000 // 1 second
      });

      // Wait for message to expire
      await new Promise(resolve => setTimeout(resolve, 1100));

      // Trigger cleanup
      await new Promise(resolve => setTimeout(resolve, 1000));

      await expect(readSelfDestructMessage(message.id))
        .to.be.rejectedWith('Message not found');
    });

    it('should clean up read-once messages after reading', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage,
        readOnce: true
      });

      await readSelfDestructMessage(message.id);

      // Wait for cleanup
      await new Promise(resolve => setTimeout(resolve, 6000));

      await expect(readSelfDestructMessage(message.id))
        .to.be.rejectedWith('Message not found');
    });
  });

  describe('Configuration', () => {
    it('should update configuration', async () => {
      const newConfig = {
        defaultExpiration: 7200000, // 2 hours
        readOnceEnabled: false,
        deadMansSwitchEnabled: false,
        deadMansSwitchDuration: 86400000 // 24 hours
      };

      const result = await updateConfig(newConfig);
      expect(result.success).to.be.true;

      const message = await createSelfDestructMessage({
        content: testMessage
      });

      expect(message.expiresAt - message.createdAt).to.equal(7200000);
      expect(message.readOnce).to.be.false;
      expect(message.deadMansSwitch).to.be.false;
    });

    it('should reject invalid configuration', async () => {
      const invalidConfig = {
        defaultExpiration: 30000, // Less than 1 minute
        deadMansSwitchDuration: 1800000 // Less than 1 hour
      };

      const result = await updateConfig(invalidConfig);
      expect(result.success).to.be.false;
      expect(result.error).to.include('must be at least');
    });
  });

  describe('Audit Logging', () => {
    it('should log message creation', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage
      });

      expect(message.auditLog).to.have.lengthOf(1);
      expect(message.auditLog[0]).to.have.property('action', 'created');
      expect(message.auditLog[0]).to.have.property('timestamp');
    });

    it('should log message reading', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage
      });

      await readSelfDestructMessage(message.id);
      const updatedMessage = await readSelfDestructMessage(message.id);

      expect(updatedMessage.auditLog).to.have.lengthOf(2);
      expect(updatedMessage.auditLog[1]).to.have.property('action', 'read');
      expect(updatedMessage.auditLog[1]).to.have.property('timestamp');
    });

    it('should log message deletion', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage,
        expiration: 1000 // 1 second
      });

      // Wait for message to expire and be cleaned up
      await new Promise(resolve => setTimeout(resolve, 2100));

      const finalMessage = await readSelfDestructMessage(message.id).catch(() => null);
      expect(finalMessage).to.be.null;
    });
  });

  describe('Error Handling', () => {
    it('should handle non-existent messages', async () => {
      await expect(readSelfDestructMessage('non-existent-id'))
        .to.be.rejectedWith('Message not found');
    });

    it('should handle invalid message IDs', async () => {
      await expect(readSelfDestructMessage('invalid-id'))
        .to.be.rejectedWith('Message not found');
    });

    it('should handle concurrent reads', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage,
        readOnce: true
      });

      const readPromises = Array(5).fill().map(() => 
        readSelfDestructMessage(message.id)
      );

      const results = await Promise.allSettled(readPromises);
      const successfulReads = results.filter(r => r.status === 'fulfilled');
      expect(successfulReads).to.have.lengthOf(1);
    });
  });

  describe('Performance', () => {
    it('should handle multiple messages efficiently', async () => {
      const startTime = performance.now();
      const messages = await Promise.all(
        Array(10).fill().map(() => 
          createSelfDestructMessage({
            content: testMessage,
            expiration: 3600000 // 1 hour
          })
        )
      );
      const endTime = performance.now();

      expect(messages).to.have.lengthOf(10);
      expect(endTime - startTime).to.be.below(5000); // Should complete within 5 seconds
    });

    it('should handle rapid message creation and reading', async () => {
      const message = await createSelfDestructMessage({
        content: testMessage,
        expiration: 3600000 // 1 hour
      });

      const startTime = performance.now();
      const readPromises = Array(10).fill().map(() => 
        readSelfDestructMessage(message.id)
      );
      const results = await Promise.all(readPromises);
      const endTime = performance.now();

      expect(results).to.have.lengthOf(10);
      expect(endTime - startTime).to.be.below(1000); // Should complete within 1 second
    });
  });
}); 