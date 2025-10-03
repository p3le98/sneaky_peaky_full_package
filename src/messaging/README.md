# Messaging Module

## Overview

The messaging module is the core communication system of Sneaky Peaky Chat, providing secure, private messaging with tiered security levels. The system is designed to operate across different network conditions, provide offline capabilities, and protect both message content and metadata.

## Architecture

The module follows a layered architecture with the following key components:

### Core Components

- **MessagingApi** (`api-interface.ts`): Public facade for all messaging operations, used by application components
- **MessageService** (`message-service.ts`): Core service for sending and receiving messages
- **MessageTypes** (`message-types.ts`): Defines data structures used throughout the messaging system
- **MessageFactory** (`message-factory.ts`): Creates properly formatted messages with appropriate metadata
- **MessageValidator** (`message-validator.ts`): Validates message content and structure

### Transport Layer

- **HybridMessageSender** (`hybrid-message-sender.ts`): Routes messages through different protocols based on security needs and network conditions
- **TransportAdapter** (`transport-adapter.ts`): Adapts messages for different transport protocols
- **SmartRoutingManager** (from routing module): Determines optimal routing paths

### Delivery & Persistence 

- **DeliveryStatusTracker** (`delivery-status-tracker.ts`): Tracks message delivery status
- **OfflineQueue** (`offline-queue.ts`): Manages messages when device is offline
- **DurabilityLayer** (`durability-layer.ts`): Ensures message persistence

### Security Features

- **MetadataProtection** (`metadata-protection.ts`): Protects message metadata
- **Message Handler** (`message-handler.ts`): Handles incoming messages with proper decryption and validation
- **ChannelManager** (`channel-manager.ts`): Manages secure communication channels

### Group Messaging

- **GroupMessaging** (`group-messaging.ts`): Manages secure group communication

## Security Tiers

The messaging system adapts its behavior based on the selected security tier:

1. **Basic Tier**:
   - Standard end-to-end encryption
   - Basic metadata protection
   - Optimized for performance

2. **Standard Tier**:
   - Enhanced encryption with forward secrecy
   - Basic network routing for improved privacy
   - Balance of security and performance

3. **Enhanced Tier**:
   - Additional metadata protection
   - Multiple network routing paths
   - Ephemeral messaging support

4. **Maximum Tier**:
   - Complete metadata protection
   - Tor routing by default
   - Secure deletion of messages
   - All communication protected against traffic analysis

## Class Diagram

```
MessagingApi
  ├── MessageService
  │     └── HybridMessageSender
  │           ├── TorService
  │           └── MeshNetwork
  ├── GroupMessaging
  ├── MessageFactory
  ├── MessageValidator
  ├── DeliveryStatusTracker
  ├── OfflineQueue
  ├── DurabilityLayer
  ├── MetadataProtection
  └── ChannelManager
```

## Integration Example

```typescript
// Initialize the messaging API
const messagingApi = new MessagingApi(
  messageService,
  channelManager,
  groupMessaging,
  messageFactory,
  messageValidator,
  deliveryTracker,
  offlineQueue,
  durabilityLayer,
  metadataProtection,
  {
    userId: currentUser.id,
    deviceId: deviceInfo.id,
    appVersion: APP_VERSION,
    debug: false
  }
);

// Send a message
await messagingApi.sendMessage(
  recipientId,
  "Hello, this is a secure message",
  {
    securityLevel: SecurityLevel.MAXIMUM,
    priority: MessagePriority.NORMAL,
    ephemeral: true
  }
);

// Listen for incoming messages
messagingApi.addMessageListener((message) => {
  console.log(`New message from ${message.sender}: ${message.content}`);
});
```

## Testing

The messaging components have comprehensive test coverage in the `__tests__` directory. Run tests with:

```
npm run test:messaging
``` 