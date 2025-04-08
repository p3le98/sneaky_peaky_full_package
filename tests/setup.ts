import '@types/jest';
import '@types/node';

// Define minimal mock interfaces
interface MockSubtleCrypto {
  digest: (algorithm: string, data: BufferSource) => Promise<Uint8Array>;
  generateKey: () => Promise<{ publicKey: Uint8Array; privateKey: Uint8Array }>;
  sign: () => Promise<Uint8Array>;
  verify: () => Promise<boolean>;
}

interface MockCrypto {
  getRandomValues: (array: Uint8Array) => Uint8Array;
  subtle: MockSubtleCrypto;
}

interface MockWebAssembly {
  instantiateStreaming: (url: string | URL) => Promise<{
    instance: {
      exports: {
        generateQRCode: () => Uint8Array;
        generateAnimatedQRCode: () => Uint8Array;
      };
    };
  }>;
}

interface MockIDBObjectStore {
  add: () => void;
  get: () => void;
  put: () => void;
  delete: () => void;
}

interface MockIDBTransaction {
  objectStore: () => MockIDBObjectStore;
}

interface MockIDBOpenDBRequest {
  addEventListener: () => void;
  removeEventListener: () => void;
  result: {
    transaction: () => MockIDBTransaction;
  };
}

interface MockIDBFactory {
  open: () => MockIDBOpenDBRequest;
}

interface MockLockManager {
  request: (name: string, callback: () => Promise<void>) => Promise<void>;
}

interface MockNavigator {
  locks: MockLockManager;
}

// Create mock implementations
const mockCrypto: MockCrypto = {
  getRandomValues: (array: Uint8Array) => {
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(Math.random() * 256);
    }
    return array;
  },
  subtle: {
    digest: async () => {
      const hash = new Uint8Array(32);
      for (let i = 0; i < hash.length; i++) {
        hash[i] = Math.floor(Math.random() * 256);
      }
      return hash;
    },
    generateKey: async () => ({
      publicKey: new Uint8Array(32),
      privateKey: new Uint8Array(32)
    }),
    sign: async () => new Uint8Array(64),
    verify: async () => true
  }
};

const mockWebAssembly: MockWebAssembly = {
  instantiateStreaming: async () => ({
    instance: {
      exports: {
        generateQRCode: () => new Uint8Array(1024),
        generateAnimatedQRCode: () => new Uint8Array(1024 * 10)
      }
    }
  })
};

const mockIndexedDB: MockIDBFactory = {
  open: () => ({
    addEventListener: () => {},
    removeEventListener: () => {},
    result: {
      transaction: () => ({
        objectStore: () => ({
          add: () => {},
          get: () => {},
          put: () => {},
          delete: () => {}
        })
      })
    }
  })
};

const mockNavigator: MockNavigator = {
  locks: {
    request: async (name: string, callback: () => Promise<void>) => {
      await callback();
    }
  }
};

// Extend the global namespace
declare global {
  namespace NodeJS {
    interface Global {
      crypto: MockCrypto;
      WebAssembly: MockWebAssembly;
      indexedDB: MockIDBFactory;
      navigator: MockNavigator;
    }
  }
}

// Create a mock environment object
const mockEnv = {
  crypto: mockCrypto,
  WebAssembly: mockWebAssembly,
  indexedDB: mockIndexedDB,
  navigator: mockNavigator
};

// Export the mock environment
export default mockEnv; 