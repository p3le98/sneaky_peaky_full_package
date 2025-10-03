/**
 * Self-destructing message functionality
 * This module handles messages that should be automatically deleted after being read
 * or after a specified time period.
 */

import { secureKeyStorage } from './storage/secure-storage.js';
import { deviceManager } from './device-manager.js';
import { auditLogger } from './audit-logger.js';

// Default configuration
const DEFAULT_CONFIG = {
  enabled: true,
  defaultExpiration: 24 * 60 * 60 * 1000, // 24 hours
  readOnceEnabled: true,
  deadMansSwitchEnabled: true,
  deadMansSwitchDuration: 7 * 24 * 60 * 60 * 1000, // 7 days
  cleanupInterval: 60000, // 1 minute
  auditLogging: true
};

let config = { ...DEFAULT_CONFIG };

/**
 * Initialize self-destruct functionality
 */
export async function initializeSelfDestruct() {
  try {
    // Load saved configuration
    const savedConfig = await secureKeyStorage.getKey('selfDestructConfig');
    if (savedConfig) {
      config = { ...DEFAULT_CONFIG, ...savedConfig };
    }

    // Set up message cleanup interval
    setInterval(cleanupExpiredMessages, config.cleanupInterval);
    
    // Set up dead man's switch check interval
    if (config.deadMansSwitchEnabled) {
      setInterval(checkDeadMansSwitch, config.cleanupInterval);
    }

    return { success: true };
  } catch (error) {
    console.error('Failed to initialize self-destruct:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Create a self-destructing message
 * @param {Object} options - Message options
 * @returns {Promise<Object>} Created message
 */
export async function createSelfDestructMessage(options) {
  try {
    const {
      content,
      expiration = config.defaultExpiration,
      readOnce = config.readOnceEnabled,
      deadMansSwitch = config.deadMansSwitchEnabled,
      deadMansSwitchDuration = config.deadMansSwitchDuration
    } = options;

    const messageId = crypto.randomUUID();
    const now = Date.now();

    const message = {
      id: messageId,
      content,
      createdAt: now,
      expiresAt: now + expiration,
      readOnce,
      hasBeenRead: false,
      deadMansSwitch,
      deadMansSwitchExpiresAt: deadMansSwitch ? now + deadMansSwitchDuration : null,
      readCount: 0,
      auditLog: []
    };

    // Store the message
    await storeMessage(message);

    // Log creation
    if (config.auditLogging) {
      await auditLogger.log('message_created', {
        messageId,
        expiration,
        readOnce,
        deadMansSwitch
      });
    }

    return message;
  } catch (error) {
    console.error('Failed to create self-destruct message:', error);
    throw error;
  }
}

/**
 * Read a self-destructing message
 * @param {string} messageId - Message ID
 * @returns {Promise<Object>} Message content
 */
export async function readSelfDestructMessage(messageId) {
  try {
    const message = await getMessage(messageId);
    
    if (!message) {
      throw new Error('Message not found');
    }

    // Check expiration
    if (Date.now() > message.expiresAt) {
      await deleteMessage(messageId);
      throw new Error('Message has expired');
    }

    // Check dead man's switch
    if (message.deadMansSwitch && Date.now() > message.deadMansSwitchExpiresAt) {
      await deleteMessage(messageId);
      throw new Error('Message has been automatically destroyed due to inactivity');
    }

    // Check read-once
    if (message.readOnce && message.hasBeenRead) {
      throw new Error('Message has already been read and cannot be accessed again');
    }

    // Update read status
    message.hasBeenRead = true;
    message.readCount++;
    message.lastReadAt = Date.now();
    
    // Add to audit log
    if (config.auditLogging) {
      message.auditLog.push({
        action: 'read',
        timestamp: Date.now()
      });
    }

    // Store updated message
    await storeMessage(message);

    // If read-once, schedule deletion
    if (message.readOnce) {
      setTimeout(() => deleteMessage(messageId), 5000); // Delete after 5 seconds
    }

    return {
      content: message.content,
      expiresAt: message.expiresAt,
      timeLeft: Math.max(0, message.expiresAt - Date.now()),
      readOnce: message.readOnce,
      hasBeenRead: message.hasBeenRead,
      readCount: message.readCount
    };
  } catch (error) {
    console.error('Failed to read self-destruct message:', error);
    throw error;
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
    let cleanedCount = 0;

    for (const message of messages) {
      if (shouldDeleteMessage(message, now)) {
        await deleteMessage(message.id);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0 && config.auditLogging) {
      await auditLogger.log('messages_cleaned', { count: cleanedCount });
    }
  } catch (error) {
    console.error('Failed to cleanup expired messages:', error);
  }
}

/**
 * Check dead man's switch for messages
 */
async function checkDeadMansSwitch() {
  try {
    const deviceId = deviceManager.getDeviceId();
    const messages = await secureKeyStorage.getKey(`messages_${deviceId}`);
    
    if (!messages) return;

    const now = Date.now();
    let destroyedCount = 0;

    for (const message of messages) {
      if (message.deadMansSwitch && 
          message.deadMansSwitchExpiresAt < now && 
          !message.hasBeenRead) {
        await deleteMessage(message.id);
        destroyedCount++;
      }
    }

    if (destroyedCount > 0 && config.auditLogging) {
      await auditLogger.log('dead_mans_switch_triggered', { count: destroyedCount });
    }
  } catch (error) {
    console.error('Failed to check dead man\'s switch:', error);
  }
}

/**
 * Determine if a message should be deleted
 */
function shouldDeleteMessage(message, now) {
  // Check expiration
  if (message.expiresAt < now) return true;
  
  // Check read-once
  if (message.readOnce && message.hasBeenRead) {
    const readDuration = now - message.lastReadAt;
    return readDuration > 5000; // Delete if read more than 5 seconds ago
  }
  
  return false;
}

/**
 * Store a message
 */
async function storeMessage(message) {
  const deviceId = deviceManager.getDeviceId();
  const messages = await secureKeyStorage.getKey(`messages_${deviceId}`) || [];
  
  // Update or add message
  const index = messages.findIndex(m => m.id === message.id);
  if (index >= 0) {
    messages[index] = message;
  } else {
    messages.push(message);
  }
  
  await secureKeyStorage.setKey(`messages_${deviceId}`, messages);
}

/**
 * Get a message
 */
async function getMessage(messageId) {
  const deviceId = deviceManager.getDeviceId();
  const messages = await secureKeyStorage.getKey(`messages_${deviceId}`) || [];
  return messages.find(m => m.id === messageId);
}

/**
 * Delete a message
 */
async function deleteMessage(messageId) {
  try {
    const deviceId = deviceManager.getDeviceId();
    const messages = await secureKeyStorage.getKey(`messages_${deviceId}`) || [];
    
    const updatedMessages = messages.filter(m => m.id !== messageId);
    await secureKeyStorage.setKey(`messages_${deviceId}`, updatedMessages);
    
    if (config.auditLogging) {
      await auditLogger.log('message_deleted', { messageId });
    }
  } catch (error) {
    console.error('Failed to delete message:', error);
    throw error;
  }
}

/**
 * Update self-destruct configuration
 */
export async function updateConfig(newConfig) {
  try {
    // Validate new configuration
    if (newConfig.defaultExpiration && newConfig.defaultExpiration < 60000) {
      throw new Error('Default expiration must be at least 1 minute');
    }
    
    if (newConfig.deadMansSwitchDuration && newConfig.deadMansSwitchDuration < 3600000) {
      throw new Error('Dead man\'s switch duration must be at least 1 hour');
    }
    
    // Update configuration
    config = { ...config, ...newConfig };
    await secureKeyStorage.setKey('selfDestructConfig', config);
    
    return { success: true };
  } catch (error) {
    console.error('Failed to update self-destruct configuration:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get current configuration
 */
export function getConfig() {
  return { ...config };
} 