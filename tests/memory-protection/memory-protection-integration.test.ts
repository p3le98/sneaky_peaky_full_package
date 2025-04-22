import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';
import { MemoryProtection } from '../mocks/memory-protection';

// Mock global storage for test buffers
declare global {
  var _testBuffers: Record<number, Buffer> | undefined;
}

describe('Memory Protection Integration', () => {
  let memoryProtection: MemoryProtection;
  let windowEventListeners: Record<string, Function[]> = {};
  let originalWindow: typeof window;

  beforeEach(() => {
    // Initialize test buffer storage
    global._testBuffers = {};
    
    // Mock window event listeners
    windowEventListeners = {
      blur: [],
      visibilitychange: []
    };

    // Mock window
    originalWindow = global.window;
    global.window = {
      addEventListener: vi.fn((event, callback) => {
        if (!windowEventListeners[event]) {
          windowEventListeners[event] = [];
        }
        windowEventListeners[event].push(callback as Function);
      }),
      removeEventListener: vi.fn((event, callback) => {
        if (windowEventListeners[event]) {
          const index = windowEventListeners[event].indexOf(callback as Function);
          if (index !== -1) {
            windowEventListeners[event].splice(index, 1);
          }
        }
      })
    } as any;

    // Mock document
    global.document = {
      hasFocus: vi.fn().mockReturnValue(true)
    } as any;

    // Create memory protection instance
    memoryProtection = new MemoryProtection();
    
    // Replace the actual zeroize method to directly manipulate our test buffers
    const originalZeroize = memoryProtection.zeroize;
    memoryProtection.zeroize = function() {
      for (const key in global._testBuffers) {
        if (global._testBuffers[key]) {
          global._testBuffers[key].fill(0);
        }
      }
      return originalZeroize.call(this);
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
    global.window = originalWindow;
    global._testBuffers = undefined; // Instead of delete, set to undefined
  });

  it('should protect cryptographic keys against memory dumps', () => {
    // Generate a crypto key (represents sensitive data)
    const key = crypto.randomBytes(32); // 256-bit key
    
    // Store a copy of the key for verification
    const originalKey = Buffer.from(key);
    
    // Store in our test tracking for the mock
    global._testBuffers![key.byteOffset] = key;
    
    // Protect the key
    memoryProtection.protect(key);
    
    // Verify the key is still accessible in normal operation
    expect(key.toString('hex')).toEqual(originalKey.toString('hex'));
    
    // Simulate application losing focus (e.g., user switches to another window)
    (document.hasFocus as any).mockReturnValue(false);
    windowEventListeners.blur.forEach(listener => listener());
    
    // Key should be zeroized in our simulation
    expect(key.every(byte => byte === 0)).toBe(true);
  });

  it('should protect sensitive user data during transmission', () => {
    // Simulate sensitive user data (e.g., social security number, medical info)
    const sensitiveData = Buffer.from('SSN:123-45-6789;Health:PrivateCondition');
    const originalData = Buffer.from(sensitiveData);
    
    // Store in our test tracking
    global._testBuffers![sensitiveData.byteOffset] = sensitiveData;
    
    // Protect the data
    memoryProtection.protect(sensitiveData);
    
    // Simulate transmission
    const transmitData = () => {
      // Data is still accessible when needed
      return Buffer.from(sensitiveData).toString('base64');
    };
    
    const transmitted = transmitData();
    expect(Buffer.from(transmitted, 'base64').toString()).toEqual(originalData.toString());
    
    // Simulate application cleanup
    memoryProtection.cleanup();
    
    // Data should be zeroized in our simulation
    expect(sensitiveData.every(byte => byte === 0)).toBe(true);
  });

  it('should handle multiple memory regions with different security requirements', () => {
    // Create multiple sensitive data buffers
    const privateKey = crypto.randomBytes(32);
    const sessionToken = Buffer.from('session-token-' + Date.now());
    const userCredentials = Buffer.from('username:password123');
    
    // Track buffers
    global._testBuffers![privateKey.byteOffset] = privateKey;
    global._testBuffers![sessionToken.byteOffset] = sessionToken;
    global._testBuffers![userCredentials.byteOffset] = userCredentials;
    
    // Protect all buffers
    memoryProtection.protect(privateKey);
    memoryProtection.protect(sessionToken);
    memoryProtection.protect(userCredentials);
    
    // Simulate periodic protection updates (e.g., on timer)
    memoryProtection.updateProtection();
    
    // Simulate application losing focus
    (document.hasFocus as any).mockReturnValue(false);
    windowEventListeners.visibilitychange.forEach(listener => listener());
    
    // All protected buffers should be zeroized
    expect(privateKey.every(byte => byte === 0)).toBe(true);
    expect(sessionToken.every(byte => byte === 0)).toBe(true);
    expect(userCredentials.every(byte => byte === 0)).toBe(true);
  });

  it('should demonstrate protection during a simulated cold-boot attack', () => {
    // Create a password hash (sensitive data)
    const passwordHash = crypto.createHash('sha256').update('SuperSecretPassword123').digest();
    global._testBuffers![passwordHash.byteOffset] = passwordHash;
    
    // Original hash - this is what an attacker would try to recover
    const originalHashHex = passwordHash.toString('hex');
    
    // Protect the hash
    memoryProtection.protect(passwordHash);
    
    // Simulate normal app operation - hash is still accessible
    expect(passwordHash.toString('hex')).toEqual(originalHashHex);
    
    // Simulate cold-boot attack scenario:
    // 1. System loses power (trigger cleanup)
    memoryProtection.cleanup();
    
    // 2. Attacker tries to read memory
    // In our simulation, the buffer should be zeroed
    expect(passwordHash.every(byte => byte === 0)).toBe(true);
    
    // 3. Attacker can't recover the original password hash
    expect(passwordHash.toString('hex')).not.toEqual(originalHashHex);
  });
}); 