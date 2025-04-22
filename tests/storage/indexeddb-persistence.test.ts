import { describe, it, expect, vi, beforeEach, afterEach, Mock } from 'vitest';

// Create a more sophisticated mock for IndexedDB
const databases: Record<string, any> = {};
const dbConfigs: Map<string, { version: number, stores: Array<{ name: string, keyPath: string, autoIncrement?: boolean }> }> = new Map();

interface MockObjectStore {
  add: Mock;
  put: Mock;
  get: Mock;
  delete: Mock;
  clear: Mock;
  name: string;
  _storeName?: string;
  _dbName?: string;
  _data: Record<string, any>;
  _keyPath: string;
  _autoIncrement: boolean;
}

interface MockDatabase {
  createObjectStore: Mock;
  transaction: Mock;
  close: Mock;
  _name: string;
  objectStoreNames: {
    contains: Mock;
  };
}

const stores: { [key: string]: { [key: string]: MockObjectStore } } = {};

// Mock indexedDB
const mockDatabase: MockDatabase = {
  createObjectStore: vi.fn((storeName, options) => {
    const currentDB = mockDatabase._name || 'test-db';
    stores[currentDB] = stores[currentDB] || {};
    stores[currentDB][storeName] = { 
      ...mockObjectStore, 
      name: storeName,
      _data: {},
      _storeName: storeName,
      _dbName: currentDB,
      _keyPath: options?.keyPath || 'id',
      _autoIncrement: options?.autoIncrement || false
    };
    return stores[currentDB][storeName];
  }),
  transaction: vi.fn((storeNames, mode = 'readwrite') => {
    const currentDB = mockDatabase._name || 'test-db';
    const storeArray = Array.isArray(storeNames) ? storeNames : [storeNames];
    
    // Validate store names exist
    storeArray.forEach(storeName => {
      if (!stores[currentDB]?.[storeName]) {
        throw new Error(`Store ${storeName} not found`);
      }
    });
    
    return {
      ...mockTransaction,
      _dbName: currentDB,
      mode,
      objectStore: vi.fn((storeName) => {
        const store = stores[currentDB]?.[storeName];
        if (!store) {
          throw new Error(`Store ${storeName} not found`);
        }
        return store;
      })
    };
  }),
  close: vi.fn(),
  _name: 'test-db',
  objectStoreNames: {
    contains: vi.fn((name) => {
      const currentDB = mockDatabase._name || 'test-db';
      return !!stores[currentDB]?.[name];
    })
  }
};

const mockIDBRequest = {
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  result: null as any,
  error: null,
  onupgradeneeded: null as any,
  onsuccess: null as any,
  onerror: null as any,
  target: {
    result: mockDatabase
  }
};

const mockTransaction = {
  objectStore: vi.fn((storeName) => {
    const currentDB = (mockDatabase._name || 'test-db') as string;
    const store = stores[currentDB]?.[storeName];
    if (!store) {
      throw new Error(`Store ${storeName} not found`);
    }
    return store;
  }),
  _dbName: ''
};

const mockObjectStore: MockObjectStore = {
  name: '',
  _dbName: '',
  _storeName: '',
  _data: {} as Record<string, any>,
  _keyPath: 'id',
  _autoIncrement: false,
  add: vi.fn(function(value) {
    const request = { ...mockIDBRequest };
    setTimeout(() => {
      const dbName = this._dbName;
      const storeName = this.name;
      if (!dbName || !storeName) return;
      
      stores[dbName] = stores[dbName] || {};
      stores[dbName][storeName] = stores[dbName][storeName] || { _data: {} };
      
      const key = value[this._keyPath] || (this._autoIncrement ? Date.now() : undefined);
      if (key) {
        stores[dbName][storeName]._data[key] = value;
      }
      
      if (request.onsuccess) {
        request.onsuccess({ target: { result: key } });
      }
    }, 0);
    return request;
  }),
  put: vi.fn(function(value) {
    const request = { ...mockIDBRequest };
    setTimeout(() => {
      const dbName = this._dbName;
      const storeName = this.name;
      if (!dbName || !storeName) return;
      
      stores[dbName] = stores[dbName] || {};
      stores[dbName][storeName] = stores[dbName][storeName] || { _data: {} };
      
      const key = value[this._keyPath] || (this._autoIncrement ? Date.now() : undefined);
      if (key) {
        stores[dbName][storeName]._data[key] = value;
      }
      
      if (request.onsuccess) {
        request.onsuccess({ target: { result: key } });
      }
    }, 0);
    return request;
  }),
  get: vi.fn(function(key) {
    const request = { ...mockIDBRequest };
    setTimeout(() => {
      const dbName = this._dbName;
      const storeName = this.name;
      if (!dbName || !storeName) return;
      
      const store = stores[dbName]?.[storeName];
      const value = store?._data[key];
      
      if (request.onsuccess) {
        request.onsuccess({ target: { result: value } });
      }
    }, 0);
    return request;
  }),
  delete: vi.fn(function(key) {
    const request = { ...mockIDBRequest };
    setTimeout(() => {
      const dbName = this._dbName;
      const storeName = this.name;
      if (!dbName || !storeName) return;
      
      const store = stores[dbName]?.[storeName];
      if (store?._data) {
        delete store._data[key];
      }
      
      if (request.onsuccess) {
        request.onsuccess({ target: { result: undefined } });
      }
    }, 0);
    return request;
  }),
  clear: vi.fn(function() {
    const request = { ...mockIDBRequest };
    setTimeout(() => {
      const dbName = this._dbName;
      const storeName = this.name;
      if (!dbName || !storeName) return;
      
      const store = stores[dbName]?.[storeName];
      if (store) {
        store._data = {};
      }
      
      if (request.onsuccess) {
        request.onsuccess({ target: { result: undefined } });
      }
    }, 0);
    return request;
  })
};

// Mock the indexedDB global object
const mockIndexedDB = {
  open: vi.fn((name: string, version?: number) => {
    const request = { ...mockIDBRequest };
    mockDatabase._name = name;

    setTimeout(() => {
      const config = dbConfigs.get(name);
      if (config) {
        // Create stores if they don't exist
        config.stores.forEach(store => {
          if (!stores[name]?.[store.name]) {
            mockDatabase.createObjectStore(store.name, {
              keyPath: store.keyPath,
              autoIncrement: store.autoIncrement
            });
          }
        });

        // Only trigger onupgradeneeded if version is provided and different
        if (version && version > config.version && request.onupgradeneeded) {
          request.onupgradeneeded({ 
            target: { 
              result: mockDatabase,
              transaction: mockTransaction
            },
            oldVersion: config.version,
            newVersion: version
          });
          config.version = version;
        }
      } else if (version) {
        // If no config exists but version is provided, create new config
        const newConfig = {
          version,
          stores: []
        };
        dbConfigs.set(name, newConfig);
        if (request.onupgradeneeded) {
          request.onupgradeneeded({ 
            target: { 
              result: mockDatabase,
              transaction: mockTransaction
            },
            oldVersion: 0,
            newVersion: version
          });
        }
      }

      if (request.onsuccess) {
        request.onsuccess({ target: { result: mockDatabase } });
      }
    }, 0);

    return request;
  }),
  deleteDatabase: vi.fn((name: string) => {
    const request = { ...mockIDBRequest };
    setTimeout(() => {
      delete stores[name];
      if (request.onsuccess) {
        request.onsuccess({ target: { result: undefined } });
      }
    }, 0);
    return request;
  })
};

// Replace the global indexedDB with our mock
Object.defineProperty(global, 'indexedDB', {
  value: mockIndexedDB,
  writable: true
});

// Mock the window object
const mockWindow = {
  indexedDB: mockIndexedDB
};

// Setup the mock environment
beforeEach(() => {
  vi.stubGlobal('window', mockWindow);
  vi.stubGlobal('indexedDB', mockIndexedDB);
});

afterEach(() => {
  vi.unstubAllGlobals();
  // Clear all stores and configs
  Object.keys(stores).forEach(key => delete stores[key]);
  dbConfigs.clear();
});

describe('IndexedDB Storage Persistence Tests', () => {
  beforeEach(() => {
    // Clear all mock databases and stores before each test
    Object.keys(databases).forEach(dbName => {
      delete databases[dbName];
    });
    Object.keys(stores).forEach(dbName => {
      delete stores[dbName];
    });
    
    // Reset all mocks
    vi.clearAllMocks();
  });
  
  describe('Database Operations', () => {
    it('should successfully open an IndexedDB database', async () => {
      const { IndexedDB } = await import('../../js/storage/indexeddb');
      
      // Configure database
      const dbConfig = {
        version: 1,
        stores: [{ name: 'testStore', keyPath: 'id' }]
      };
      dbConfigs.set('test-db', dbConfig);
      
      const db = new IndexedDB('test-db', 1, {
        stores: [{ name: 'testStore', keyPath: 'id' }]
      });
      await db.init();
      expect(db.initialized).toBe(true);
    });
    
    it('should handle database upgrade correctly', async () => {
      const { IndexedDB } = await import('../../js/storage/indexeddb');
      
      // Configure database with initial version
      const dbConfig = {
        version: 1,
        stores: [{ name: 'testStore', keyPath: 'id' }]
      };
      dbConfigs.set('upgrade-db', dbConfig);
      
      // First version
      const db1 = new IndexedDB('upgrade-db', 1, {
        stores: [{ name: 'testStore', keyPath: 'id' }]
      });
      await db1.init();
      
      // Update configuration for upgrade
      dbConfig.version = 2;
      dbConfig.stores.push({ name: 'newStore', keyPath: 'id' });
      
      // Second version
      const db2 = new IndexedDB('upgrade-db', 2, {
        stores: [
          { name: 'testStore', keyPath: 'id' },
          { name: 'newStore', keyPath: 'id' }
        ]
      });
      await db2.init();
      expect(db2.initialized).toBe(true);
    });
  });
  
  describe('Data Storage and Retrieval', () => {
    it('should store and retrieve data correctly', async () => {
      const { IndexedDB } = await import('../../js/storage/indexeddb');
      
      // Configure database
      const dbConfig = {
        version: 1,
        stores: [{ name: 'testStore', keyPath: 'id' }]
      };
      dbConfigs.set('store-db', dbConfig);
      
      const db = new IndexedDB('store-db', 1, {
        stores: [{ name: 'testStore', keyPath: 'id' }]
      });
      await db.init();
      
      const testData = { id: 1, value: 'test' };
      await db.add('testStore', testData);
      
      const result = await db.get('testStore', 1);
      expect(result).toEqual(testData);
    });
    
    it('should update existing data correctly', async () => {
      const { IndexedDB } = await import('../../js/storage/indexeddb');
      
      // Configure database
      const dbConfig = {
        version: 1,
        stores: [{ name: 'testStore', keyPath: 'id' }]
      };
      dbConfigs.set('update-db', dbConfig);
      
      const db = new IndexedDB('update-db', 1, {
        stores: [{ name: 'testStore', keyPath: 'id' }]
      });
      await db.init();
      
      const testData = { id: 1, value: 'test' };
      await db.add('testStore', testData);
      
      const updatedData = { value: 'updated' };
      await db.update('testStore', 1, updatedData);
      
      const result = await db.get('testStore', 1);
      expect(result).toEqual({ id: 1, value: 'updated' });
    });
    
    it('should delete data correctly', async () => {
      const { IndexedDB } = await import('../../js/storage/indexeddb');
      
      // Configure database
      const dbConfig = {
        version: 1,
        stores: [{ name: 'testStore', keyPath: 'id' }]
      };
      dbConfigs.set('delete-db', dbConfig);
      
      const db = new IndexedDB('delete-db', 1, {
        stores: [{ name: 'testStore', keyPath: 'id' }]
      });
      await db.init();
      
      const testData = { id: 1, value: 'test' };
      await db.add('testStore', testData);
      await db.delete('testStore', 1);
      
      const result = await db.get('testStore', 1);
      expect(result).toBeUndefined();
    });
    
    it('should clear all data from a store correctly', async () => {
      const { IndexedDB } = await import('../../js/storage/indexeddb');
      
      // Configure database
      const dbConfig = {
        version: 1,
        stores: [{ name: 'testStore', keyPath: 'id' }]
      };
      dbConfigs.set('clear-db', dbConfig);
      
      const db = new IndexedDB('clear-db', 1, {
        stores: [{ name: 'testStore', keyPath: 'id' }]
      });
      await db.init();
      
      const testData1 = { id: 1, value: 'test1' };
      const testData2 = { id: 2, value: 'test2' };
      await db.add('testStore', testData1);
      await db.add('testStore', testData2);
      
      await db.clear('testStore');
      
      const result1 = await db.get('testStore', 1);
      const result2 = await db.get('testStore', 2);
      expect(result1).toBeUndefined();
      expect(result2).toBeUndefined();
    });
  });
  
  describe('Persistence', () => {
    it('should persist data across database connections', async () => {
      const { IndexedDB } = await import('../../js/storage/indexeddb');
      
      // Configure database before first connection
      const dbConfig = {
        version: 1,
        stores: [{ name: 'testStore', keyPath: 'id' }]
      };
      dbConfigs.set('persist-db', dbConfig);
      
      // First connection
      const db1 = new IndexedDB('persist-db', 1, {
        stores: [{ name: 'testStore', keyPath: 'id' }]
      });
      await db1.init();
      
      const testData = { id: 1, value: 'test' };
      await db1.add('testStore', testData);
      
      // Second connection
      const db2 = new IndexedDB('persist-db', 1, {
        stores: [{ name: 'testStore', keyPath: 'id' }]
      });
      await db2.init();
      
      const result = await db2.get('testStore', 1);
      expect(result).toEqual(testData);
    });
  });
  
  describe('Error Handling', () => {
    it('should handle errors when accessing a non-existent store', async () => {
      const { IndexedDB } = await import('../../js/storage/indexeddb');
      
      // Configure database
      const dbConfig = {
        version: 1,
        stores: [{ name: 'testStore', keyPath: 'id' }]
      };
      dbConfigs.set('error-db', dbConfig);
      
      const db = new IndexedDB('error-db', 1, {
        stores: [{ name: 'testStore', keyPath: 'id' }]
      });
      await db.init();
      
      await expect(db.get('nonexistentStore', 1)).rejects.toThrow();
    });
  });
}); 