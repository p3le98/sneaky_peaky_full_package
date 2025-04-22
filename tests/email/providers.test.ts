import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import mockEnv from '../setup';

// Mock the worker messaging system
const mockPostMessage = vi.fn();
global.Worker = vi.fn().mockImplementation(() => ({
  postMessage: mockPostMessage,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn()
}));

// Mock fetch for API calls
global.fetch = vi.fn();

describe('Email Provider Integration Tests', () => {
  let originalWindow: any;
  
  beforeEach(() => {
    // Store original window and implement mocks
    originalWindow = { ...global.window };
    vi.stubGlobal('window', {
      ...originalWindow,
      location: { href: '' },
      document: {
        body: {
          setAttribute: vi.fn(),
          appendChild: vi.fn(),
          querySelector: vi.fn()
        }
      }
    });
    // Reset mocks between tests
    vi.clearAllMocks();
  });

  afterEach(() => {
    // Restore original window
    vi.stubGlobal('window', originalWindow);
  });

  describe('Gmail Integration', () => {
    beforeEach(() => {
      // Mock Gmail-specific properties and methods
      global.window.location.href = 'https://mail.google.com';
      global.window.document.body.setAttribute('data-provider', 'gmail');
    });

    it('should detect Gmail as the current provider', async () => {
      // Import the module
      const { detectProvider } = await import('../../content-scripts/email-detector');
      const provider = detectProvider();
      expect(provider).toBe('gmail');
    });

    it('should inject UI elements properly into Gmail interface', async () => {
      // Import the module
      const { injectSecureEmailUI } = await import('../../content-scripts/email-detector');
      
      // Create mock compose area
      const composeArea = document.createElement('div');
      composeArea.classList.add('compose-area');
      document.body.appendChild(composeArea);
      
      // Run the function
      injectSecureEmailUI();
      
      // Check if the UI was injected properly
      const secureEmailWarning = document.querySelector('.secure-email-warning');
      expect(secureEmailWarning).not.toBeNull();
      expect(secureEmailWarning?.classList.contains('gmail-style')).toBe(true);
    });

    it('should encrypt and send email through Gmail', async () => {
      // Mock the Tor worker
      const mockTorWorker = {
        postMessage: mockPostMessage
      };
      
      // Import the module
      const { sendSecureEmail } = await import('../../content-scripts/email-detector');
      
      // Test data
      const recipient = 'test@example.com';
      const subject = 'Test Subject';
      const body = 'Test Body';
      
      // Call the function
      await sendSecureEmail(mockTorWorker as any, recipient, subject, body);
      
      // Verify the worker received correct message
      expect(mockPostMessage).toHaveBeenCalledWith({
        action: 'send_email',
        provider: 'gmail',
        recipient,
        subject,
        body: expect.any(String) // Encrypted body
      });
    });
  });

  describe('Outlook Integration', () => {
    beforeEach(() => {
      // Mock Outlook-specific properties
      global.window.location.href = 'https://outlook.live.com';
      global.window.document.body.setAttribute('data-provider', 'outlook');
    });

    it('should detect Outlook as the current provider', async () => {
      const { detectProvider } = await import('../../content-scripts/email-detector');
      const provider = detectProvider();
      expect(provider).toBe('outlook');
    });

    it('should inject UI elements properly into Outlook interface', async () => {
      const { injectSecureEmailUI } = await import('../../content-scripts/email-detector');
      
      // Create mock compose area
      const composeArea = document.createElement('div');
      composeArea.classList.add('_24ADD');  // Outlook's compose area class
      document.body.appendChild(composeArea);
      
      // Run the function
      injectSecureEmailUI();
      
      // Check if the UI was injected properly
      const secureEmailOptions = document.querySelector('.secure-email-options');
      expect(secureEmailOptions).not.toBeNull();
      expect(secureEmailOptions?.classList.contains('outlook-style')).toBe(true);
    });

    it('should encrypt and send email through Outlook', async () => {
      // Mock the Tor worker
      const mockTorWorker = {
        postMessage: mockPostMessage
      };
      
      // Import the module
      const { sendSecureEmail } = await import('../../content-scripts/email-detector');
      
      // Test data
      const recipient = 'test@example.com';
      const subject = 'Test Subject';
      const body = 'Test Body';
      
      // Call the function
      await sendSecureEmail(mockTorWorker as any, recipient, subject, body);
      
      // Verify the worker received correct message
      expect(mockPostMessage).toHaveBeenCalledWith({
        action: 'send_email',
        provider: 'outlook',
        recipient,
        subject,
        body: expect.any(String) // Encrypted body
      });
    });
  });

  describe('ProtonMail Integration', () => {
    beforeEach(() => {
      // Mock ProtonMail-specific properties
      global.window.location.href = 'https://mail.protonmail.com';
      global.window.document.body.setAttribute('data-provider', 'protonmail');
    });

    it('should detect ProtonMail as the current provider', async () => {
      const { detectProvider } = await import('../../content-scripts/email-detector');
      const provider = detectProvider();
      expect(provider).toBe('protonmail');
    });

    it('should respect ProtonMail\'s existing encryption when detected', async () => {
      // Import the module
      const { detectEncryption } = await import('../../content-scripts/email-detector');
      
      // Create mock ProtonMail encryption indicator
      const encryptionIndicator = document.createElement('div');
      encryptionIndicator.classList.add('encryption-indicator');
      encryptionIndicator.setAttribute('data-encrypted', 'true');
      document.body.appendChild(encryptionIndicator);
      
      // Test detection
      const isAlreadyEncrypted = detectEncryption();
      expect(isAlreadyEncrypted).toBe(true);
    });

    it('should add additional layer of protection for ProtonMail emails', async () => {
      // Mock the Tor worker
      const mockTorWorker = {
        postMessage: mockPostMessage
      };
      
      // Import the module
      const { enhanceProtonMailSecurity } = await import('../../content-scripts/email-detector');
      
      // Call the function with test email
      await enhanceProtonMailSecurity(mockTorWorker as any, 'test@example.com');
      
      // Verify Tor circuit request
      expect(mockPostMessage).toHaveBeenCalledWith({
        action: 'create_circuit',
        purpose: 'email',
        security_level: 'high'
      });
    });
  });
}); 