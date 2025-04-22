/**
 * Metadata Protection Demo
 * Demonstrates usage of the metadata protection system
 */

const metadataProtection = require('./metadataProtection');

// Initialize the protection system with standard protection
metadataProtection.initialize({
  protectionLevel: metadataProtection.PROTECTION_LEVELS.STANDARD
});

// Example of a sensitive login operation
async function performLogin(username, password) {
  console.log('Performing secure login operation...');
  
  // Use timing protection to prevent timing attacks on login
  const loginResult = await metadataProtection.protectTiming(async () => {
    // Simulate authentication check
    const isValidUser = metadataProtection.secureCompare(username, 'admin');
    const isValidPassword = metadataProtection.secureCompare(password, 'secure123');
    
    // Simulate database query delay
    await new Promise(resolve => setTimeout(resolve, 50));
    
    return isValidUser && isValidPassword;
  });
  
  console.log(`Login ${loginResult ? 'successful' : 'failed'}`);
  return loginResult;
}

// Example of preparing a secure HTTP request
function prepareSecureRequest(originalHeaders = {}) {
  console.log('Preparing secure HTTP request...');
  
  // Add our default headers
  const requestHeaders = {
    ...originalHeaders,
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest'
  };
  
  // Apply header protection
  const protectedHeaders = metadataProtection.protectHeaders(requestHeaders);
  
  console.log('Headers protected against fingerprinting');
  return protectedHeaders;
}

// Example of changing protection levels for different operations
async function demonstrateProtectionLevels() {
  console.log('\n--- DEMONSTRATING PROTECTION LEVELS ---');
  
  // Basic protection for non-sensitive operations
  console.log('\nSetting BASIC protection level...');
  metadataProtection.setProtectionLevel(metadataProtection.PROTECTION_LEVELS.BASIC);
  await performLogin('test', 'password');
  
  // Standard protection for regular operations
  console.log('\nSetting STANDARD protection level...');
  metadataProtection.setProtectionLevel(metadataProtection.PROTECTION_LEVELS.STANDARD);
  await performLogin('admin', 'wrongpass');
  
  // Enhanced protection for highly sensitive operations
  console.log('\nSetting ENHANCED protection level...');
  metadataProtection.setProtectionLevel(metadataProtection.PROTECTION_LEVELS.ENHANCED);
  await performLogin('admin', 'secure123');
  
  console.log('\nDemonstration complete');
}

// Run demo if called directly
if (require.main === module) {
  // Show initial configuration
  console.log('Initial configuration:', metadataProtection.getConfiguration());
  
  // Demonstrate header protection
  const protectedHeaders = prepareSecureRequest({
    'User-Agent': 'Original Browser/1.0',
    'Referer': 'https://example.com/sensitive-page',
    'X-Forwarded-For': '192.168.1.1'
  });
  console.log('Protected Headers:', protectedHeaders);
  
  // Demonstrate different protection levels
  demonstrateProtectionLevels();
}

module.exports = {
  performLogin,
  prepareSecureRequest,
  demonstrateProtectionLevels
}; 