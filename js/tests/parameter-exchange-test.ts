/**
 * Parameter Exchange Test
 * 
 * Tests the parameter-based key exchange functionality added in Phase 2.
 */

import { 
  generateParameterKeyPair,
  exchangeParameterKeys,
  exchangeKeysViaQR,
  encryptMessageWithParameter,
  decryptMessageWithParameter,
  getAllParameterKeys,
  revokeParameter,
  backupParameterData,
  restoreParameterData,
  hasKeyExpired,
  getParameterKeyInfo
} from '../crypto/parameter-pgp';

import { generateParameter } from '../crypto/parameter-generator';

// Run all tests
async function runParameterExchangeTests() {
  console.log('==== Starting Parameter Exchange Tests ====');
  
  try {
    await testGenerateKeyPairs();
    await testExchangeViaQR();
    await testBackupRestore();
    await testRevocation();
    await testEncryptDecrypt();
    
    console.log('==== All Parameter Exchange Tests Passed ====');
  } catch (error) {
    console.error('==== Parameter Exchange Tests Failed ====');
    console.error(error);
  }
}

// Test generating parameter key pairs
async function testGenerateKeyPairs() {
  console.log('Testing parameter key pair generation...');
  
  // Generate two key pairs
  const aliceKeyPair = await generateParameterKeyPair({
    expirationDays: 30
  });
  
  const bobKeyPair = await generateParameterKeyPair({
    expirationDays: 30
  });
  
  console.log(`Generated key pair for Alice (${aliceKeyPair.parameter.id})`);
  console.log(`Generated key pair for Bob (${bobKeyPair.parameter.id})`);
  
  // Check key info
  const aliceKeyInfo = await getParameterKeyInfo(aliceKeyPair.publicKey);
  const bobKeyInfo = await getParameterKeyInfo(bobKeyPair.publicKey);
  
  console.log('Alice key info:', aliceKeyInfo);
  console.log('Bob key info:', bobKeyInfo);
  
  console.log('Parameter key pair generation test passed');
}

// Test key exchange via QR code
async function testExchangeViaQR() {
  console.log('Testing key exchange via QR code...');
  
  // Generate a parameter key pair for Alice
  const aliceKeyPair = await generateParameterKeyPair();
  console.log(`Generated key pair for Alice (${aliceKeyPair.parameter.id})`);
  
  // Create QR code data
  const createResult = await exchangeKeysViaQR('create', {
    parameterId: aliceKeyPair.parameter.id
  });
  
  if (!createResult.success || !createResult.qrData) {
    throw new Error('Failed to create QR code data');
  }
  
  console.log('Created QR code data for Alice');
  
  // Simulate Bob scanning the QR code
  const processResult = await exchangeKeysViaQR('process', {
    qrData: createResult.qrData
  });
  
  if (!processResult.success) {
    throw new Error('Failed to process QR code data');
  }
  
  console.log(`Bob processed QR code and imported Alice's key (${processResult.parameter?.id})`);
  
  // List all parameter keys to verify
  const allKeys = await getAllParameterKeys();
  console.log(`Found ${allKeys.length} parameter keys in storage`);
  
  console.log('Key exchange via QR code test passed');
}

// Test backup and restore
async function testBackupRestore() {
  console.log('Testing parameter backup and restore...');
  
  // Generate some test keys
  const keyPair1 = await generateParameterKeyPair();
  const keyPair2 = await generateParameterKeyPair();
  
  console.log(`Generated two key pairs for backup test`);
  
  // Create a backup
  const backupResult = await backupParameterData({
    password: 'test-password-123',
    includePrivateKeys: true
  });
  
  if (!backupResult.success || !backupResult.backupData) {
    throw new Error('Failed to create backup');
  }
  
  console.log('Created encrypted backup of parameter data');
  
  // Now delete all keys and restore from backup
  const keysBeforeRestore = await getAllParameterKeys();
  console.log(`Found ${keysBeforeRestore.length} keys before restore`);
  
  // Delete a key
  await revokeParameter(keyPair1.parameter.id);
  console.log(`Revoked one key (${keyPair1.parameter.id})`);
  
  // Restore from backup
  const restoreResult = await restoreParameterData({
    backupData: backupResult.backupData,
    password: 'test-password-123',
    overwriteExisting: true
  });
  
  if (!restoreResult.success) {
    throw new Error('Failed to restore from backup');
  }
  
  console.log(`Restored parameters from backup: ${restoreResult.summary?.parametersRestored} parameters, ${restoreResult.summary?.keyMappingsRestored} key mappings`);
  
  // Verify keys were restored
  const keysAfterRestore = await getAllParameterKeys();
  console.log(`Found ${keysAfterRestore.length} keys after restore`);
  
  if (keysAfterRestore.length < keysBeforeRestore.length) {
    throw new Error('Not all keys were restored');
  }
  
  console.log('Backup and restore test passed');
}

// Test revocation
async function testRevocation() {
  console.log('Testing parameter revocation...');
  
  // Generate a key pair
  const keyPair = await generateParameterKeyPair();
  console.log(`Generated key pair (${keyPair.parameter.id}) for revocation test`);
  
  // Check if key exists and has not expired
  const notExpired = !(await hasKeyExpired(keyPair.parameter.id));
  
  if (!notExpired) {
    throw new Error('Newly generated key should not be expired');
  }
  
  // Revoke the key
  const revocationResult = await revokeParameter(keyPair.parameter.id);
  
  if (!revocationResult.success) {
    throw new Error('Failed to revoke parameter');
  }
  
  console.log(`Revoked key (${keyPair.parameter.id})`);
  if (revocationResult.revocationCertificate) {
    console.log('Generated revocation certificate');
  }
  
  // Verify key is now considered expired
  const isExpired = await hasKeyExpired(keyPair.parameter.id);
  
  if (!isExpired) {
    throw new Error('Revoked key should be considered expired');
  }
  
  console.log('Revocation test passed');
}

// Test encrypt/decrypt with parameters
async function testEncryptDecrypt() {
  console.log('Testing parameter-based encryption and decryption...');
  
  // Generate key pairs for Alice and Bob
  const aliceKeyPair = await generateParameterKeyPair();
  const bobKeyPair = await generateParameterKeyPair();
  
  console.log(`Generated key pair for Alice (${aliceKeyPair.parameter.id})`);
  console.log(`Generated key pair for Bob (${bobKeyPair.parameter.id})`);
  
  // Alice encrypts a message for Bob
  const message = 'Hello Bob, this is a secret message from Alice!';
  
  const encryptResult = await encryptMessageWithParameter({
    message,
    parameter: bobKeyPair.parameter
  });
  
  if (!encryptResult.success || !encryptResult.data) {
    throw new Error('Failed to encrypt message');
  }
  
  console.log('Alice encrypted a message for Bob');
  
  // Bob decrypts the message
  const decryptResult = await decryptMessageWithParameter({
    encryptedMessage: encryptResult.data,
    parameterId: bobKeyPair.parameter.id
  });
  
  if (!decryptResult.success || !decryptResult.data) {
    throw new Error('Failed to decrypt message');
  }
  
  console.log(`Bob decrypted the message: "${decryptResult.data}"`);
  
  if (decryptResult.data !== message) {
    throw new Error('Decrypted message does not match original message');
  }
  
  console.log('Encrypt/decrypt test passed');
}

// Run the tests
runParameterExchangeTests(); 