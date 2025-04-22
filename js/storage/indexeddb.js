/**
 * IndexedDB Storage Module
 * 
 * This module provides a wrapper around IndexedDB for storing:
 * - Encrypted message bundles
 * - Proof-of-retrievability proofs
 * - Zero-knowledge proofs
 * - Challenge-response data
 */

/**
 * IndexedDB wrapper class
 */
export class IndexedDB {
  /**
   * Create a new IndexedDB instance
   * @param {string} dbName - Database name
   * @param {number} version - Database version
   * @param {Object} options - Database options
   * @param {Array<Object>} options.stores - Store definitions
   */
  constructor(dbName, version, options) {
    this.dbName = dbName;
    this.version = version;
    this.stores = options.stores || [];
    this.db = null;
    this.initialized = false;
  }

  /**
   * Initialize the database
   * @returns {Promise<void>}
   */
  async init() {
    if (this.initialized) {
      return;
    }

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = (event) => {
        console.error('Failed to open IndexedDB:', event.target.error);
        reject(event.target.error);
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        this.initialized = true;
        console.log('IndexedDB initialized successfully');
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        
        // Ensure db is defined
        if (!db) {
          reject(new Error('Failed to create database'));
          return;
        }

        // Create stores
        this.stores.forEach(store => {
          try {
            // Check if store exists in a way that works with both real and mock IndexedDB
            const storeExists = db.objectStoreNames && 
              (typeof db.objectStoreNames.contains === 'function' 
                ? db.objectStoreNames.contains(store.name)
                : Array.from(db.objectStoreNames).includes(store.name));

            if (!storeExists) {
              const objectStore = db.createObjectStore(store.name, {
                keyPath: store.keyPath || 'id',
                autoIncrement: true
              });

              // Create indexes
              if (store.indexes) {
                store.indexes.forEach(index => {
                  objectStore.createIndex(index, index, { unique: false });
                });
              }
            }
          } catch (error) {
            console.error(`Failed to create store ${store.name}:`, error);
            reject(error);
          }
        });
      };

      request.onblocked = (event) => {
        console.error('Database upgrade blocked:', event);
        reject(new Error('Database upgrade blocked'));
      };
    });
  }

  /**
   * Add a record to a store
   * @param {string} storeName - Store name
   * @param {Object} record - Record to add
   * @returns {Promise<string>} - Record ID
   */
  async add(storeName, record) {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.add(record);

      request.onerror = (event) => {
        console.error(`Failed to add record to ${storeName}:`, event.target.error);
        reject(event.target.error);
      };

      request.onsuccess = (event) => {
        resolve(event.target.result);
      };
    });
  }

  /**
   * Get a record from a store
   * @param {string} storeName - Store name
   * @param {string|number} id - Record ID
   * @returns {Promise<Object>} - Record
   */
  async get(storeName, id) {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.get(id);

      request.onerror = (event) => {
        console.error(`Failed to get record from ${storeName}:`, event.target.error);
        reject(event.target.error);
      };

      request.onsuccess = (event) => {
        resolve(event.target.result);
      };
    });
  }

  /**
   * Update a record in a store
   * @param {string} storeName - Store name
   * @param {string|number} id - Record ID
   * @param {Object} updates - Record updates
   * @returns {Promise<void>}
   */
  async update(storeName, id, updates) {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const getRequest = store.get(id);

      getRequest.onerror = (event) => {
        console.error(`Failed to get record from ${storeName}:`, event.target.error);
        reject(event.target.error);
      };

      getRequest.onsuccess = (event) => {
        const record = event.target.result;
        if (!record) {
          reject(new Error(`Record not found: ${id}`));
          return;
        }

        // Apply updates
        const updatedRecord = { ...record, ...updates };

        // Put updated record
        const putRequest = store.put(updatedRecord);

        putRequest.onerror = (event) => {
          console.error(`Failed to update record in ${storeName}:`, event.target.error);
          reject(event.target.error);
        };

        putRequest.onsuccess = () => {
          resolve();
        };
      };
    });
  }

  /**
   * Delete a record from a store
   * @param {string} storeName - Store name
   * @param {string|number} id - Record ID
   * @returns {Promise<void>}
   */
  async delete(storeName, id) {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(id);

      request.onerror = (event) => {
        console.error(`Failed to delete record from ${storeName}:`, event.target.error);
        reject(event.target.error);
      };

      request.onsuccess = () => {
        resolve();
      };
    });
  }

  /**
   * Get all records from a store
   * @param {string} storeName - Store name
   * @returns {Promise<Array<Object>>} - Records
   */
  async getAll(storeName) {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();

      request.onerror = (event) => {
        console.error(`Failed to get all records from ${storeName}:`, event.target.error);
        reject(event.target.error);
      };

      request.onsuccess = (event) => {
        resolve(event.target.result);
      };
    });
  }

  /**
   * Get records from a store by index
   * @param {string} storeName - Store name
   * @param {string} indexName - Index name
   * @param {*} value - Index value
   * @returns {Promise<Array<Object>>} - Records
   */
  async getByIndex(storeName, indexName, value) {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const index = store.index(indexName);
      const request = index.getAll(value);

      request.onerror = (event) => {
        console.error(`Failed to get records by index from ${storeName}:`, event.target.error);
        reject(event.target.error);
      };

      request.onsuccess = (event) => {
        resolve(event.target.result);
      };
    });
  }

  /**
   * Clear all records from a store
   * @param {string} storeName - Store name
   * @returns {Promise<void>}
   */
  async clear(storeName) {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.clear();

      request.onerror = (event) => {
        console.error(`Failed to clear store ${storeName}:`, event.target.error);
        reject(event.target.error);
      };

      request.onsuccess = () => {
        resolve();
      };
    });
  }

  /**
   * Close the database
   * @returns {Promise<void>}
   */
  async close() {
    if (!this.initialized) {
      return;
    }

    return new Promise((resolve) => {
      this.db.close();
      this.initialized = false;
      resolve();
    });
  }
} 