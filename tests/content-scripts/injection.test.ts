import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import mockEnv from '../setup';

// Mock chrome.runtime for extension API
const mockSendMessage = vi.fn();
const mockOnMessage = {
  addListener: vi.fn(),
  removeListener: vi.fn()
};
const mockGetURL = vi.fn().mockReturnValue('chrome-extension://fakeid/resources/');

global.chrome = {
  runtime: {
    sendMessage: mockSendMessage,
    onMessage: mockOnMessage,
    getURL: mockGetURL
  },
  tabs: {
    executeScript: vi.fn(),
    query: vi.fn()
  }
} as any;

describe('Content Script Injection Validation', () => {
  let originalDocument: Document;
  
  beforeEach(() => {
    // Store original document
    originalDocument = { ...document };
    
    // Reset mocks
    vi.clearAllMocks();
    
    // Setup a basic HTML structure for testing
    document.body.innerHTML = `
      <div class="container"></div>
    `;
  });
  
  afterEach(() => {
    // Restore original document
    document = originalDocument;
  });
  
  describe('Script Injection', () => {
    it('should properly inject content script elements into the page', async () => {
      // Import the content script module
      const { injectElements } = await import('../../content-scripts/email-detector');
      
      // Call the function
      injectElements();
      
      // Check if elements were injected properly
      const secureContainer = document.querySelector('.secure-email-container');
      expect(secureContainer).not.toBeNull();
      
      // Check if the secure container has the expected attributes
      expect(secureContainer?.getAttribute('data-extension-id')).toBe('fakeid');
    });
    
    it('should avoid duplicate injection of content elements', async () => {
      // Import the content script module
      const { injectElements } = await import('../../content-scripts/email-detector');
      
      // Create an existing container
      const existingContainer = document.createElement('div');
      existingContainer.className = 'secure-email-container';
      document.body.appendChild(existingContainer);
      
      // Call the function
      injectElements();
      
      // There should still be only one container
      const containers = document.querySelectorAll('.secure-email-container');
      expect(containers.length).toBe(1);
    });
  });
  
  describe('CSS Injection', () => {
    it('should inject the required CSS styles', async () => {
      // Import the content script module
      const { injectStyles } = await import('../../content-scripts/email-detector');
      
      // Call the function
      injectStyles();
      
      // Check if the style element was added
      const styleElement = document.querySelector('style[data-extension="secure-email"]');
      expect(styleElement).not.toBeNull();
      
      // Verify the content of the style element
      expect(styleElement?.textContent).toContain('.secure-email-');
    });
  });
  
  describe('Message Handling', () => {
    it('should properly set up message listeners', async () => {
      // Import the content script module
      const { setupMessageListeners } = await import('../../content-scripts/email-detector');
      
      // Call the function
      setupMessageListeners();
      
      // Verify that the listener was added
      expect(mockOnMessage.addListener).toHaveBeenCalled();
    });
    
    it('should handle incoming messages correctly', async () => {
      // Mock a message handler
      const mockHandler = vi.fn();
      
      // Import the content script module and override the handler
      const contentScript = await import('../../content-scripts/email-detector');
      contentScript.handleMessage = mockHandler;
      
      // Set up listeners
      contentScript.setupMessageListeners();
      
      // Get the listener function that was registered
      const listener = mockOnMessage.addListener.mock.calls[0][0];
      
      // Simulate an incoming message
      const message = { action: 'secure_email_action', data: { test: true } };
      listener(message);
      
      // Verify the handler was called with the message
      expect(mockHandler).toHaveBeenCalledWith(message);
    });
  });
  
  describe('DOM Interaction', () => {
    it('should detect and interact with email compose interfaces', async () => {
      // Setup mock email interface
      const composeArea = document.createElement('div');
      composeArea.className = 'compose-mail';
      
      const subjectField = document.createElement('input');
      subjectField.type = 'text';
      subjectField.className = 'subject-input';
      
      const bodyField = document.createElement('textarea');
      bodyField.className = 'body-input';
      
      composeArea.appendChild(subjectField);
      composeArea.appendChild(bodyField);
      document.body.appendChild(composeArea);
      
      // Import the content script module
      const { detectEmailInterface, enhanceEmailSecurity } = await import('../../content-scripts/email-detector');
      
      // Test detection
      const interface = detectEmailInterface();
      expect(interface).not.toBeNull();
      expect(interface?.composeArea).toBe(composeArea);
      expect(interface?.subjectField).toBe(subjectField);
      expect(interface?.bodyField).toBe(bodyField);
      
      // Test enhancement
      enhanceEmailSecurity(interface);
      
      // Check if security elements were added
      const securityButton = composeArea.querySelector('.secure-email-button');
      expect(securityButton).not.toBeNull();
    });
  });
  
  describe('Event Handling', () => {
    it('should properly attach event listeners to injected elements', async () => {
      // Setup mock interfaces
      const secureButton = document.createElement('button');
      secureButton.className = 'secure-email-button';
      document.body.appendChild(secureButton);
      
      // Mock for addEventListener
      const addEventListenerSpy = vi.spyOn(secureButton, 'addEventListener');
      
      // Import the content script module
      const { setupEventListeners } = await import('../../content-scripts/email-detector');
      
      // Setup event listeners
      setupEventListeners();
      
      // Verify event listener was added
      expect(addEventListenerSpy).toHaveBeenCalledWith('click', expect.any(Function));
    });
    
    it('should trigger secure email flow when button is clicked', async () => {
      // Create button and add it to the DOM
      const secureButton = document.createElement('button');
      secureButton.className = 'secure-email-button';
      document.body.appendChild(secureButton);
      
      // Mock function to test
      const mockSecureEmail = vi.fn();
      
      // Import module and override function
      const contentScript = await import('../../content-scripts/email-detector');
      contentScript.secureEmail = mockSecureEmail;
      
      // Setup listeners
      contentScript.setupEventListeners();
      
      // Simulate click
      secureButton.click();
      
      // Verify secure email function was called
      expect(mockSecureEmail).toHaveBeenCalled();
    });
  });
}); 