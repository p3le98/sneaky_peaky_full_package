import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SecureEmailComposition, SECURE_EMAIL_COMPOSITION_OPTIONS } from '../../src/security/secure-email-composition';

describe('SecureEmailComposition', () => {
  // Mock crypto.subtle
  const mockGenerateKey = vi.fn();
  const mockEncrypt = vi.fn();
  const mockDecrypt = vi.fn();
  
  // Mock DOM APIs
  const mockAddEventListener = vi.fn();
  const mockRemoveEventListener = vi.fn();
  const mockDocument = {
    addEventListener: mockAddEventListener,
    removeEventListener: mockRemoveEventListener,
    createElement: vi.fn(),
    querySelector: vi.fn(),
    querySelectorAll: vi.fn(() => []),
    body: {
      appendChild: vi.fn(),
      removeChild: vi.fn(),
      contains: vi.fn()
    },
    execCommand: vi.fn()
  };
  
  // Mock window
  const mockMessageChannel = {
    port1: {
      onmessage: null,
      postMessage: vi.fn()
    },
    port2: {
      postMessage: vi.fn()
    }
  };
  
  const mockCreateIframe = () => {
    const iframe = {
      contentWindow: {
        postMessage: vi.fn(),
        addEventListener: mockAddEventListener,
        removeEventListener: mockRemoveEventListener
      },
      style: {},
      setAttribute: vi.fn(),
      sandbox: {
        add: vi.fn()
      },
      addEventListener: mockAddEventListener,
      removeEventListener: mockRemoveEventListener
    };
    return iframe;
  };
  
  // Mock TextEncoder and TextDecoder
  const mockEncode = vi.fn();
  const mockDecode = vi.fn();
  
  beforeEach(() => {
    // Set up crypto mock
    mockGenerateKey.mockResolvedValue('mock-key');
    mockEncrypt.mockImplementation(async (_, __, data) => {
      return new ArrayBuffer(data.byteLength + 16); // Simulate encryption overhead
    });
    mockDecrypt.mockImplementation(async () => {
      return new Uint8Array(Buffer.from('decrypted content')).buffer;
    });
    
    global.crypto = {
      subtle: {
        generateKey: mockGenerateKey,
        encrypt: mockEncrypt,
        decrypt: mockDecrypt
      },
      getRandomValues: vi.fn(arr => arr)
    } as any;
    
    // Set up TextEncoder/Decoder mocks
    mockEncode.mockImplementation(text => new Uint8Array(Buffer.from(text)));
    mockDecode.mockImplementation(() => 'decrypted content');
    
    global.TextEncoder = vi.fn(() => ({
      encode: mockEncode
    })) as any;
    
    global.TextDecoder = vi.fn(() => ({
      decode: mockDecode
    })) as any;
    
    // Set up DOM mocks
    global.document = mockDocument as any;
    
    global.HTMLIFrameElement = vi.fn(() => mockCreateIframe()) as any;
    
    global.MessageChannel = vi.fn(() => mockMessageChannel) as any;
    
    global.window = {
      navigator: {
        clipboard: {
          writeText: vi.fn(),
          readText: vi.fn()
        }
      }
    } as any;
  });
  
  afterEach(() => {
    vi.clearAllMocks();
  });
  
  describe('initialization', () => {
    it('should initialize with essential tier by default', () => {
      const secureComposition = new SecureEmailComposition();
      
      // @ts-ignore - access private property for testing
      expect(secureComposition.currentTier).toBe('essential');
      // @ts-ignore - access private property for testing
      expect(secureComposition.options).toEqual(SECURE_EMAIL_COMPOSITION_OPTIONS.essential);
    });
    
    it('should initialize with specified tier', () => {
      const secureComposition = new SecureEmailComposition('maximum');
      
      // @ts-ignore - access private property for testing
      expect(secureComposition.currentTier).toBe('maximum');
      // @ts-ignore - access private property for testing
      expect(secureComposition.options).toEqual(SECURE_EMAIL_COMPOSITION_OPTIONS.maximum);
    });
    
    it('should set up encryption when enabled', async () => {
      const secureComposition = new SecureEmailComposition();
      await secureComposition.initialize();
      
      expect(mockGenerateKey).toHaveBeenCalledWith(
        {
          name: 'AES-GCM',
          length: 256,
        },
        true,
        ['encrypt', 'decrypt']
      );
    });
  });
  
  describe('content encryption', () => {
    it('should encrypt content correctly', async () => {
      const secureComposition = new SecureEmailComposition();
      await secureComposition.initialize();
      
      const content = 'Secret message';
      const encrypted = await secureComposition.encryptContent(content);
      
      expect(mockEncode).toHaveBeenCalledWith(content);
      expect(mockEncrypt).toHaveBeenCalled();
      expect(encrypted).toBeInstanceOf(ArrayBuffer);
    });
    
    it('should throw error if encryption key is not initialized', async () => {
      const secureComposition = new SecureEmailComposition();
      // Don't initialize
      
      await expect(secureComposition.encryptContent('Secret message')).rejects.toThrow('Encryption key not initialized');
    });
    
    it('should decrypt content correctly', async () => {
      const secureComposition = new SecureEmailComposition();
      await secureComposition.initialize();
      
      // Create mock encrypted content with IV at the beginning
      const mockEncryptedData = new ArrayBuffer(28);
      
      const decrypted = await secureComposition.decryptContent(mockEncryptedData);
      
      expect(mockDecrypt).toHaveBeenCalled();
      expect(decrypted).toBe('decrypted content');
    });
  });
  
  describe('tier management', () => {
    it('should update tier settings', async () => {
      const secureComposition = new SecureEmailComposition('essential');
      await secureComposition.initialize();
      
      // @ts-ignore - access private property for testing
      expect(secureComposition.isActive).toBe(true);
      
      await secureComposition.updateTier('maximum');
      
      // @ts-ignore - access private property for testing
      expect(secureComposition.currentTier).toBe('maximum');
      // @ts-ignore - access private property for testing
      expect(secureComposition.options).toEqual(SECURE_EMAIL_COMPOSITION_OPTIONS.maximum);
    });
  });
  
  describe('content purging', () => {
    it('should purge content from memory', async () => {
      const secureComposition = new SecureEmailComposition();
      await secureComposition.initialize();
      
      // Mock internal state
      // @ts-ignore - set private property for testing
      secureComposition.encryptionKey = 'some-key';
      
      await secureComposition.purgeContent();
      
      // @ts-ignore - access private property for testing
      expect(secureComposition.encryptionKey).toBeNull();
    });
  });
  
  describe('cleanup', () => {
    it('should clean up resources when called', async () => {
      const secureComposition = new SecureEmailComposition('maximum');
      await secureComposition.initialize();
      
      await secureComposition.cleanup();
      
      // @ts-ignore - access private property for testing
      expect(secureComposition.isActive).toBe(false);
      expect(mockRemoveEventListener).toHaveBeenCalled();
    });
  });
}); 