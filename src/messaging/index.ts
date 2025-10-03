/**
 * @file index.ts
 * @description Main entry point for the Sneaky Peaky Chat messaging system.
 * 
 * This file exports all public-facing components of the messaging system,
 * providing a well-defined API for the rest of the application to interact with.
 * 
 * Usage:
 * import { MessagingApi, MessagePriority, SecurityLevel } from './messaging';
 */

// Core messaging components
export { MessageService } from './message-service';
export { MessagingApi } from './api-interface';
export { HybridMessageSender } from './hybrid-message-sender';
export { ChannelManager } from './channel-manager';

// Message processing components
export { MessageFactory } from './message-factory';
export { MessageValidator } from './message-validator';
export { DeliveryStatusTracker } from './delivery-status-tracker';

// Advanced features
export { OfflineQueue } from './offline-queue';
export { MetadataProtection } from './metadata-protection';
export { DurabilityLayer } from './durability-layer';

// Integration components
export { TransportAdapter } from './transport-adapter';
export { GroupMessaging } from './group-messaging';

// Export all types from the centralized types directory
export * from './types';

// For convenience, re-export the MessageDeliveryStatus enum directly
export { MessageDeliveryStatus } from './message-types';

export * from './secure-message-handler';
export * from './session-migration-manager';

// New message utility functions
export { prepareMessage, processReceivedMessage } from './message-utils';

// Message feature registration
export { registerMessagingFeatures } from './register-features'; 