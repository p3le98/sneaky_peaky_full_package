/**
 * Message Utilities
 * 
 * Utility functions for message formatting, processing, and security.
 */

import { isFeatureLoaded } from '../../js/feature-loader.js';

/**
 * Prepares a message for sending with appropriate security measures
 * based on the current security tier
 * 
 * @param {Object} message - The message object to prepare
 * @param {string} message.content - The message content
 * @param {string} message.sender - The sender ID
 * @param {string} message.recipient - The recipient ID
 * @param {Object} options - Optional configuration
 * @returns {Object} The prepared message
 */
export async function prepareMessage(message, options = {}) {
  const { content, sender, recipient } = message;
  const preparedMessage = {
    ...message,
    timestamp: Date.now(),
    id: generateMessageId(),
    metadata: {
      clientVersion: '1.0.0',
      prepared: Date.now()
    }
  };

  // Apply message padding if the feature is loaded
  if (isFeatureLoaded('message-padding')) {
    try {
      // Dynamically import the message padding module
      const messagePaddingModule = await import('./message-padding.js');
      const paddingApi = await messagePaddingModule.loadFeature();
      
      // Convert message to JSON and pad it
      const messageJson = JSON.stringify(preparedMessage);
      const encodedMessage = new TextEncoder().encode(messageJson);
      const paddedMessage = paddingApi.padMessage(encodedMessage, options.padding);
      
      // Store original length for later unpadding
      preparedMessage.metadata.originalLength = encodedMessage.length;
      preparedMessage.metadata.padded = true;
      
      // Convert padded message to base64 for transport
      preparedMessage.paddedContent = arrayBufferToBase64(paddedMessage);
      
      // Log padding statistics
      const stats = paddingApi.getMessagePaddingStats(encodedMessage);
      console.debug('Message padding applied:', stats);
      
      return preparedMessage;
    } catch (error) {
      console.error('Failed to apply message padding:', error);
      // Continue without padding if it fails
    }
  }
  
  // Return the message without padding if the feature isn't available
  return preparedMessage;
}

/**
 * Processes a received message, applying necessary security measures
 * 
 * @param {Object} message - The received message
 * @returns {Object} The processed message
 */
export async function processReceivedMessage(message) {
  // Handle padded messages
  if (message.metadata?.padded && message.paddedContent) {
    try {
      // Dynamically import the message padding module
      const messagePaddingModule = await import('./message-padding.js');
      const paddingApi = await messagePaddingModule.loadFeature();
      
      // Convert base64 to array buffer and unpad
      const paddedData = base64ToArrayBuffer(message.paddedContent);
      const originalLength = message.metadata.originalLength;
      const unpaddedData = paddingApi.unpadMessage(paddedData, originalLength);
      
      // Parse the unpadded JSON data
      const jsonString = new TextDecoder().decode(unpaddedData);
      const originalMessage = JSON.parse(jsonString);
      
      return {
        ...message,
        ...originalMessage
      };
    } catch (error) {
      console.error('Failed to unpad message:', error);
      // Return the message as-is if unpadding fails
      return message;
    }
  }
  
  // Return the message as-is if it's not padded
  return message;
}

/**
 * Generates a unique message ID
 * @returns {string} A unique message ID
 */
function generateMessageId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

/**
 * Converts an ArrayBuffer to a Base64 string
 * @param {ArrayBuffer} buffer - The buffer to convert
 * @returns {string} The Base64 string
 */
function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Converts a Base64 string to an ArrayBuffer
 * @param {string} base64 - The Base64 string to convert
 * @returns {ArrayBuffer} The array buffer
 */
function base64ToArrayBuffer(base64) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
} 