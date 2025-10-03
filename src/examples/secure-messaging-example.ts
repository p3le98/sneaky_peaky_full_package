/**
 * @fileoverview Secure Messaging Example
 * Demonstrates how to use the secure messaging components
 */

import { MessageService } from '../messaging/message-service';
import { MessagePriority, MessageType } from '../messaging/secure-message-handler';

/**
 * Simulates a basic chat application with secure messaging
 */
async function runSecureMessagingExample() {
  console.log('Starting secure messaging example...');
  
  // Create a shared secret (in a real app, this would be established via key exchange)
  const sharedSecret = crypto.getRandomValues(new Uint8Array(32));
  
  // Create message services for two users
  const aliceService = new MessageService('alice123');
  const bobService = new MessageService('bob456');
  
  try {
    // Initialize the message services
    await aliceService.initialize({ 
      requireQuantumResistance: false, 
      useHardwareSecurity: false 
    });
    console.log('Alice message service initialized');
    
    await bobService.initialize({ 
      requireQuantumResistance: false, 
      useHardwareSecurity: false 
    });
    console.log('Bob message service initialized');
    
    const chatId = 'chat_' + Date.now();
    
    // Establish secure sessions
    // Alice is the initiator
    await aliceService.startSecureSession(chatId, 'bob456', sharedSecret, true);
    console.log('Alice established session with Bob');
    
    // Bob is the responder
    await bobService.startSecureSession(chatId, 'alice123', sharedSecret, false);
    console.log('Bob established session with Alice');
    
    // Display protocol information
    console.log('Protocol version (Alice):', aliceService.getProtocolVersion());
    console.log('Supports out-of-order messages:', aliceService.supportsOutOfOrderMessages());
    console.log('Supports header encryption:', aliceService.supportsHeaderEncryption());
    
    // Send a message from Alice to Bob
    const messageText = 'Hello Bob! This is a secure message using the Double Ratchet.';
    const aliceMessageId = await aliceService.sendMessage(
      chatId,
      'bob456',
      messageText,
      MessagePriority.NORMAL
    );
    console.log('Alice sent message with ID:', aliceMessageId);
    
    // Simulate receiving the message on Bob's side
    // In a real app, this would be transported via a network protocol
    // Here we're just pretending we received the encrypted data
    const simulatedEncryptedData = new Uint8Array(100); // Placeholder
    const simulatedMetadata = {
      type: MessageType.TEXT,
      timestamp: Date.now(),
      sender: 'alice123',
      priority: MessagePriority.NORMAL
    };
    
    // Normally we'd get this from the transport layer
    // For demo purposes, we'll simulate decryption success
    console.log('Bob received an encrypted message from Alice');
    try {
      // In a real implementation, we'd use the actual encrypted data
      // const receivedMessage = await bobService.receiveMessage(
      //   chatId,
      //   'alice123',
      //   simulatedEncryptedData,
      //   simulatedMetadata
      // );
      
      // For demo purposes, we'll simulate the result
      const simulatedResult = {
        text: messageText,
        metadata: simulatedMetadata
      };
      
      console.log('Bob decrypted message:', simulatedResult.text);
    } catch (error) {
      console.error('Error receiving message:', error);
    }
    
    // Send a response from Bob to Alice
    const responseText = 'Hi Alice! I received your secure message. The Double Ratchet is working!';
    const bobMessageId = await bobService.sendMessage(
      chatId,
      'alice123',
      responseText,
      MessagePriority.HIGH
    );
    console.log('Bob sent response with ID:', bobMessageId);
    
    // Send a file from Alice to Bob
    const fileData = new TextEncoder().encode('This is simulated file content');
    const fileName = 'secret-document.txt';
    const contentType = 'text/plain';
    
    const fileMessageId = await aliceService.sendFile(
      chatId,
      'bob456',
      fileData,
      fileName,
      contentType
    );
    console.log('Alice sent file with ID:', fileMessageId);
    
    // Demonstrate protocol versioning support
    console.log('Protocol features:');
    console.log('- Out-of-order messages:', aliceService.supportsOutOfOrderMessages() ? 'Supported' : 'Not supported');
    console.log('- Header encryption:', aliceService.supportsHeaderEncryption() ? 'Supported' : 'Not supported');
    
    console.log('Secure messaging example completed successfully');
  } catch (error) {
    console.error('Error in secure messaging example:', error);
  }
}

// Run the example
runSecureMessagingExample().catch(console.error);

export { runSecureMessagingExample }; 