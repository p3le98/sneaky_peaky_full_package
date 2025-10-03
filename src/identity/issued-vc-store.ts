import { VerifiableCredential } from './did-manager';

const ISSUED_VC_DB_NAME = 'sneakyPeakyIssuedVcsDB';
const VC_STORE_NAME = 'issuedVcs';
const VC_DB_VERSION = 1;
const SUBJECT_ID_INDEX = 'by_subject';

/**
 * Stores Verifiable Credentials that have been issued by the current user.
 * Uses IndexedDB for persistent storage.
 */
export class IssuedVcStore {
  private db: IDBDatabase | null = null;

  constructor() {
    // Initialization is now handled by an async initialize method
    // to accommodate IndexedDB's async nature.
    console.log('IssuedVcStore instance created. Call initialize() to connect to DB.');
  }

  /**
   * Initializes the IndexedDB database connection and schema.
   * Must be called before other methods.
   */
  async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.db) {
        resolve();
        return;
      }

      const request = indexedDB.open(ISSUED_VC_DB_NAME, VC_DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(VC_STORE_NAME)) {
          const store = db.createObjectStore(VC_STORE_NAME, { keyPath: 'id' });
          // Create an index on credentialSubject.id for faster lookups
          // Note: VCs might not always have credentialSubject or credentialSubject.id, 
          // so this index will only contain VCs that do.
          // We need to ensure 'credentialSubject.id' is a valid key path. This means
          // credentialSubject must be an object and have an 'id' property.
          store.createIndex(SUBJECT_ID_INDEX, 'credentialSubject.id', { unique: false });
          console.log(`Object store '${VC_STORE_NAME}' and index '${SUBJECT_ID_INDEX}' created.`);
        } else {
          // Handle potential future upgrades if VC_DB_VERSION changes
          const store = request.transaction!.objectStore(VC_STORE_NAME);
          if (!store.indexNames.contains(SUBJECT_ID_INDEX)) {
             store.createIndex(SUBJECT_ID_INDEX, 'credentialSubject.id', { unique: false });
             console.log(`Index '${SUBJECT_ID_INDEX}' created on existing store.`);
          }
        }
      };

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        console.log(`Successfully connected to IndexedDB: ${ISSUED_VC_DB_NAME} version ${VC_DB_VERSION}`);
        resolve();
      };

      request.onerror = (event) => {
        console.error('IndexedDB error:', (event.target as IDBOpenDBRequest).error);
        reject(new Error('Failed to open IndexedDB: ' + (event.target as IDBOpenDBRequest).error?.message));
      };
    });
  }

  private ensureDbInitialized(): void {
    if (!this.db) {
      throw new Error('IssuedVcStore not initialized. Call initialize() first.');
    }
  }

  /**
   * Stores a VC that was issued by the current user.
   * @param vc The Verifiable Credential to store.
   * @returns {Promise<void>}
   */
  async storeIssuedVc(vc: VerifiableCredential): Promise<void> {
    this.ensureDbInitialized();
    if (!vc.id) {
      console.warn('Cannot store VC without an ID.');
      throw new Error('VC must have an ID to be stored.');
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(VC_STORE_NAME, 'readwrite');
      const store = transaction.objectStore(VC_STORE_NAME);
      const request = store.put(vc); // put will add or update

      request.onsuccess = () => {
        console.log(`Stored issued VC ID: ${vc.id}, Subject: ${vc.credentialSubject?.id || 'N/A'}`);
        resolve();
      };

      request.onerror = (event) => {
        console.error('Failed to store VC:', (event.target as IDBRequest).error);
        reject(new Error('Failed to store VC in IndexedDB: ' + (event.target as IDBRequest).error?.message));
      };

      transaction.oncomplete = () => {
        // Optional: could resolve here if prefer transaction completion signal
      };

      transaction.onerror = (event) => {
        console.error('Transaction error storing VC:', (event.target as IDBTransaction).error);
        reject(new Error('Transaction failed while storing VC: ' + (event.target as IDBTransaction).error?.message));
      };
    });
  }

  /**
   * Retrieves an issued VC by its ID.
   * @param vcId The ID of the Verifiable Credential.
   * @returns {Promise<VerifiableCredential | null>} The VC, or null if not found.
   */
  async getIssuedVcById(vcId: string): Promise<VerifiableCredential | null> {
    this.ensureDbInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(VC_STORE_NAME, 'readonly');
      const store = transaction.objectStore(VC_STORE_NAME);
      const request = store.get(vcId);

      request.onsuccess = () => {
        resolve(request.result || null);
      };

      request.onerror = (event) => {
        console.error(`Failed to get VC by ID ${vcId}:`, (event.target as IDBRequest).error);
        reject(new Error('Failed to get VC by ID from IndexedDB: ' + (event.target as IDBRequest).error?.message));
      };
    });
  }

  /**
   * Retrieves all VCs issued to a specific subject DID.
   * @param subjectDid The DID of the subject.
   * @returns {Promise<VerifiableCredential[]>} An array of VCs.
   */
  async getIssuedVcsBySubject(subjectDid: string): Promise<VerifiableCredential[]> {
    this.ensureDbInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(VC_STORE_NAME, 'readonly');
      const store = transaction.objectStore(VC_STORE_NAME);
      const index = store.index(SUBJECT_ID_INDEX);
      const request = index.getAll(subjectDid);

      request.onsuccess = () => {
        resolve(request.result || []);
      };

      request.onerror = (event) => {
        console.error(`Failed to get VCs by subject ${subjectDid}:`, (event.target as IDBRequest).error);
        reject(new Error('Failed to get VCs by subject from IndexedDB: ' + (event.target as IDBRequest).error?.message));
      };
    });
  }

  /**
   * Lists all VCs issued by the user, with optional pagination.
   * @param options Optional limit and offset for pagination.
   * @returns {Promise<VerifiableCredential[]>} An array of VCs.
   */
  async listIssuedVcs(options?: { limit?: number; offset?: number }): Promise<VerifiableCredential[]> {
    this.ensureDbInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(VC_STORE_NAME, 'readonly');
      const store = transaction.objectStore(VC_STORE_NAME);
      const request = store.getAll(); // Note: getAll() does not support limit/offset directly in IndexedDB

      request.onsuccess = () => {
        let vcs = request.result || [];
        // Manual pagination if options are provided
        if (options) {
          const offset = options.offset || 0;
          const limit = options.limit || vcs.length;
          vcs = vcs.slice(offset, offset + limit);
        }
        resolve(vcs);
      };

      request.onerror = (event) => {
        console.error('Failed to list VCs:', (event.target as IDBRequest).error);
        reject(new Error('Failed to list VCs from IndexedDB: ' + (event.target as IDBRequest).error?.message));
      };
    });
  }

  /**
   * Deletes an issued VC from the store.
   * This is for local record-keeping and does not imply cryptographic revocation.
   * @param vcId The ID of the VC to delete.
   * @returns {Promise<boolean>} True if deletion was successful, false otherwise.
   */
  async deleteIssuedVc(vcId: string): Promise<boolean> {
    this.ensureDbInitialized();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(VC_STORE_NAME, 'readwrite');
      const store = transaction.objectStore(VC_STORE_NAME);
      const request = store.delete(vcId);

      request.onsuccess = () => {
        // Check if something was actually deleted. IDB delete is silent on non-existent keys.
        // However, for this boolean return, success of operation is enough.
        console.log(`Deleted issued VC ID: ${vcId} (or it didn't exist)`);
        resolve(true); // Assuming success means the operation completed without error
      };

      request.onerror = (event) => {
        console.error(`Failed to delete VC ID ${vcId}:`, (event.target as IDBRequest).error);
        reject(new Error('Failed to delete VC from IndexedDB: ' + (event.target as IDBRequest).error?.message));
        // resolve(false); // Or resolve false on error
      };

       transaction.oncomplete = () => {
        // If you need to confirm deletion actually happened, might require a get before delete
        // or rely on other application logic. For now, true means op succeeded.
      };

      transaction.onerror = (event) => {
        console.error('Transaction error deleting VC:', (event.target as IDBTransaction).error);
        reject(new Error('Transaction failed while deleting VC: ' + (event.target as IDBTransaction).error?.message));
      };
    });
  }
} 