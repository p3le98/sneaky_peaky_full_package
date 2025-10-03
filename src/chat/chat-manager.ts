import { MessageHandler } from '../messaging/message-handler';
import { SecureStorage } from '../crypto/secure-storage';
import { MessageValidator } from '../validation/message-validator';
import { P2PTransport } from '../transport/p2p-transport';

export interface ChatOptions {
  selfDestruct?: boolean;
  selfDestructTime?: number;
  readReceipts?: boolean;
}

export interface Chat {
  id: string;
  participantId: string;
  active: boolean;
  createdAt: number;
  lastActivity: number;
  options: ChatOptions;
}

export class ChatManager {
  private chats: Map<string, Chat> = new Map();
  private messageHandler: MessageHandler;
  private connectionStatus: Map<string, string> = new Map();
  private transport: P2PTransport;
  private offlineMessages: Map<string, any[]> = new Map();
  private messageDeliveryStatus: Map<string, Map<string, string>> = new Map();

  constructor(
    private storage: SecureStorage,
    private onMessage?: (message: any) => void,
    private onStatusChange?: (chatId: string, status: string) => void,
    private onError?: (error: Error) => void
  ) {
    this.messageHandler = new MessageHandler(
      storage,
      new MessageValidator()
    );
    if (onMessage) {
      this.messageHandler.onMessage(onMessage);
    }

    // Initialize P2P transport
    this.transport = new P2PTransport();
  }

  /**
   * Initialize the chat manager
   */
  async initialize(): Promise<void> {
    try {
      // Initialize P2P transport
      await this.transport.initialize();
      
      // Set up message handler
      this.transport.onMessage('*', async (message) => {
        if (message.type === 'delivery_confirmation') {
          // Update message delivery status
          const chatId = message.chatId;
          const messageId = message.originalMessageId;
          if (this.messageDeliveryStatus.has(chatId)) {
            this.messageDeliveryStatus.get(chatId)!.set(messageId, 'delivered');
          }
        } else {
          await this.handleIncomingMessage(message);
        }
      });

      // Process any queued offline messages
      for (const [chatId, messages] of this.offlineMessages) {
        for (const message of messages) {
          try {
            await this.transport.sendMessage(chatId, message);
            this.messageDeliveryStatus.get(chatId)!.set(message.id, 'sent');
          } catch (error) {
            console.error(`Failed to send queued message ${message.id}:`, error);
          }
        }
      }
      this.offlineMessages.clear();
    } catch (error) {
      this.handleError(error as Error);
      throw error;
    }
  }

  /**
   * Create a new chat
   */
  async createChat(participantId: string, options: ChatOptions = {}): Promise<Chat> {
    try {
      const chatId = this.generateChatId(participantId);
      
      const chat: Chat = {
        id: chatId,
        participantId,
        active: true,
        createdAt: Date.now(),
        lastActivity: Date.now(),
        options
      };

      this.chats.set(chatId, chat);
      this.connectionStatus.set(chatId, 'connecting');

      // Initialize Double Ratchet session
      await this.messageHandler.initializeChat(chatId, participantId, true);

      // Set up message handler for this chat
      this.transport.onMessage(chatId, async (message) => {
        await this.handleIncomingMessage(message);
      });

      // Update connection status
      this.updateConnectionStatus(chatId, 'connected');

      return chat;
    } catch (error) {
      this.handleError(error as Error);
      throw error;
    }
  }

  /**
   * Send a message in a chat
   */
  async sendMessage(chatId: string, content: string | Uint8Array): Promise<boolean> {
    try {
      const chat = this.chats.get(chatId);
      if (!chat) {
        throw new Error(`Chat ${chatId} not found`);
      }

      // Convert string content to Uint8Array if needed
      const messageContent = typeof content === 'string' 
        ? new TextEncoder().encode(content)
        : content;

      // Encrypt message using Double Ratchet
      const encryptedContent = await this.messageHandler.sendMessage(
        chatId,
        chat.participantId,
        messageContent
      );

      // Generate unique message ID
      const messageId = crypto.randomUUID();

      // Prepare message for sending
      const message = {
        id: messageId,
        chatId,
        sender: await this.transport.getPeerId(),
        content: encryptedContent,
        timestamp: Date.now()
      };

      // Initialize delivery status tracking
      if (!this.messageDeliveryStatus.has(chatId)) {
        this.messageDeliveryStatus.set(chatId, new Map());
      }
      this.messageDeliveryStatus.get(chatId)!.set(messageId, 'sending');

      try {
        // Send message through P2P transport
        await this.transport.sendMessage(chatId, message);
        this.messageDeliveryStatus.get(chatId)!.set(messageId, 'sent');
      } catch (error) {
        // Store message for offline delivery
        if (!this.offlineMessages.has(chatId)) {
          this.offlineMessages.set(chatId, []);
        }
        this.offlineMessages.get(chatId)!.push(message);
        this.messageDeliveryStatus.get(chatId)!.set(messageId, 'queued');
        console.warn(`Message queued for offline delivery: ${error instanceof Error ? error.message : String(error)}`);
      }

      // Update chat activity
      this.updateChatActivity(chatId);

      return true;
    } catch (error) {
      this.handleError(error as Error);
      return false;
    }
  }

  /**
   * Handle incoming message
   */
  async handleIncomingMessage(message: any): Promise<void> {
    try {
      // Process the message
      const result = await this.messageHandler.handleIncomingMessage(message);
      
      if (result.success) {
        // Send delivery confirmation
        const confirmation = {
          type: 'delivery_confirmation',
          originalMessageId: message.id,
          chatId: message.chatId,
          timestamp: Date.now()
        };
        
        await this.transport.sendMessage(message.chatId, confirmation);
      }
    } catch (error) {
      this.handleError(error as Error);
    }
  }

  /**
   * Get chat status
   */
  getChatStatus(chatId: string): string {
    return this.connectionStatus.get(chatId) || 'disconnected';
  }

  /**
   * Generate a unique chat ID
   */
  private generateChatId(participantId: string): string {
    return `chat_${Date.now()}_${participantId}`;
  }

  /**
   * Update chat activity timestamp
   */
  private updateChatActivity(chatId: string): void {
    const chat = this.chats.get(chatId);
    if (chat) {
      chat.lastActivity = Date.now();
      this.chats.set(chatId, chat);
    }
  }

  /**
   * Update connection status
   */
  private updateConnectionStatus(chatId: string, status: string): void {
    this.connectionStatus.set(chatId, status);
    if (this.onStatusChange) {
      this.onStatusChange(chatId, status);
    }
  }

  /**
   * Handle errors
   */
  private handleError(error: Error): void {
    if (this.onError) {
      this.onError(error);
    } else {
      console.error('Chat error:', error);
    }
  }

  async shutdown(): Promise<void> {
    // Close all chats
    for (const [chatId] of this.chats) {
      await this.closeChat(chatId);
    }

    // Shutdown P2P transport
    await this.transport.shutdown();
  }

  async closeChat(chatId: string): Promise<void> {
    const chat = this.chats.get(chatId);
    if (chat) {
      chat.active = false;
      this.chats.set(chatId, chat);
      
      // Clean up resources
      this.connectionStatus.delete(chatId);
    }
  }

  /**
   * Get message history for a chat
   */
  async getMessageHistory(chatId: string): Promise<any[]> {
    const chat = this.chats.get(chatId);
    if (!chat) {
      throw new Error(`Chat ${chatId} not found`);
    }
    return this.messageHandler.getStoredMessages();
  }

  /**
   * Force key rotation for a chat
   */
  async rotateKeys(chatId: string): Promise<void> {
    const chat = this.chats.get(chatId);
    if (!chat) {
      throw new Error(`Chat ${chatId} not found`);
    }
    await this.messageHandler.rotateKeys(chatId);
  }

  /**
   * Subscribe to message delivery status updates
   */
  onDeliveryStatus(callback: (messageId: string, status: string) => void): void {
    this.messageHandler.onDeliveryStatus(callback);
  }
} 