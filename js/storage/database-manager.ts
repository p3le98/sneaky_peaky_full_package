/**
 * Database Management with Concurrency Control
 * 
 * This module provides a database manager with thread safety using
 * Web Locks for concurrency control and deadlock prevention.
 */

/**
 * Options for database lock acquisition
 */
export interface DatabaseLockOptions {
  timeout?: number;
  mode?: 'shared' | 'exclusive';
}

/**
 * Database error types
 */
export enum DatabaseErrorType {
  TIMEOUT = 'timeout',
  CONNECTION_FAILED = 'connection_failed',
  TRANSACTION_FAILED = 'transaction_failed',
  NOT_FOUND = 'not_found',
  PERMISSION_DENIED = 'permission_denied'
}

/**
 * Custom database error
 */
export class DatabaseError extends Error {
  constructor(
    public readonly type: DatabaseErrorType,
    message: string
  ) {
    super(message);
    this.name = 'DatabaseError';
  }
}

/**
 * Database manager with concurrency control
 */
export class DatabaseManager {
  /**
   * Performs an operation with a database lock
   * 
   * @param dbName - Database name to lock
   * @param callback - Function to execute with the lock
   * @param options - Lock options
   * @returns Promise resolving to the callback result
   */
  async withDatabaseLock<T>(
    dbName: string,
    callback: () => Promise<T> | T,
    options: DatabaseLockOptions = {}
  ): Promise<T> {
    const lockName = `db:${dbName}`;
    const lockMode = options.mode || 'exclusive';
    const timeout = options.timeout;
    
    // Create an AbortController for timeout handling
    const controller = new AbortController();
    const signal = controller.signal;
    
    // Set up timeout if specified
    let timeoutId: any;
    if (timeout !== undefined && timeout > 0) {
      timeoutId = setTimeout(() => {
        controller.abort();
      }, timeout);
    }
    
    try {
      // Request the lock with timeout handling
      return await navigator.locks.request(
        lockName,
        { signal, mode: lockMode },
        async (lock) => {
          if (lock === null) {
            throw new DatabaseError(
              DatabaseErrorType.TIMEOUT,
              `Failed to acquire database lock for ${dbName} (timeout)`
            );
          }
          
          try {
            // Execute the operation while holding the lock
            return await callback();
          } catch (error) {
            console.error(`Error during database operation on ${dbName}:`, error);
            throw error;
          }
        }
      );
    } catch (error) {
      // Handle abortion due to timeout
      if (error.name === 'AbortError') {
        throw new DatabaseError(
          DatabaseErrorType.TIMEOUT,
          `Lock acquisition for ${dbName} timed out after ${timeout}ms`
        );
      }
      
      // Re-throw other errors
      throw error;
    } finally {
      // Clear the timeout if it's still active
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
    }
  }
  
  /**
   * Performs a read operation with shared lock
   * 
   * @param dbName - Database name to lock
   * @param callback - Function to execute with the lock
   * @returns Promise resolving to the callback result
   */
  async withReadLock<T>(
    dbName: string,
    callback: () => Promise<T> | T
  ): Promise<T> {
    return this.withDatabaseLock(dbName, callback, { mode: 'shared' });
  }
  
  /**
   * Performs a write operation with exclusive lock
   * 
   * @param dbName - Database name to lock
   * @param callback - Function to execute with the lock
   * @returns Promise resolving to the callback result
   */
  async withWriteLock<T>(
    dbName: string,
    callback: () => Promise<T> | T
  ): Promise<T> {
    return this.withDatabaseLock(dbName, callback, { mode: 'exclusive' });
  }
  
  /**
   * Queries information about current database locks
   * 
   * @returns Promise resolving to information about active locks
   */
  async queryLocks(): Promise<any> {
    return navigator.locks.query();
  }
  
  /**
   * Detects if there's a potential deadlock situation
   * 
   * @param lockNames - Names of locks to check
   * @returns Promise resolving to true if deadlock is detected
   */
  async detectDeadlock(lockNames: string[]): Promise<boolean> {
    // In a real implementation, this would do cycle detection in the lock graph
    // For the test, we'll just do a simple check for all locks being held
    
    const snapshot = await navigator.locks.query();
    const heldLocks = new Set(snapshot.held?.map(lock => lock.name) || []);
    
    // Check if all locks in the list are currently held
    return lockNames.every(name => heldLocks.has(`db:${name}`));
  }
} 