import { DirectTransport } from './src/transport/direct-transport';

// Get client ID from user
const myClientId = prompt("Who are you? (client_A or client_B)") || 'client_A';
const otherClientId = myClientId === 'client_A' ? 'client_B' : 'client_A';

// Create transport instance
const transport = new DirectTransport({
  serverUrl: 'ws://localhost:8080',
  clientId: myClientId,
  encryption: true
});

// Create UI
function createUI() {
  const container = document.createElement('div');
  container.style.cssText = `
    max-width: 600px;
    margin: 20px auto;
    padding: 20px;
    font-family: Arial, sans-serif;
  `;

  // Create chat container
  const chatContainer = document.createElement('div');
  chatContainer.style.cssText = `
    border: 1px solid #ccc;
    padding: 10px;
    margin-bottom: 20px;
    height: 300px;
    overflow-y: auto;
  `;
  chatContainer.id = 'chat-container';

  // Create input field
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = `Type a message as ${myClientId}...`;
  input.style.cssText = `
    width: 70%;
    padding: 8px;
    margin-right: 10px;
  `;
  input.id = 'message-input';

  // Create send button
  const sendButton = document.createElement('button');
  sendButton.textContent = 'Send';
  sendButton.style.cssText = `
    padding: 8px 15px;
    background-color: #4CAF50;
    color: white;
    border: none;
    cursor: pointer;
  `;
  sendButton.id = 'send-button';

  // Add event listener for sending messages
  sendButton.addEventListener('click', async () => {
    const message = input.value.trim();
    if (!message) return;

    try {
      await transport.sendMessage(otherClientId, message);
      
      // Add message to chat
      addMessageToChat(myClientId, message);
      
      // Clear input
      input.value = '';
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Failed to send message. Please try again.');
    }
  });

  // Add event listener for Enter key
  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      sendButton.click();
    }
  });

  // Append elements
  container.appendChild(document.createElement('h2')).textContent = `${myClientId}'s Chat`;
  container.appendChild(chatContainer);
  const inputContainer = document.createElement('div');
  inputContainer.appendChild(input);
  inputContainer.appendChild(sendButton);
  container.appendChild(inputContainer);

  document.body.appendChild(container);
}

// Function to add message to chat
function addMessageToChat(senderId: string, content: string) {
  const chatContainer = document.getElementById('chat-container');
  if (!chatContainer) return;

  const messageElement = document.createElement('div');
  messageElement.style.cssText = `
    margin: 5px 0;
    padding: 8px;
    background-color: ${senderId === myClientId ? '#e3f2fd' : '#f5f5f5'};
    border-radius: 5px;
  `;
  messageElement.textContent = `${senderId}: ${content}`;
  chatContainer.appendChild(messageElement);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

// Initialize the demo
async function initDemo() {
  try {
    // Initialize transport
    await transport.initialize();
    console.log('Transport initialized successfully');

    // Set up message handler
    transport.on('message', (message) => {
      addMessageToChat(message.senderId, message.content as string);
    });

    // Create UI
    createUI();
  } catch (error) {
    console.error('Failed to initialize demo:', error);
    alert('Failed to initialize chat. Please refresh the page and try again.');
  }
}

// Start the demo when the page loads
window.addEventListener('load', initDemo); 