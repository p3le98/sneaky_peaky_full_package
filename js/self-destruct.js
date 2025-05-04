/**
 * Self-destructing message functionality
 * This module handles messages that should be automatically deleted after being read
 * or after a specified time period.
 */

import { secureKeyStorage } from './storage/secure-storage.js';
import { deviceManager } from './device-manager.js';

/**
 * Initialize self-destruct functionality
 */
export async function initializeSelfDestruct() {
  try {
    // Set up message cleanup interval
    setInterval(cleanupExpiredMessages, 60000); // Check every minute
    return { success: true };
  } catch (error) {
    console.error('Failed to initialize self-destruct:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Handle a self-destructing message
 * @param {Object} message - The message to handle
 * @returns {Promise<Object>} The handled message
 */
export async function handleSelfDestructMessage(message) {
  try {
    if (!message.selfDestruct) {
      return message;
    }

    // Check if message has already expired
    if (message.expiryTime && Date.now() > message.expiryTime) {
      await deleteMessage(message.id);
      return null;
    }

    // Mark message as read
    if (!message.readTime) {
      message.readTime = Date.now();
      await updateMessageMetadata(message);
    }

    // Schedule deletion if needed
    if (message.deleteAfterRead) {
      setTimeout(() => deleteMessage(message.id), 5000); // Delete after 5 seconds
    }

    return message;
  } catch (error) {
    console.error('Failed to handle self-destruct message:', error);
    return message;
  }
}

/**
 * Clean up expired messages
 */
async function cleanupExpiredMessages() {
  try {
    const deviceId = deviceManager.getDeviceId();
    const messages = await secureKeyStorage.getKey(`messages_${deviceId}`);
    
    if (!messages) return;

    const now = Date.now();
    const updatedMessages = messages.filter(msg => {
      if (!msg.selfDestruct) return true;
      if (msg.expiryTime && now > msg.expiryTime) return false;
      if (msg.deleteAfterRead && msg.readTime) {
        const readDuration = now - msg.readTime;
        return readDuration <= 5000; // Keep if read less than 5 seconds ago
      }
      return true;
    });

    await secureKeyStorage.setKey(`messages_${deviceId}`, updatedMessages);
  } catch (error) {
    console.error('Failed to cleanup expired messages:', error);
  }
}

/**
 * Delete a specific message
 * @param {string} messageId - The ID of the message to delete
 */
async function deleteMessage(messageId) {
  try {
    const deviceId = deviceManager.getDeviceId();
    const messages = await secureKeyStorage.getKey(`messages_${deviceId}`);
    
    if (!messages) return;

    const updatedMessages = messages.filter(msg => msg.id !== messageId);
    await secureKeyStorage.setKey(`messages_${deviceId}`, updatedMessages);
  } catch (error) {
    console.error('Failed to delete message:', error);
  }
}

/**
 * Update message metadata
 * @param {Object} message - The message to update
 */
async function updateMessageMetadata(message) {
  try {
    const deviceId = deviceManager.getDeviceId();
    const messages = await secureKeyStorage.getKey(`messages_${deviceId}`);
    
    if (!messages) return;

    const updatedMessages = messages.map(msg => 
      msg.id === message.id ? { ...msg, ...message } : msg
    );

    await secureKeyStorage.setKey(`messages_${deviceId}`, updatedMessages);
  } catch (error) {
    console.error('Failed to update message metadata:', error);
  }
} 