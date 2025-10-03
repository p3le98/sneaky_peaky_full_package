/**
 * @file message-splitter.test.ts
 * @description Tests for the message splitting functionality (refactored to match implementation)
 */

import { MessageSplitter } from '../../crypto/message-splitter';

describe('Message Splitter', () => {
  let messageSplitter: MessageSplitter;

  beforeEach(() => {
    messageSplitter = new MessageSplitter({
      minParts: 2,
      maxParts: 5,
      addPadding: true,
      minPartSize: 512,
      randomizeOrder: true
    });
  });

  describe('Splitting and Reassembly', () => {
    test('should split and reassemble a message object', async () => {
      const message = { id: 'msg-1', content: 'Hello, world!', timestamp: Date.now() };
      const parts = await messageSplitter.splitMessage(message);
      expect(parts.length).toBeGreaterThan(1);
      const reassembled = await messageSplitter.reassembleMessage(parts);
      expect(reassembled).toBeDefined();
      expect(reassembled.id).toBe(message.id);
      expect(reassembled.content).toBe(message.content);
    });

    test('should handle out-of-order parts', async () => {
      const message = { id: 'msg-2', content: 'Out of order test', timestamp: Date.now() };
      const parts = await messageSplitter.splitMessage(message);
      const shuffled = [...parts].sort(() => Math.random() - 0.5);
      const reassembled = await messageSplitter.reassembleMessage(shuffled);
      expect(reassembled).toBeDefined();
      expect(reassembled.id).toBe(message.id);
      expect(reassembled.content).toBe(message.content);
    });

    test('should return null for missing parts', async () => {
      const message = { id: 'msg-3', content: 'Missing part test', timestamp: Date.now() };
      const parts = await messageSplitter.splitMessage(message);
      const incomplete = parts.slice(0, -1);
      const reassembled = await messageSplitter.reassembleMessage(incomplete);
      expect(reassembled).toBeNull();
    });
  });

  describe('Integrity and Tampering', () => {
    test('should throw on tampered part', async () => {
      const message = { id: 'msg-4', content: 'Tamper test', timestamp: Date.now() };
      const parts = await messageSplitter.splitMessage(message);
      parts[0].content = 'tampered';
      await expect(messageSplitter.reassembleMessage(parts)).rejects.toThrow('Message integrity verification failed');
    });
  });

  describe('Options', () => {
    test('should allow updating options', () => {
      messageSplitter.setOptions({ minParts: 3, maxParts: 6 });
      const options = messageSplitter.getOptions();
      expect(options.minParts).toBe(3);
      expect(options.maxParts).toBe(6);
    });
  });
}); 