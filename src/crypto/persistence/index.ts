/**
 * @fileoverview Persistence Layer Index
 * Exports persistence-related classes and interfaces
 */

export { SecureStorageAdapter, SensitivityLevel, CachePolicy } from './secure-storage-adapter';
export { 
  PersistenceManager, 
  PersistenceCategory,
  MessagePersistenceOptions,
  SessionPersistenceOptions,
  UserDataPersistenceOptions
} from './persistence-manager'; 