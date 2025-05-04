/**
 * Parameter Storage Module
 * 
 * Provides persistent storage for parameters and their associated PGP keys.
 * Uses IndexedDB for local storage in browser environments.
 */

import { RandomParameter } from '../crypto/parameter-generator';
import { SecurityTier, decryptMetadata, encryptMetadata } from '../crypto/parameter-security';

// Database configuration
const DB_NAME = 'parameter-pgp-db';
const DB_VERSION = 2; // Increment version for new security features
const PARAMETERS_STORE = 'parameters';
const KEY_MAPPINGS_STORE = 'key-mappings';
const SECURITY_STORE = 'security'; // New store for security-related data

// Cache for database connection
let dbPromise: Promise<IDBDatabase> | null = null;

/**
 * Key mapping interface
 */
export interface ParameterKeyMapping {
  parameterId: string;
  publicKey: string;
  privateKey: string;
  createdAt: number;
  lastUsed?: number;
  tier: SecurityTier; // Added security tier
}

/**
 * Security data interface
 */
interface SecurityData {
  parameterId: string;
  masterKey: Uint8Array;
  salt: Uint8Array;
  iterations: number;
}

/**
 * Initialize the parameter storage database
 * Creates stores if they don't exist
 */
export function initParameterStorage(): Promise<void> {
  if (dbPromise) {
    return dbPromise.then(() => {});
  }

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = (event) => {
        console.error('Failed to open parameter storage database', event);
        reject(new Error('Failed to open parameter storage database'));
      };

      request.onsuccess = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        resolve(db);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        // Create parameters store
        if (!db.objectStoreNames.contains(PARAMETERS_STORE)) {
          const parametersStore = db.createObjectStore(PARAMETERS_STORE, { keyPath: 'id' });
          parametersStore.createIndex('created', 'created', { unique: false });
          parametersStore.createIndex('expiresAt', 'expiresAt', { unique: false });
          parametersStore.createIndex('tier', 'tier', { unique: false });
        }
        
        // Create key mappings store
        if (!db.objectStoreNames.contains(KEY_MAPPINGS_STORE)) {
          const keyMappingsStore = db.createObjectStore(KEY_MAPPINGS_STORE, { keyPath: 'parameterId' });
          keyMappingsStore.createIndex('createdAt', 'createdAt', { unique: false });
          keyMappingsStore.createIndex('lastUsed', 'lastUsed', { unique: false });
          keyMappingsStore.createIndex('tier', 'tier', { unique: false });
        }

        // Create security store
        if (!db.objectStoreNames.contains(SECURITY_STORE)) {
          const securityStore = db.createObjectStore(SECURITY_STORE, { keyPath: 'parameterId' });
        }
      };
    } catch (error) {
      console.error('Error initializing parameter storage:', error);
      reject(error);
    }
  });

  return dbPromise.then(() => {});
}

/**
 * Get a database connection
 * Initializes the database if necessary
 */
async function getDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    await initParameterStorage();
  }
  return dbPromise!;
}

/**
 * Store a parameter with security enhancements
 * @param parameter The parameter to store
 */
export async function storeParameter(parameter: RandomParameter): Promise<void> {
  try {
    const db = await getDb();
    
    // Validate parameter
    if (!parameter.tier) {
      throw new Error('Parameter must have a security tier');
    }
    
    // Encrypt metadata if present
    if (parameter.metadata) {
      parameter.metadata = await encryptMetadata(parameter.metadata, parameter.tier);
    }
    
    return new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([PARAMETERS_STORE], 'readwrite');
      const store = transaction.objectStore(PARAMETERS_STORE);
      
      const request = store.put(parameter);
      
      request.onerror = () => {
        reject(new Error(`Failed to store parameter ${parameter.id}`));
      };
      
      request.onsuccess = () => {
        resolve();
      };
    });
  } catch (error) {
    console.error('Error storing parameter:', error);
    throw error;
  }
}

/**
 * Get a parameter by ID
 * @param parameterId The parameter ID to look up
 * @returns The parameter if found, null otherwise
 */
export async function getParameterById(parameterId: string): Promise<RandomParameter | null> {
  try {
    const db = await getDb();
    
    return new Promise<RandomParameter | null>((resolve, reject) => {
      const transaction = db.transaction([PARAMETERS_STORE], 'readonly');
      const store = transaction.objectStore(PARAMETERS_STORE);
      
      const request = store.get(parameterId);
      
      request.onerror = () => {
        reject(new Error(`Failed to get parameter ${parameterId}`));
      };
      
      request.onsuccess = () => {
        const parameter = request.result || null;
        resolve(parameter);
      };
    });
  } catch (error) {
    console.error('Error getting parameter by ID:', error);
    throw error;
  }
}

/**
 * Store a mapping between a parameter and its keys
 * @param mapping The parameter-key mapping to store
 */
export async function storeParameterKeyMapping(mapping: ParameterKeyMapping): Promise<void> {
  try {
    const db = await getDb();
    
    return new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([KEY_MAPPINGS_STORE], 'readwrite');
      const store = transaction.objectStore(KEY_MAPPINGS_STORE);
      
      const request = store.put(mapping);
      
      request.onerror = () => {
        reject(new Error(`Failed to store key mapping for parameter ${mapping.parameterId}`));
      };
      
      request.onsuccess = () => {
        resolve();
      };
    });
  } catch (error) {
    console.error('Error storing parameter key mapping:', error);
    throw error;
  }
}

/**
 * Get key mapping for a parameter
 * @param parameterId The parameter ID to look up
 * @returns The key mapping if found, null otherwise
 */
export async function getParameterKeyMapping(parameterId: string): Promise<ParameterKeyMapping | null> {
  try {
    const db = await getDb();
    
    return new Promise<ParameterKeyMapping | null>((resolve, reject) => {
      const transaction = db.transaction([KEY_MAPPINGS_STORE], 'readonly');
      const store = transaction.objectStore(KEY_MAPPINGS_STORE);
      
      const request = store.get(parameterId);
      
      request.onerror = () => {
        reject(new Error(`Failed to get key mapping for parameter ${parameterId}`));
      };
      
      request.onsuccess = () => {
        // Update last used timestamp if found
        const mapping = request.result;
        if (mapping) {
          mapping.lastUsed = Date.now();
          const updateTx = db.transaction([KEY_MAPPINGS_STORE], 'readwrite');
          const updateStore = updateTx.objectStore(KEY_MAPPINGS_STORE);
          updateStore.put(mapping);
        }
        
        resolve(mapping || null);
      };
    });
  } catch (error) {
    console.error('Error getting parameter key mapping:', error);
    throw error;
  }
}

/**
 * List all stored parameters
 * @param options Optional filter options
 * @returns List of parameters matching the filter
 */
export async function listParameters(options?: {
  includeExpired?: boolean;
  limit?: number;
}): Promise<RandomParameter[]> {
  try {
    const db = await getDb();
    
    return new Promise<RandomParameter[]>((resolve, reject) => {
      const transaction = db.transaction([PARAMETERS_STORE], 'readonly');
      const store = transaction.objectStore(PARAMETERS_STORE);
      
      // Use an index for sorting by creation date
      const index = store.index('created');
      const request = index.openCursor(null, 'prev'); // Newest first
      
      const parameters: RandomParameter[] = [];
      const now = Date.now();
      const limit = options?.limit || 100;
      
      request.onerror = () => {
        reject(new Error('Failed to list parameters'));
      };
      
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result;
        
        if (cursor) {
          const parameter = cursor.value as RandomParameter;
          
          // Filter out expired parameters if includeExpired is false
          if (options?.includeExpired === false && parameter.expiresAt && parameter.expiresAt < now) {
            cursor.continue();
            return;
          }
          
          parameters.push(parameter);
          
          // Stop if we've reached the limit
          if (parameters.length >= limit) {
            resolve(parameters);
            return;
          }
          
          cursor.continue();
        } else {
          resolve(parameters);
        }
      };
    });
  } catch (error) {
    console.error('Error listing parameters:', error);
    throw error;
  }
}

/**
 * Delete a parameter and its key mapping
 * @param parameterId The parameter ID to delete
 */
export async function deleteParameter(parameterId: string): Promise<void> {
  try {
    const db = await getDb();
    
    return new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([PARAMETERS_STORE, KEY_MAPPINGS_STORE], 'readwrite');
      
      const parameterStore = transaction.objectStore(PARAMETERS_STORE);
      const keyMappingStore = transaction.objectStore(KEY_MAPPINGS_STORE);
      
      // Delete parameter
      const paramRequest = parameterStore.delete(parameterId);
      
      paramRequest.onerror = () => {
        reject(new Error(`Failed to delete parameter ${parameterId}`));
      };
      
      // Delete key mapping
      const keyRequest = keyMappingStore.delete(parameterId);
      
      keyRequest.onerror = () => {
        reject(new Error(`Failed to delete key mapping for parameter ${parameterId}`));
      };
      
      transaction.oncomplete = () => {
        resolve();
      };
      
      transaction.onerror = () => {
        reject(new Error(`Transaction failed when deleting parameter ${parameterId}`));
      };
    });
  } catch (error) {
    console.error('Error deleting parameter:', error);
    throw error;
  }
}

/**
 * Clean up expired parameters
 * @returns Number of parameters removed
 */
export async function cleanupExpiredParameters(): Promise<number> {
  try {
    const db = await getDb();
    
    return new Promise<number>((resolve, reject) => {
      const transaction = db.transaction([PARAMETERS_STORE, KEY_MAPPINGS_STORE], 'readwrite');
      
      const parameterStore = transaction.objectStore(PARAMETERS_STORE);
      const keyMappingStore = transaction.objectStore(KEY_MAPPINGS_STORE);
      
      // Use the expiresAt index to find expired parameters
      const index = parameterStore.index('expiresAt');
      const now = Date.now();
      
      // Find parameters that have expired
      const request = index.openCursor(IDBKeyRange.upperBound(now));
      
      let count = 0;
      
      request.onerror = () => {
        reject(new Error('Failed to cleanup expired parameters'));
      };
      
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result;
        
        if (cursor) {
          const parameter = cursor.value as RandomParameter;
          
          // Delete the parameter
          parameterStore.delete(parameter.id);
          
          // Delete any associated key mapping
          keyMappingStore.delete(parameter.id);
          
          count++;
          cursor.continue();
        } else {
          resolve(count);
        }
      };
    });
  } catch (error) {
    console.error('Error cleaning up expired parameters:', error);
    throw error;
  }
}

/**
 * Get metadata for a parameter
 * @param parameterId The parameter ID
 * @returns The decrypted metadata, or null if not found
 */
export async function getParameterMetadata(parameterId: string): Promise<Record<string, any> | null> {
  try {
    const parameter = await getParameterById(parameterId);
    if (!parameter || !parameter.metadata) {
      return null;
    }
    
    return await decryptMetadata(parameter.metadata, parameter.tier);
  } catch (error) {
    console.error('Error getting parameter metadata:', error);
    return null;
  }
}

/**
 * Update parameter metadata
 * @param parameterId The parameter ID
 * @param metadata The new metadata
 */
export async function updateParameterMetadata(
  parameterId: string,
  metadata: Record<string, any>
): Promise<void> {
  try {
    const parameter = await getParameterById(parameterId);
    if (!parameter) {
      throw new Error('Parameter not found');
    }
    
    // Encrypt new metadata
    parameter.metadata = await encryptMetadata(metadata, parameter.tier);
    
    // Update parameter
    await storeParameter(parameter);
  } catch (error) {
    console.error('Error updating parameter metadata:', error);
    throw error;
  }
} 