import { SecureMessage } from '../messaging/secure-message-handler';
import { Protocol } from '../types/message-types';

/**
 * Transport Adapter Interface
 * Provides a unified interface for different transport implementations
 */
export interface TransportAdapter {
  /**
   * Send a secure message to a recipient
   */
  sendMessage(recipientId: string, message: SecureMessage, protocol: Protocol): Promise<void>;

  /**
   * Check if a peer is online
   */
  isPeerOnline(peerId: string): Promise<boolean>;

  /**
   * Initialize the transport adapter
   */
  initialize(): Promise<void>;

  /**
   * Shutdown the transport adapter
   */
  shutdown(): Promise<void>;
} 