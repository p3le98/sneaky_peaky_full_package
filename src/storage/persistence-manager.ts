import { StoredMessage } from '../messaging/offline-queue-handler';

export interface PersistenceManager {
  /**
   * Store offline messages for a recipient
   */
  storeOfflineMessages(recipientId: string, messages: StoredMessage[]): Promise<void>;

  /**
   * Get offline messages for a recipient
   */
  getOfflineMessages(recipientId: string): Promise<StoredMessage[]>;

  /**
   * Clear offline messages for a recipient
   */
  clearOfflineMessages(recipientId: string): Promise<void>;

  /**
   * Store session state
   */
  storeSessionState(chatId: string, peerId: string, state: any): Promise<void>;

  /**
   * Get session state
   */
  getSessionState(chatId: string, peerId: string): Promise<any>;

  /**
   * Clear session state
   */
  clearSessionState(chatId: string, peerId: string): Promise<void>;
} 