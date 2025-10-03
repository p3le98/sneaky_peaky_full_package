/**
 * Tests for the message padding feature
 */

import { padMessage, unpadMessage, loadFeature } from '../message-padding.js';

describe('Message Padding Feature', () => {
  let paddingApi;

  beforeAll(async () => {
    // Load the feature and get the API
    paddingApi = await loadFeature();
  });

  test('should pad a string message to the next block size', () => {
    const message = 'This is a test message';
    const blockSize = 64;
    
    const padded = paddingApi.padMessage(message, { blockSize });
    
    // Check that the padded message is the correct length
    expect(padded.length).toBe(blockSize);
    
    // Verify we can recover the original message
    const messageBytes = new TextEncoder().encode(message);
    const unpadded = paddingApi.unpadMessage(padded, messageBytes.length);
    const recoveredMessage = new TextDecoder().decode(unpadded);
    
    expect(recoveredMessage).toBe(message);
  });

  test('should pad a Uint8Array message to the next block size', () => {
    const messageText = 'This is a binary message test';
    const messageBytes = new TextEncoder().encode(messageText);
    const blockSize = 128;
    
    const padded = paddingApi.padMessage(messageBytes, { blockSize });
    
    // Check that the padded message is the correct length
    expect(padded.length).toBe(blockSize);
    
    // Verify we can recover the original message
    const unpadded = paddingApi.unpadMessage(padded, messageBytes.length);
    const recoveredMessage = new TextDecoder().decode(unpadded);
    
    expect(recoveredMessage).toBe(messageText);
  });

  test('should return padding statistics', () => {
    const message = 'Hello world';
    const stats = paddingApi.getMessagePaddingStats(message, 64);
    
    expect(stats).toEqual({
      originalSize: 11, // Length of "Hello world"
      paddedSize: 64,   // Our block size
      paddingSize: 53,  // Difference
      paddingPercentage: 83 // Rounded percentage of padding
    });
  });
  
  test('should handle empty messages', () => {
    const emptyMessage = '';
    const padded = paddingApi.padMessage(emptyMessage);
    
    // Even empty messages should be padded to at least the block size
    expect(padded.length).toBe(256); // Default block size
    
    const unpadded = paddingApi.unpadMessage(padded, 0);
    expect(unpadded.length).toBe(0);
  });
  
  test('should use random padding by default', () => {
    const message = 'Test message';
    const blockSize = 64;
    
    // Pad the same message twice
    const padded1 = paddingApi.padMessage(message, { blockSize });
    const padded2 = paddingApi.padMessage(message, { blockSize });
    
    // The padded messages should be the same length
    expect(padded1.length).toBe(padded2.length);
    
    // But the content should be different (random padding)
    let allSame = true;
    const messageBytes = new TextEncoder().encode(message);
    
    for (let i = messageBytes.length; i < blockSize; i++) {
      if (padded1[i] !== padded2[i]) {
        allSame = false;
        break;
      }
    }
    
    // It's extremely unlikely the random padding would be identical
    expect(allSame).toBe(false);
  });
  
  test('should use consistent padding when random is disabled', () => {
    const message = 'Test message';
    const blockSize = 64;
    
    // Pad the same message twice with non-random padding
    const padded1 = paddingApi.padMessage(message, { blockSize, randomPadding: false });
    const padded2 = paddingApi.padMessage(message, { blockSize, randomPadding: false });
    
    // The padded messages should be identical
    expect(new Uint8Array(padded1)).toEqual(new Uint8Array(padded2));
  });
}); 