import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import mockEnv from '../setup';

// Browser environment mocks
const browserEnvironments = {
  chrome: {
    name: 'chrome',
    version: '100.0.0',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.0.0 Safari/537.36',
    vendor: 'Google Inc.',
    webExtensionAPI: {
      runtime: {
        getManifest: vi.fn().mockReturnValue({ manifest_version: 3 }),
        sendMessage: vi.fn(),
        onMessage: { addListener: vi.fn(), removeListener: vi.fn() }
      },
      storage: {
        local: { get: vi.fn(), set: vi.fn() },
        sync: { get: vi.fn(), set: vi.fn() }
      }
    },
    features: {
      supportsWebLocks: true,
      supportsWebCrypto: true,
      supportsWebAssembly: true,
      supportsServiceWorker: true
    }
  },
  firefox: {
    name: 'firefox',
    version: '98.0.0',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:98.0) Gecko/20100101 Firefox/98.0',
    vendor: '',
    webExtensionAPI: {
      runtime: {
        getManifest: vi.fn().mockReturnValue({ manifest_version: 2 }),
        sendMessage: vi.fn(),
        onMessage: { addListener: vi.fn(), removeListener: vi.fn() }
      },
      storage: {
        local: { get: vi.fn(), set: vi.fn() },
        sync: { get: vi.fn(), set: vi.fn() }
      },
      browser: { 
        runtime: { 
          getManifest: vi.fn().mockReturnValue({ manifest_version: 2 }),
          sendMessage: vi.fn(),
          onMessage: { addListener: vi.fn(), removeListener: vi.fn() }
        }
      }
    },
    features: {
      supportsWebLocks: false,
      supportsWebCrypto: true,
      supportsWebAssembly: true,
      supportsServiceWorker: true
    }
  },
  safari: {
    name: 'safari',
    version: '15.4',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 12_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.4 Safari/605.1.15',
    vendor: 'Apple Computer, Inc.',
    webExtensionAPI: {
      runtime: {
        getManifest: vi.fn().mockReturnValue({ manifest_version: 2 }),
        sendMessage: vi.fn(),
        onMessage: { addListener: vi.fn(), removeListener: vi.fn() }
      },
      storage: {
        local: { get: vi.fn(), set: vi.fn() },
        sync: { get: vi.fn(), set: vi.fn() }
      }
    },
    features: {
      supportsWebLocks: false,
      supportsWebCrypto: true,
      supportsWebAssembly: true,
      supportsServiceWorker: false
    }
  }
};

// Set up the original environment
const originalWindow = { ...global.window };
const originalNavigator = { ...global.navigator };
const originalChrome = global.chrome;

describe('Cross-Browser Compatibility Tests', () => {
  // Restore original environment after each test
  afterEach(() => {
    global.window = originalWindow;
    global.navigator = originalNavigator;
    global.chrome = originalChrome;
    vi.clearAllMocks();
  });
  
  describe('Browser Detection', () => {
    it('should correctly detect each browser type', async () => {
      // Test for each supported browser
      for (const [browserName, env] of Object.entries(browserEnvironments)) {
        // Set up the environment for this browser
        mockBrowserEnvironment(env);
        
        // Import the module (fresh import for each browser)
        const { BrowserDetector } = await import('../../src/utils/browser-detection');
        
        // Create detector and get browser info
        const detector = new BrowserDetector();
        const browserInfo = detector.detectBrowser();
        
        // Verify detection
        expect(browserInfo.name).toBe(browserName);
        expect(browserInfo.version).toBe(env.version);
        expect(browserInfo.supportsRequiredFeatures).toBe(
          env.features.supportsWebCrypto && 
          env.features.supportsWebAssembly
        );
      }
    });
  });
  
  describe('Feature Detection and Polyfills', () => {
    it('should detect missing features and apply polyfills when needed', async () => {
      // Test for Firefox (missing WebLocks)
      mockBrowserEnvironment(browserEnvironments.firefox);
      
      // Import modules
      const { FeatureDetector } = await import('../../src/utils/feature-detection');
      const { WebLocksPolyfill } = await import('../../src/utils/polyfills');
      
      // Spy on polyfill application
      const polyfillSpy = vi.spyOn(WebLocksPolyfill.prototype, 'apply');
      
      // Create detector and check features
      const detector = new FeatureDetector();
      await detector.checkAndPolyfill();
      
      // Verify the WebLocks polyfill was applied
      expect(polyfillSpy).toHaveBeenCalled();
      
      // Now try with Chrome (has all features)
      vi.clearAllMocks();
      mockBrowserEnvironment(browserEnvironments.chrome);
      
      // Create new detector and check features
      const chromeDetector = new FeatureDetector();
      await chromeDetector.checkAndPolyfill();
      
      // Verify no polyfills were applied
      expect(polyfillSpy).not.toHaveBeenCalled();
    });
  });
  
  describe('Manifest Compatibility', () => {
    it('should adapt to different manifest versions', async () => {
      // Test for Chrome (Manifest V3)
      mockBrowserEnvironment(browserEnvironments.chrome);
      
      // Import module
      const { ExtensionManager } = await import('../../src/utils/extension-manager');
      
      // Create manager and get manifest info
      const chromeManager = new ExtensionManager();
      const chromeManifestInfo = chromeManager.getManifestInfo();
      
      // Verify correct manifest version
      expect(chromeManifestInfo.version).toBe(3);
      
      // Now try with Firefox (Manifest V2)
      mockBrowserEnvironment(browserEnvironments.firefox);
      
      // Create new manager and get manifest info
      const firefoxManager = new ExtensionManager();
      const firefoxManifestInfo = firefoxManager.getManifestInfo();
      
      // Verify correct manifest version
      expect(firefoxManifestInfo.version).toBe(2);
    });
  });
  
  describe('Storage Compatibility', () => {
    it('should handle storage differences between browsers', async () => {
      // Test storage in Chrome
      mockBrowserEnvironment(browserEnvironments.chrome);
      
      // Mock storage functions
      const chromeStorage = browserEnvironments.chrome.webExtensionAPI.storage;
      chromeStorage.local.get.mockImplementation((keys, callback) => {
        callback({ testKey: 'chrome value' });
      });
      
      // Import module
      const { StorageManager } = await import('../../src/utils/storage-manager');
      
      // Create manager and get value
      const chromeStorageManager = new StorageManager();
      const chromeValue = await chromeStorageManager.getValue('testKey');
      
      // Verify the value
      expect(chromeValue).toBe('chrome value');
      
      // Now try with Firefox
      mockBrowserEnvironment(browserEnvironments.firefox);
      
      // Mock Firefox storage
      const firefoxStorage = browserEnvironments.firefox.webExtensionAPI.storage;
      firefoxStorage.local.get.mockImplementation((keys, callback) => {
        callback({ testKey: 'firefox value' });
      });
      
      // Create new manager and get value
      const firefoxStorageManager = new StorageManager();
      const firefoxValue = await firefoxStorageManager.getValue('testKey');
      
      // Verify the value
      expect(firefoxValue).toBe('firefox value');
    });
  });
  
  describe('API Compatibility', () => {
    it('should handle different WebExtension API implementations', async () => {
      // Test Chrome's API
      mockBrowserEnvironment(browserEnvironments.chrome);
      
      // Import module
      const { APIManager } = await import('../../src/utils/api-manager');
      
      // Create manager and test API calls
      const chromeAPIManager = new APIManager();
      
      // Test message sending
      await chromeAPIManager.sendMessage({ type: 'test' });
      expect(browserEnvironments.chrome.webExtensionAPI.runtime.sendMessage)
        .toHaveBeenCalledWith({ type: 'test' });
      
      // Now try with Firefox
      mockBrowserEnvironment(browserEnvironments.firefox);
      
      // Create new manager
      const firefoxAPIManager = new APIManager();
      
      // Test message sending
      await firefoxAPIManager.sendMessage({ type: 'test' });
      expect(browserEnvironments.firefox.webExtensionAPI.runtime.sendMessage)
        .toHaveBeenCalledWith({ type: 'test' });
    });
  });
});

// Helper function to mock browser environment
function mockBrowserEnvironment(env: typeof browserEnvironments.chrome) {
  // Mock window properties
  global.window = {
    ...global.window,
    navigator: {
      userAgent: env.userAgent,
      vendor: env.vendor
    }
  } as any;
  
  // Mock browser-specific API
  if (env.name === 'chrome') {
    global.chrome = env.webExtensionAPI as any;
  } else if (env.name === 'firefox') {
    global.browser = env.webExtensionAPI.browser as any;
  }
  
  // Mock feature detection
  global.navigator = {
    ...global.navigator,
    userAgent: env.userAgent,
    vendor: env.vendor
  } as any;
  
  // Mock Web Crypto API
  if (env.features.supportsWebCrypto) {
    global.crypto = {
      subtle: {
        encrypt: vi.fn(),
        decrypt: vi.fn(),
        generateKey: vi.fn(),
        importKey: vi.fn(),
        exportKey: vi.fn()
      }
    } as any;
  }
  
  // Mock WebAssembly
  if (env.features.supportsWebAssembly) {
    global.WebAssembly = {
      instantiate: vi.fn(),
      Module: vi.fn(),
      Instance: vi.fn()
    } as any;
  }
  
  // Mock Service Worker
  if (env.features.supportsServiceWorker) {
    global.ServiceWorker = vi.fn() as any;
    global.ServiceWorkerRegistration = vi.fn() as any;
  }
  
  // Mock Web Locks API
  if (env.features.supportsWebLocks) {
    global.navigator.locks = {
      request: vi.fn(),
      query: vi.fn()
    } as any;
  }
} 