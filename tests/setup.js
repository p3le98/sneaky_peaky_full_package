// Mock browser environment
global.chrome = {
  runtime: {
    sendMessage: async (message) => {
      // Mock response for key exchange
      if (message.type === 'REQUEST_PUBLIC_KEY') {
        return {
          success: true,
          publicKey: 'mock-public-key'
        };
      }
      return { success: true };
    }
  },
  storage: {
    local: {
      get: async () => ({ securityTier: 'maximum' }),
      set: async () => {}
    }
  }
};

// Mock Buffer for browser environment
global.Buffer = require('buffer').Buffer;

// Mock crypto for browser environment
const crypto = require('crypto');
global.crypto = {
  subtle: crypto.webcrypto.subtle,
  getRandomValues: (buffer) => crypto.randomFillSync(buffer)
};

// Mock TextEncoder/TextDecoder for browser environment
const { TextEncoder, TextDecoder } = require('util');
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// Mock WebSocket for browser environment
global.WebSocket = class WebSocket {
  constructor() {
    this.readyState = 1;
    this.onopen = () => {};
    this.onmessage = () => {};
    this.onclose = () => {};
    this.onerror = () => {};
  }

  send(data) {
    this.onmessage({ data });
  }

  close() {
    this.onclose();
  }
}; 