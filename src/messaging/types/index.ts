/**
 * @file index.ts
 * @description Central exports for all messaging related types and interfaces.
 * This file consolidates all type definitions used within the messaging module,
 * providing a single import point for type definitions.
 */

// Re-export all types from message-types.ts
export * from '../message-types';

// Export transport-specific interfaces
export type { TorMessage, MeshMessage } from '../hybrid-message-sender';

// Export API interfaces
export type { MessagingApiOptions, ConversationCreateOptions, SendResult, MessageListener } from '../api-interface';

// Export group messaging interfaces
export type { GroupOptions, GroupMember, GroupMessageTarget } from '../group-messaging';

// Export delivery status tracker interfaces
export type { StatusChangeEvent, StatusChangeListener } from '../delivery-status-tracker';

// Export message process interfaces
export type { MessageHandlerConfig, MessageProcessResult, IncomingMessage } from '../message-handler';

/**
 * Common result interface for operations that may succeed or fail
 */
export interface OperationResult {
  success: boolean;
  error?: string;
  timestamp: number;
}

/**
 * Common options interface for operations with security tier settings
 */
export interface SecurityOptions {
  securityLevel?: string;
  enableEncryption?: boolean;
  metadataProtection?: boolean;
  secureDelete?: boolean;
}

/**
 * Common interface for components that can be initialized and shut down
 */
export interface Lifecycle {
  initialize(): Promise<void>;
  shutdown(): Promise<void>;
}

/**
 * Common interface for components that emit events
 */
export interface EventEmitter<T> {
  addListener(listener: (event: T) => void): () => void;
  removeListener(listener: (event: T) => void): void;
} 