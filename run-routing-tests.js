/**
 * Script to run the hybrid routing system tests
 */

const { execSync } = require('child_process');
const path = require('path');

console.log('=== Hybrid Routing System Test Runner ===');
console.log('Running tests with privacy-by-design approach...\n');

try {
  // Compile TypeScript files if needed
  console.log('Compiling TypeScript files...');
  execSync('npx tsc src/test/routing-tests.ts --outDir dist/test');
  
  // Run the tests
  console.log('Starting tests...\n');
  execSync('node dist/test/routing-tests.js', { stdio: 'inherit' });
  
  console.log('\n=== Test run completed ===');
} catch (error) {
  console.error('Error running tests:', error.message);
  process.exit(1);
} 