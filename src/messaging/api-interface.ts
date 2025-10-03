/**
 * @file api-interface.ts
 * @description Messaging API for the Sneaky Peaky Chat application.
 * 
 * This file defines the primary public interface for the messaging system. The MessagingApi
 * class serves as the facade for all messaging functionality, abstracting away the complexity
 * of the underlying implementation and security features.
 * 
 * The API is designed to support the tiered security model of Sneaky Peaky Chat, with different
 * behavior depending on the selected security level:
 * 
 * - BASIC: Standard messaging with minimal overhead
 * - STANDARD: Default level with good balance of security and performance
 * - HIGH: Enhanced security with stronger encryption and some metadata protection
 * - MAXIMUM: Highest security with full metadata protection and additional security measures
 * 
 * Integration notes:
 * - Use MessagingApi as the primary entry point for all messaging operations
 * - Security levels are enforced automatically based on user settings
 * - The API handles routing decisions, encryption, and metadata protection internally
 */

import { v4 as uuidv4 } from 'uuid';
import { Message, Conversation, MessageSendResult, MessageSendOptions } from './message-types';
import { MessageService } from './message-service';
import { ChannelManager } from './channel-manager';
import { GroupMessaging, GroupOptions } from './group-messaging';
import { MessageFactory } from './message-factory';
import { MessageValidator } from './message-validator';
import { DeliveryStatusTracker } from './delivery-status-tracker';
import { OfflineQueue } from './offline-queue';
import { DurabilityLayer } from './durability-layer';
import { MetadataProtection } from './metadata-protection';
import { SecurityLevel, MessagePriority } from '../routing/smart-routing-manager';

/**
 * API options
 */
export interface MessagingApiOptions {
  userId: string;
  deviceId: string;
  appVersion: string;
  debug?: boolean;
}

/**
 * Conversation create options
 */
export interface ConversationCreateOptions {
  participants: string[];
  name?: string;
  securityLevel?: SecurityLevel;
  isGroup?: boolean;
  metadata?: Record<string, any>;
}

/**
 * Result of message sending
 */
export interface SendResult {
  success: boolean;
  messageId?: string;
  timestamp?: number;
  conversationId?: string;
  error?: string;
}

/**
 * Message listener callback
 */
export type MessageListener = (message: Message) => void;

/**
 * Public API for the messaging system
 * Provides a simplified interface for other components
 */
export class MessagingApi {
  private messageListeners: Map<string, MessageListener[]> = new Map();
  private userId: string;
  private deviceId: string;
  private debug: boolean;
  
  /**
   * Creates a new instance of the Messaging API
   * 
   * @param messageService - Core service for sending and receiving messages
   * @param channelManager - Manages secure communication channels
   * @param groupMessaging - Handles group-specific messaging
   * @param messageFactory - Creates properly formatted messages
   * @param messageValidator - Validates message content and structure
   * @param deliveryTracker - Tracks message delivery status
   * @param offlineQueue - Manages messages when offline
   * @param durabilityLayer - Ensures message persistence
   * @param metadataProtection - Protects message metadata
   * @param options - Configuration options
   */
  constructor(
    private messageService: MessageService,
    private channelManager: ChannelManager,
    private groupMessaging: GroupMessaging,
    private messageFactory: MessageFactory,
    private messageValidator: MessageValidator,
    private deliveryTracker: DeliveryStatusTracker,
    private offlineQueue: OfflineQueue,
    private durabilityLayer: DurabilityLayer,
    private metadataProtection: MetadataProtection,
    options: MessagingApiOptions
  ) {
    this.userId = options.userId;
    this.deviceId = options.deviceId;
    this.debug = options.debug || false;
    
    // Start the offline queue
    this.offlineQueue.start();
  }
  
  /**
   * Initializes the messaging system
   */
  async initialize(): Promise<void> {
    try {
      // Clean up expired messages
      await this.durabilityLayer.cleanupExpiredMessages();
      
      this.logDebug('Messaging API initialized');
    } catch (error) {
      this.logError('Failed to initialize messaging API', error);
      throw error;
    }
  }
  
  /**
   * Sends a message to a recipient
   * @param recipientId The recipient ID
   * @param content The message content
   * @param options Message options
   * @returns Promise resolving to send result
   */
  async sendMessage(
    recipientId: string,
    content: string,
    options: MessageSendOptions = {}
  ): Promise<SendResult> {
    try {
      // Create the message
      const message = this.messageFactory.createMessage(
        content,
        this.userId,
        recipientId,
        {
          priority: options.priority,
          securityLevel: options.securityLevel,
          metadata: options.metadata,
          securityFlags: {
            ephemeral: options.ephemeral,
            readReceiptEnabled: options.readReceipt
          }
        }
      );
      
      // Validate the message
      const validationResult = this.messageValidator.validateMessage(message);
      if (!validationResult.valid) {
        return {
          success: false,
          error: validationResult.reason || 'Message validation failed'
        };
      }
      
      // Protect metadata if needed
      let secureMessage = message;
      if (options.securityLevel === SecurityLevel.MAXIMUM || 
          options.securityLevel === SecurityLevel.HIGH) {
        secureMessage = await this.metadataProtection.protectMetadata(message);
      }
      
      // Try to send the message
      const result = await this.messageService.sendMessage(
        recipientId,
        content,
        options
      );
      
      // Track delivery status
      if (result.success && result.messageId) {
        this.deliveryTracker.trackMessage(secureMessage);
        
        // Persist the message for durability
        await this.durabilityLayer.persistMessage(secureMessage);
      } else if (!result.success) {
        // Queue for offline sending
        this.offlineQueue.queueMessage(secureMessage);
      }
      
      return {
        success: result.success,
        messageId: result.messageId,
        timestamp: Date.now(),
        error: result.error
      };
    } catch (error) {
      this.logError('Failed to send message', error);
      
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error sending message'
      };
    }
  }
  
  /**
   * Creates a new conversation
   * @param options Conversation options
   * @returns The created conversation
   */
  async createConversation(options: ConversationCreateOptions): Promise<Conversation> {
    try {
      const conversationId = uuidv4();
      const now = Date.now();
      
      if (options.isGroup) {
        // Create a group conversation
        return this.groupMessaging.createGroup(
          this.userId,
          options.participants,
          {
            name: options.name,
            securityLevel: options.securityLevel,
            metadata: options.metadata
          }
        );
      } else {
        // Create a direct conversation
        const conversation: Conversation = {
          id: conversationId,
          participants: [this.userId, ...options.participants],
          created: now,
          lastActivity: now,
          name: options.name,
          isGroup: false,
          metadata: options.metadata
        };
        
        // Create a channel for the conversation
        await this.channelManager.createChannel(
          conversation.participants,
          conversation,
          {
            securityLevel: options.securityLevel
          }
        );
        
        return conversation;
      }
    } catch (error) {
      this.logError('Failed to create conversation', error);
      throw error;
    }
  }
  
  /**
   * Sends a message to a conversation
   * @param conversationId The conversation ID
   * @param content The message content
   * @param options Message options
   * @returns Promise resolving to send result
   */
  async sendToConversation(
    conversationId: string,
    content: string,
    options: MessageSendOptions = {}
  ): Promise<Record<string, SendResult>> {
    try {
      // Get conversation channels
      const channels = this.channelManager.getConversationChannels(conversationId);
      
      if (channels.length === 0) {
        throw new Error(`No channels found for conversation: ${conversationId}`);
      }
      
      // For simplicity, use the first channel
      const channel = channels[0];
      
      // If this is a group, use group messaging
      if (channel.participants.length > 2) {
        const results = await this.groupMessaging.sendToGroup(
          this.userId,
          conversationId,
          content,
          {
            priority: options.priority,
            securityLevel: options.securityLevel
          }
        );
        
        // Convert results to API format
        const apiResults: Record<string, SendResult> = {};
        for (const [recipientId, result] of Object.entries(results)) {
          apiResults[recipientId] = {
            success: result.success,
            messageId: result.messageId,
            conversationId,
            timestamp: Date.now(),
            error: result.error
          };
        }
        
        return apiResults;
      } else {
        // For direct conversations, send through the channel
        const success = await this.channelManager.sendThroughChannel(
          channel.id,
          this.userId,
          content,
          options.metadata
        );
        
        const recipientId = channel.participants.find(p => p !== this.userId) || '';
        
        return {
          [recipientId]: {
            success,
            messageId: uuidv4(),
            conversationId,
            timestamp: Date.now(),
            error: success ? undefined : 'Failed to send through channel'
          }
        };
      }
    } catch (error) {
      this.logError('Failed to send to conversation', error);
      
      return {
        'error': {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error sending to conversation'
        }
      };
    }
  }
  
  /**
   * Adds a listener for incoming messages
   * @param listener The message listener
   * @param conversationId Optional conversation ID to filter
   * @returns Function to remove the listener
   */
  addMessageListener(
    listener: MessageListener,
    conversationId?: string
  ): () => void {
    const key = conversationId || 'global';
    
    if (!this.messageListeners.has(key)) {
      this.messageListeners.set(key, []);
    }
    
    this.messageListeners.get(key)!.push(listener);
    
    // Return a function to remove the listener
    return () => {
      const listeners = this.messageListeners.get(key);
      if (listeners) {
        const index = listeners.indexOf(listener);
        if (index !== -1) {
          listeners.splice(index, 1);
        }
      }
    };
  }
  
  /**
   * Gets messages for a conversation
   * @param conversationId The conversation ID
   * @param limit Maximum number of messages to retrieve
   * @param before Timestamp to get messages before
   * @returns Promise resolving to messages
   */
  async getConversationMessages(
    conversationId: string,
    limit: number = 20,
    before?: number
  ): Promise<Message[]> {
    // In a real implementation, this would retrieve messages from storage
    // For now, return an empty array
    return [];
  }
  
  /**
   * Gets message delivery status
   * @param messageId The message ID
   * @returns The delivery status
   */
  getMessageStatus(messageId: string): string | null {
    return this.messageService.getMessageStatus(messageId);
  }
  
  /**
   * Retries sending failed messages
   * @returns Promise resolving to retry results
   */
  async retryFailedMessages(): Promise<Record<string, boolean>> {
    try {
      const results = await this.messageService.retryFailedMessages();
      
      const apiResults: Record<string, boolean> = {};
      for (const [messageId, result] of Object.entries(results)) {
        apiResults[messageId] = result.success;
      }
      
      return apiResults;
    } catch (error) {
      this.logError('Failed to retry messages', error);
      return {};
    }
  }
  
  /**
   * Logs a debug message if debug mode is enabled
   * @param message The debug message
   * @param data Optional data to log
   */
  private logDebug(message: string, data?: any): void {
    if (this.debug) {
      console.log(`[MessagingAPI] ${message}`, data);
    }
  }
  
  /**
   * Logs an error message
   * @param message The error message
   * @param error The error object
   */
  private logError(message: string, error: unknown): void {
    console.error(`[MessagingAPI] ${message}:`, error);
  }
  
  /**
   * Cleans up resources when shutting down
   */
  async shutdown(): Promise<void> {
    // Stop the offline queue
    this.offlineQueue.stop();
    
    // Other cleanup as needed
    this.logDebug('Messaging API shut down');
  }
} 