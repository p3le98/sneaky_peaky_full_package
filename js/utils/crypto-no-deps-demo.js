/**
 * Crypto No-Deps Demo
 * 
 * This module demonstrates how to use the crypto-no-deps module
 * with practical examples for self-destruct messages and secure storage.
 */

import cryptoNoDeps from './crypto-no-deps';

/**
 * Demo function to create a self-destruct message
 * @param {string} message - Message content
 * @param {string} password - Password to encrypt message
 * @param {number} ttl - Time to live in milliseconds
 * @returns {Promise<{id: string, expires: number, data: string}>} - Self-destruct message details
 */
async function createSelfDestructMessage(message, password, ttl = 24 * 60 * 60 * 1000) {
  // Encrypt the message using the no-deps crypto utility
  const encryptedData = await cryptoNoDeps.encrypt(message, password);
  
  // Create message metadata
  const messageId = cryptoNoDeps.randomString(16);
  const expiresAt = Date.now() + ttl;
  
  // Return the message object (to be stored)
  return {
    id: messageId,
    expires: expiresAt,
    data: encryptedData
  };
}

/**
 * Demo function to retrieve and decrypt a self-destruct message
 * @param {Object} messageObject - Encrypted message object
 * @param {string} password - Password for decryption
 * @returns {Promise<string|null>} - Decrypted message or null if expired
 */
async function retrieveSelfDestructMessage(messageObject, password) {
  // Check if the message has expired
  if (messageObject.expires < Date.now()) {
    console.log('Message has expired');
    return null;
  }
  
  try {
    // Decrypt the message
    const decryptedMessage = await cryptoNoDeps.decrypt(messageObject.data, password);
    return decryptedMessage;
  } catch (error) {
    console.error('Failed to decrypt message:', error.message);
    return null;
  }
}

/**
 * Demo function to hash sensitive data for verification
 * @param {string} data - Data to hash
 * @returns {Promise<string>} - Hash of the data
 */
async function hashForVerification(data) {
  return cryptoNoDeps.hash(data);
}

/**
 * Demo function to securely store data with HMAC verification
 * @param {string} data - Data to store
 * @param {string} key - Secret key
 * @returns {Promise<{data: string, hmac: string}>} - Stored data with HMAC
 */
async function secureStore(data, key) {
  const hmacSignature = await cryptoNoDeps.hmac(data, key);
  
  return {
    data: data,
    hmac: hmacSignature
  };
}

/**
 * Demo function to verify and retrieve securely stored data
 * @param {Object} storedData - Data object with HMAC
 * @param {string} key - Secret key to verify HMAC
 * @returns {Promise<string|null>} - Verified data or null if tampered
 */
async function verifyAndRetrieve(storedData, key) {
  // Calculate HMAC for the data
  const calculatedHmac = await cryptoNoDeps.hmac(storedData.data, key);
  
  // Verify HMAC signatures match (constant-time comparison would be better in production)
  if (calculatedHmac === storedData.hmac) {
    return storedData.data;
  } else {
    console.error('Data integrity verification failed');
    return null;
  }
}

/**
 * Self-executing demo function
 */
async function runDemo() {
  try {
    console.log('==== Crypto No-Deps Demo ====');
    
    // Demo 1: Creating and retrieving a self-destruct message
    console.log('\n1. Self-Destruct Message Demo:');
    const message = 'This message will self-destruct';
    const password = 'secret123';
    
    const selfDestructMsg = await createSelfDestructMessage(message, password, 60000); // 1 minute TTL
    console.log('Created self-destruct message:', selfDestructMsg);
    
    const retrievedMessage = await retrieveSelfDestructMessage(selfDestructMsg, password);
    console.log('Retrieved message content:', retrievedMessage);
    
    // Demo 2: Verifiable data storage
    console.log('\n2. Secure Storage with HMAC Verification:');
    const sensitiveData = 'Secret account information';
    const secretKey = 'app-secret-key';
    
    const securedData = await secureStore(sensitiveData, secretKey);
    console.log('Securely stored data:', securedData);
    
    const verifiedData = await verifyAndRetrieve(securedData, secretKey);
    console.log('Verified and retrieved data:', verifiedData);
    
    // Demo tampered data
    console.log('\n3. Tamper Detection Demo:');
    const tamperedData = { ...securedData, data: sensitiveData + ' (tampered)' };
    const verifyTampered = await verifyAndRetrieve(tamperedData, secretKey);
    console.log('Tampered data verification result:', verifyTampered);
    
  } catch (error) {
    console.error('Demo error:', error);
  }
}

// Run the demo automatically in development mode
if (process.env.NODE_ENV !== 'production') {
  runDemo().catch(console.error);
}

// Export demo functions for potential reuse
export {
  createSelfDestructMessage,
  retrieveSelfDestructMessage,
  hashForVerification,
  secureStore,
  verifyAndRetrieve
}; 