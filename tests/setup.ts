import { vi } from 'vitest';
import '@testing-library/jest-dom';
import 'vitest-canvas-mock';

// Define mock interfaces
interface MockLockManager {
  request: (name: string, callback: () => Promise<void>) => Promise<any>;
}

// Mock Buffer if not available
if (typeof Buffer === 'undefined') {
  // @ts-ignore - mock Buffer implementation
  global.Buffer = {
    from: (data: string | ArrayBufferLike | Iterable<number>) => {
      return new Uint8Array(data as any);
    },
    alloc: (size: number, fill?: number) => {
      return new Uint8Array(size).fill(fill || 0);
    }
  } as any;
}

// Mock browser crypto.subtle API
const mockSubtle = {
  digest: vi.fn().mockImplementation(async () => new ArrayBuffer(32)),
  generateKey: vi.fn().mockImplementation(async () => ({
    type: 'secret',
    extractable: true,
    algorithm: { name: 'AES-GCM' },
    usages: ['encrypt', 'decrypt']
  })),
  exportKey: vi.fn().mockImplementation(async () => new ArrayBuffer(32)),
  importKey: vi.fn().mockImplementation(async () => ({
    type: 'secret',
    extractable: true,
    algorithm: { name: 'AES-GCM' },
    usages: ['encrypt', 'decrypt']
  })),
  sign: vi.fn().mockImplementation(async () => new ArrayBuffer(64)),
  verify: vi.fn().mockImplementation(async () => true),
  encrypt: vi.fn().mockImplementation(async () => new ArrayBuffer(50)),
  decrypt: vi.fn().mockImplementation(async (algorithm, key, data) => {
    return new TextEncoder().encode('Secret message').buffer;
  }),
  deriveKey: vi.fn().mockImplementation(async () => ({
    type: 'secret',
    extractable: true,
    algorithm: { name: 'AES-GCM' },
    usages: ['encrypt', 'decrypt']
  })),
  deriveBits: vi.fn().mockImplementation(async () => new ArrayBuffer(32)),
};

// Mock crypto object
const mockCrypto = {
  getRandomValues: vi.fn((array) => {
    const bytes = new Uint8Array(array.length);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
    if (array instanceof Uint8Array) {
      array.set(bytes);
    }
    return array;
  }),
  subtle: mockSubtle,
  randomUUID: vi.fn(() => '12345678-1234-1234-1234-123456789012'),
};

// Create a proxy for the crypto object
const cryptoProxy = new Proxy(mockCrypto, {
  get(target, prop) {
    if (prop in target) {
      return target[prop];
    }
    return undefined;
  },
  set() {
    return true;
  }
});

// Mock navigator with required properties
const mockNavigator = {
  locks: {
    request: async (name: string, callback: () => Promise<void>) => {
      await callback();
      return null;
    },
  } as unknown as MockLockManager,
  clipboard: {
    writeText: vi.fn(),
    readText: vi.fn(),
  },
  mediaDevices: {
    getUserMedia: vi.fn(),
  },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
  deviceMemory: 8,
  hardwareConcurrency: 8,
  credentials: {
    create: vi.fn(),
    get: vi.fn()
  }
};

// Mock DOM elements and methods
const mockDocument = {
  hasFocus: vi.fn().mockReturnValue(true),
  createElement: vi.fn((tagName) => {
    if (tagName === 'canvas') {
      return {
        getContext: () => ({
          fillRect: vi.fn(),
          fillStyle: '',
          clearRect: vi.fn(),
        }),
        width: 256,
        height: 256,
        toDataURL: vi.fn(() => 'data:image/png;base64,123456789'),
      };
    }
    if (tagName === 'iframe') {
      return {
        sandbox: {
          add: vi.fn(),
        },
        style: {},
        contentWindow: {
          document: {
            write: vi.fn(),
            close: vi.fn(),
          },
        },
      };
    }
    return { tagName };
  }),
  getElementById: vi.fn(() => ({
    innerHTML: '',
  })),
};

// Mock window object
const mockWindow = {
  crypto: cryptoProxy,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  navigator: mockNavigator,
  document: mockDocument,
  indexedDB: {
    open: vi.fn().mockImplementation(() => {
      const request = {
        onupgradeneeded: null as Function | null,
        onsuccess: null as Function | null,
        result: {
          transaction: vi.fn().mockReturnValue({
            objectStore: vi.fn().mockReturnValue({
              put: vi.fn(),
              get: vi.fn(),
              delete: vi.fn(),
              clear: vi.fn(),
            }),
          }),
          createObjectStore: vi.fn().mockReturnValue({
            createIndex: vi.fn(),
          }),
          objectStoreNames: { contains: vi.fn().mockReturnValue(true) },
        },
      };
      
      // Simulate async operation to call handlers
      setTimeout(() => {
        if (request.onupgradeneeded) {
          request.onupgradeneeded({ target: request });
        }
        if (request.onsuccess) {
          request.onsuccess({ target: request });
        }
      }, 0);
      
      return request;
    }),
  },
};

// Set up global mocks using vi.stubGlobal
vi.stubGlobal('crypto', cryptoProxy);
vi.stubGlobal('navigator', mockNavigator);
vi.stubGlobal('document', mockDocument);
vi.stubGlobal('window', mockWindow);

// Mock FileReader class
class MockFileReader {
  onload: ((this: FileReader, ev: any) => any) | null = null;
  onerror: ((this: FileReader, ev: any) => any) | null = null;
  result: ArrayBuffer | null = null;
  
  readAsArrayBuffer(blob: Blob): void {
    this.result = new ArrayBuffer(blob.size);
    setTimeout(() => {
      if (this.onload) {
        this.onload.call(this, {
          target: { result: this.result }
        } as any);
      }
    }, 0);
  }
  
  readAsText(blob: Blob): void {
    this.result = new TextEncoder().encode('mock text content').buffer;
    setTimeout(() => {
      if (this.onload) {
        this.onload.call(this, {
          target: { result: this.result }
        } as any);
      }
    }, 0);
  }
}

vi.stubGlobal('FileReader', MockFileReader);

// Mock ProgressEvent class
class ProgressEvent extends Event {
  constructor(type: string, eventInitDict?: ProgressEventInit) {
    super(type, eventInitDict);
    this.lengthComputable = eventInitDict?.lengthComputable ?? false;
    this.loaded = eventInitDict?.loaded ?? 0;
    this.total = eventInitDict?.total ?? 0;
  }
  readonly lengthComputable: boolean;
  readonly loaded: number;
  readonly total: number;
}

vi.stubGlobal('ProgressEvent', ProgressEvent);

// Mock fetch in non-browser environments using vi.fn()
if (typeof fetch === 'undefined') {
  vi.stubGlobal('fetch', vi.fn());
}

// Configure global test timeout
vi.setConfig({ testTimeout: 10000 });

// Export mock environment for test reuse
export const mockEnv = {
  crypto: mockCrypto,
  navigator: mockNavigator,
  document: mockDocument,
  window: mockWindow,
};

// Mock setTimeout
global.setTimeout = vi.fn((callback) => {
  callback();
  return 1;
}) as any;

// Mock crypto
global.crypto = {
  subtle: {
    generateKey: vi.fn(),
    exportKey: vi.fn(),
    importKey: vi.fn(),
    encrypt: vi.fn(),
    decrypt: vi.fn(),
    sign: vi.fn(),
    verify: vi.fn(),
    digest: vi.fn()
  }
} as any;

// Mock navigator
global.navigator = {
  credentials: {
    create: vi.fn(),
    get: vi.fn()
  }
} as any; 