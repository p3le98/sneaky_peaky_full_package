/**
 * E2EE Test Runner
 * 
 * This script runs the E2EE test suite and reports the results.
 */

import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { Mocha } from 'mocha';
import chai from 'chai';
import { expect } from 'chai';

// Configure Mocha for ES modules
const mocha = new Mocha({
  ui: 'bdd',
  reporter: 'spec',
  timeout: 10000,
  require: [
    'esm'
  ]
});

// Add test files
mocha.addFile('./tests/e2ee.test.js');

// Run tests
mocha.run((failures) => {
  process.exitCode = failures ? 1 : 0;
  
  if (failures) {
    console.error('\n❌ E2EE Implementation Tests Failed');
    console.error('Please review the test results and fix the issues.');
  } else {
    console.log('\n✅ E2EE Implementation Tests Passed');
    console.log('All security properties are verified.');
  }
}); 