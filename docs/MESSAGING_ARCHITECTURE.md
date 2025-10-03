# Messaging System Architecture

## Overview

The Sneaky Peaky Chat messaging system is designed to provide secure, private communication with varying levels of security based on user needs. The architecture follows a layered approach with clear separation of concerns, ensuring security measures are applied consistently across all components.

## Architecture Diagram

```mermaid
graph TD
    A[Application] --> B[Messaging API]
    B --> C[Message Service]
    B --> D[Group Messaging]
    B --> E[Channel Manager]
    
    C --> F[Hybrid Message Sender]
    C --> G[Message Validator]
    
    F --> H[Tor Service]
    F --> I[Mesh Network]
    F --> J[Direct Transport]
    
    K[Crypto] --> C
    K --> D
    K --> E
    
    L[Security Manager] --> B
    L --> C
    L --> F
    
    M[Offline Queue] --> F
    N[Smart Routing] --> F
    O[Metadata Protection] --> C
    P[Durability Layer] --> C
    
    Q[E2EE Manager] --> K
```

## Component Responsibilities

### Core Components

- **Messaging API**: Entry point for all messaging operations
- **Message Service**: Handles message creation, sending, and receiving
- **Group Messaging**: Manages secure group communication
- **Channel Manager**: Establishes and maintains secure communication channels

### Transport Layer

- **Hybrid Message Sender**: Routes messages through different protocols
- **Tor Service**: Handles communication via Tor network
- **Mesh Network**: Enables peer-to-peer communication
- **Direct Transport**: Fallback for direct connections

### Security Components

- **Crypto**: Provides encryption, decryption, and key management
- **E2EE Manager**: Manages end-to-end encryption
- **Security Manager**: Enforces security policies
- **Metadata Protection**: Prevents metadata leakage

### Support Components

- **Message Validator**: Ensures message integrity and authenticity
- **Offline Queue**: Handles messages when device is offline
- **Smart Routing**: Determines optimal routing paths
- **Durability Layer**: Ensures message persistence

## Security Levels Implementation

The messaging system adapts its behavior based on the selected security level:

```mermaid
graph TD
    A[Message] --> B{Security Level?}
    B -->|Essential| C[Basic Encryption]
    B -->|Enhanced| D[Advanced Encryption]
    B -->|Maximum| E[Maximum Security]
```

### Security Level Features

- **Essential Level**: AES-256-GCM with X448 key exchange
- **Enhanced Level**: Double Ratchet Algorithm for perfect forward secrecy
- **Maximum Level**: Hybrid encryption with post-quantum CRYSTALS-Kyber

## Message Flow

The following diagram illustrates the flow of a message through the system:

```mermaid
sequenceDiagram
    participant A as Sender
    participant B as Messaging API
    participant C as Message Service
    participant D as Crypto
    participant E as Hybrid Sender
    participant F as Transport
    participant G as Receiver
    
    A->>B: sendMessage(recipient, content, options)
    B->>C: processMessage(recipient, content, options)
    C->>D: encrypt(content, recipientKey)
    D-->>C: encryptedContent
    C->>E: sendMessage(message)
    E->>E: determineRoutingStrategy()
    E->>F: sendViaTransport(encryptedMessage)
    F-->>G: deliverMessage(encryptedMessage)
    F-->>E: deliveryStatus
    E-->>C: sendResult
    C-->>B: messageResult
    B-->>A: sendResult
```

## Key Security Features

### End-to-End Encryption

All messages are encrypted end-to-end using strong cryptographic algorithms:

- **Essential Level**: AES-256-GCM with X448 key exchange
- **Enhanced Level**: Double Ratchet Algorithm for perfect forward secrecy
- **Maximum Level**: Hybrid encryption with post-quantum CRYSTALS-Kyber

### Metadata Protection

The system protects metadata using various techniques:

1. **Basic Metadata Stripping**: Removes unnecessary metadata
2. **Padded Messages**: Normalizes message sizes to prevent size-based analysis
3. **Timing Obfuscation**: Randomizes sending times to prevent timing attacks
4. **Onion Routing**: Routes messages through Tor for maximum protection

### Smart Routing

The routing system intelligently selects the optimal path based on:

- Security requirements
- Network conditions
- Battery status
- Available peers
- Message priority

## Integration Example

```typescript
// Initialize the messaging API
const messagingApi = new MessagingApi(dependencies, {
  userId: "user123",
  deviceId: "device456",
  securityLevel: SecurityLevel.MAXIMUM
});

// Send a message
const result = await messagingApi.sendMessage(
  "recipient789",
  "Secret message content",
  {
    priority: MessagePriority.HIGH,
    ephemeral: true,
    readReceipt: false
  }
);

// Set up a conversation
const conversation = await messagingApi.createConversation({
  participants: ["user456", "user789"],
  name: "Secret Group",
  securityLevel: SecurityLevel.MAXIMUM,
  isGroup: true
});

// Listen for new messages
messagingApi.addMessageListener((message) => {
  console.log(`New message from ${message.sender}: ${message.content}`);
});
``` 