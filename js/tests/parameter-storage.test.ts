/**
 * Parameter Storage Tests
 * 
 * Unit tests for the parameter storage module.
 */

import { 
  initParameterStorage,
  storeParameter,
  getParameterById,
  getAllParameters,
  deleteParameter,
  storeParameterKeyMapping,
  getParameterKeyMapping,
  updateParameterMetadata,
  ParameterKeyMapping
} from '../storage/parameter-storage';
import { generateParameter, ParameterType } from '../crypto/parameter-generator';

// Mock for IndexedDB
const mockIndexedDB = {
  data: new Map(),
  init: jest.fn().mockResolvedValue(undefined),
  add: jest.fn((storeName, item) => {
    const key = storeName + ':' + (item.id || item.parameterId);
    mockIndexedDB.data.set(key, { ...item });
    return Promise.resolve(item.id || item.parameterId);
  }),
  get: jest.fn((storeName, id) => {
    const key = storeName + ':' + id;
    return Promise.resolve(mockIndexedDB.data.get(key) || null);
  }),
  getAll: jest.fn((storeName) => {
    const result = [];
    mockIndexedDB.data.forEach((value, key) => {
      if (key.startsWith(storeName + ':')) {
        result.push(value);
      }
    });
    return Promise.resolve(result);
  }),
  delete: jest.fn((storeName, id) => {
    const key = storeName + ':' + id;
    const deleted = mockIndexedDB.data.delete(key);
    return Promise.resolve(deleted);
  }),
  update: jest.fn((storeName, id, updates) => {
    const key = storeName + ':' + id;
    const item = mockIndexedDB.data.get(key);
    if (item) {
      mockIndexedDB.data.set(key, { ...item, ...updates });
    }
    return Promise.resolve(item !== undefined);
  })
};

// Mocking the IndexedDB class
jest.mock('../storage/indexeddb', () => {
  return {
    IndexedDB: jest.fn().mockImplementation(() => {
      return mockIndexedDB;
    })
  };
});

// Using function syntax to avoid linter errors
export function runParameterStorageTests() {
  beforeEach();
  
  testInitParameterStorage();
  testStoreAndGetParameter();
  testGetAllParameters();
  testDeleteParameter();
  testParameterKeyMapping();
  testUpdateParameterMetadata();
  
  afterEach();
}

// Setup before each test
function beforeEach() {
  console.log('Setting up parameter storage tests...');
  // Clear mock data
  mockIndexedDB.data.clear();
  // Reset mock function calls
  mockIndexedDB.init.mockClear();
  mockIndexedDB.add.mockClear();
  mockIndexedDB.get.mockClear();
  mockIndexedDB.getAll.mockClear();
  mockIndexedDB.delete.mockClear();
  mockIndexedDB.update.mockClear();
}

// Cleanup after each test
function afterEach() {
  console.log('Cleaning up parameter storage tests...');
  // Nothing special needed for cleanup
}

function testInitParameterStorage() {
  console.log('Testing initParameterStorage...');
  
  // Initialize storage
  initParameterStorage().then(() => {
    // Verify initialization
    console.assert(mockIndexedDB.init.mock.calls.length > 0, 
      'IndexedDB init should be called');
      
    console.log('initParameterStorage test passed');
  }).catch(err => {
    console.error('initParameterStorage test failed:', err);
  });
}

function testStoreAndGetParameter() {
  console.log('Testing storeParameter and getParameterById...');
  
  // Generate test parameter
  const parameter = generateParameter();
  
  // Initialize and store parameter
  initParameterStorage()
    .then(() => storeParameter(parameter))
    .then(() => {
      // Verify storage
      console.assert(mockIndexedDB.add.mock.calls.length > 0, 
        'IndexedDB add should be called');
      
      // Get parameter
      return getParameterById(parameter.id);
    })
    .then(retrievedParameter => {
      // Verify retrieval
      console.assert(retrievedParameter !== null, 
        'Retrieved parameter should not be null');
      console.assert(retrievedParameter?.id === parameter.id, 
        'Retrieved parameter ID should match original');
      
      console.log('storeParameter and getParameterById tests passed');
    })
    .catch(err => {
      console.error('storeParameter and getParameterById tests failed:', err);
    });
}

function testGetAllParameters() {
  console.log('Testing getAllParameters...');
  
  // Generate test parameters
  const parameter1 = generateParameter();
  const parameter2 = generateParameter();
  
  // Initialize and store parameters
  initParameterStorage()
    .then(() => storeParameter(parameter1))
    .then(() => storeParameter(parameter2))
    .then(() => {
      // Get all parameters
      return getAllParameters();
    })
    .then(parameters => {
      // Verify retrieval
      console.assert(parameters.length >= 2, 
        'Should retrieve at least 2 parameters');
      
      // Check if our parameters are in the results
      const hasParam1 = parameters.some(p => p.id === parameter1.id);
      const hasParam2 = parameters.some(p => p.id === parameter2.id);
      
      console.assert(hasParam1, 'Results should contain parameter1');
      console.assert(hasParam2, 'Results should contain parameter2');
      
      console.log('getAllParameters test passed');
    })
    .catch(err => {
      console.error('getAllParameters test failed:', err);
    });
}

function testDeleteParameter() {
  console.log('Testing deleteParameter...');
  
  // Generate test parameter
  const parameter = generateParameter();
  
  // Initialize and store parameter
  initParameterStorage()
    .then(() => storeParameter(parameter))
    .then(() => {
      // Delete parameter
      return deleteParameter(parameter.id);
    })
    .then(result => {
      // Verify deletion
      console.assert(result === true, 'Delete should return true');
      
      // Try to retrieve the deleted parameter
      return getParameterById(parameter.id);
    })
    .then(deletedParameter => {
      // Verify it's gone
      console.assert(deletedParameter === null, 
        'Deleted parameter should not be retrievable');
      
      console.log('deleteParameter test passed');
    })
    .catch(err => {
      console.error('deleteParameter test failed:', err);
    });
}

function testParameterKeyMapping() {
  console.log('Testing parameter key mapping...');
  
  // Generate test parameter
  const parameter = generateParameter();
  
  // Create key mapping
  const mapping: ParameterKeyMapping = {
    parameterId: parameter.id,
    publicKey: 'mock-public-key',
    privateKey: 'mock-private-key',
    createdAt: Date.now()
  };
  
  // Initialize and store parameter and mapping
  initParameterStorage()
    .then(() => storeParameter(parameter))
    .then(() => storeParameterKeyMapping(mapping))
    .then(() => {
      // Get mapping
      return getParameterKeyMapping(parameter.id);
    })
    .then(retrievedMapping => {
      // Verify retrieval
      console.assert(retrievedMapping !== null, 
        'Retrieved mapping should not be null');
      console.assert(retrievedMapping?.parameterId === parameter.id, 
        'Retrieved mapping ID should match parameter ID');
      console.assert(retrievedMapping?.publicKey === mapping.publicKey, 
        'Retrieved mapping should have correct public key');
      console.assert(retrievedMapping?.privateKey === mapping.privateKey, 
        'Retrieved mapping should have correct private key');
      
      console.log('Parameter key mapping tests passed');
    })
    .catch(err => {
      console.error('Parameter key mapping tests failed:', err);
    });
}

function testUpdateParameterMetadata() {
  console.log('Testing updateParameterMetadata...');
  
  // Generate test parameter
  const parameter = generateParameter();
  
  // Initialize and store parameter
  initParameterStorage()
    .then(() => storeParameter(parameter))
    .then(() => {
      // Update metadata
      const metadata = { test: 'value', updated: true };
      return updateParameterMetadata(parameter.id, metadata);
    })
    .then(result => {
      // Verify update
      console.assert(result === true, 'Update should return true');
      
      // Get updated parameter
      return getParameterById(parameter.id);
    })
    .then(updatedParameter => {
      // Verify metadata
      console.assert(updatedParameter !== null, 
        'Updated parameter should not be null');
      console.assert(updatedParameter?.metadata?.test === 'value', 
        'Metadata should contain new value');
      console.assert(updatedParameter?.metadata?.updated === true, 
        'Metadata should contain updated flag');
      
      console.log('updateParameterMetadata test passed');
    })
    .catch(err => {
      console.error('updateParameterMetadata test failed:', err);
    });
}

// Run tests if directly executed
if (require.main === module) {
  runParameterStorageTests();
} 