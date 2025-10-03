import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ChatInterface } from '../../src/chat/ChatInterface';
import { MessageManager } from '../../src/chat/MessageManager';
import { UIManager } from '../../src/chat/UIManager';

describe('User Layer (Chat) Tests', () => {
  let chatInterface: ChatInterface;
  let messageManager: MessageManager;
  let uiManager: UIManager;
  
  const testMessage = {
    id: 'msg-123',
    content: 'Test message content',
    timestamp: Date.now(),
    sender: 'user-1',
    recipient: 'user-2'
  };

  beforeEach(async () => {
    chatInterface = new ChatInterface();
    messageManager = new MessageManager();
    uiManager = new UIManager();
    await chatInterface.initialize();
    await messageManager.initialize();
    await uiManager.initialize();
  });

  afterEach(async () => {
    await chatInterface.cleanup();
    await messageManager.cleanup();
    await uiManager.cleanup();
  });

  describe('Message Display', () => {
    it('should display messages reliably', async () => {
      await messageManager.addMessage(testMessage);
      const displayed = await chatInterface.displayMessage(testMessage);
      
      expect(displayed).toBe(true);
      expect(await chatInterface.getMessageElement(testMessage.id)).toBeDefined();
    });

    it('should handle message updates', async () => {
      await messageManager.addMessage(testMessage);
      const updatedMessage = { ...testMessage, content: 'Updated content' };
      
      await messageManager.updateMessage(updatedMessage);
      const displayed = await chatInterface.displayMessage(updatedMessage);
      
      expect(displayed).toBe(true);
      expect(await chatInterface.getMessageContent(testMessage.id)).toBe('Updated content');
    });

    it('should handle message deletion', async () => {
      await messageManager.addMessage(testMessage);
      await messageManager.deleteMessage(testMessage.id);
      
      expect(await chatInterface.getMessageElement(testMessage.id)).toBeNull();
    });
  });

  describe('UI Stability', () => {
    it('should handle rapid message updates', async () => {
      const messages = Array(50).fill(testMessage).map((msg, i) => ({
        ...msg,
        id: `msg-${i}`,
        content: `Message ${i}`
      }));
      
      for (const message of messages) {
        await messageManager.addMessage(message);
        await chatInterface.displayMessage(message);
      }
      
      expect(await chatInterface.getMessageCount()).toBe(messages.length);
    });

    it('should handle concurrent operations', async () => {
      const operations = [
        () => messageManager.addMessage({ ...testMessage, id: 'msg-1' }),
        () => messageManager.addMessage({ ...testMessage, id: 'msg-2' }),
        () => messageManager.updateMessage({ ...testMessage, id: 'msg-1', content: 'Updated' }),
        () => messageManager.deleteMessage('msg-2')
      ];
      
      await Promise.all(operations.map(op => op()));
      expect(await chatInterface.getMessageCount()).toBe(1);
    });

    it('should maintain UI responsiveness', async () => {
      const start = performance.now();
      
      for (let i = 0; i < 100; i++) {
        await messageManager.addMessage({ ...testMessage, id: `msg-${i}` });
        await chatInterface.displayMessage({ ...testMessage, id: `msg-${i}` });
      }
      
      const duration = performance.now() - start;
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid messages gracefully', async () => {
      const invalidMessage = { ...testMessage, content: undefined };
      
      await expect(
        messageManager.addMessage(invalidMessage)
      ).rejects.toThrow();
      
      expect(await chatInterface.getMessageCount()).toBe(0);
    });

    it('should handle UI errors gracefully', async () => {
      // Simulate UI error
      await uiManager.simulateError();
      
      const message = await messageManager.addMessage(testMessage);
      expect(message).toBeDefined();
      expect(await chatInterface.isErrorState()).toBe(false);
    });
  });

  describe('Integration Tests', () => {
    it('should handle complete message lifecycle', async () => {
      // Add message
      await messageManager.addMessage(testMessage);
      expect(await chatInterface.getMessageCount()).toBe(1);
      
      // Update message
      const updated = { ...testMessage, content: 'Updated content' };
      await messageManager.updateMessage(updated);
      expect(await chatInterface.getMessageContent(testMessage.id)).toBe('Updated content');
      
      // Delete message
      await messageManager.deleteMessage(testMessage.id);
      expect(await chatInterface.getMessageCount()).toBe(0);
    });

    it('should maintain state consistency', async () => {
      const messages = Array(10).fill(testMessage).map((msg, i) => ({
        ...msg,
        id: `msg-${i}`,
        content: `Message ${i}`
      }));
      
      // Add messages
      for (const message of messages) {
        await messageManager.addMessage(message);
      }
      
      // Verify state
      expect(await chatInterface.getMessageCount()).toBe(messages.length);
      expect(await messageManager.getMessageCount()).toBe(messages.length);
      
      // Update messages
      for (const message of messages) {
        await messageManager.updateMessage({ ...message, content: `Updated ${message.content}` });
      }
      
      // Verify updates
      for (const message of messages) {
        expect(await chatInterface.getMessageContent(message.id)).toBe(`Updated Message ${message.id.split('-')[1]}`);
      }
    });
  });
}); 