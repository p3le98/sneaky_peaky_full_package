/**
 * Parameter System Test Runner
 * 
 * Runs all tests for the parameter-based key generation system.
 */

import { runParameterMappingTests } from './parameter-mapping.test';
import { runParameterStorageTests } from './parameter-storage.test';

// Function to run all parameter tests
export async function runAllParameterTests(): Promise<void> {
  console.log('=== Running Parameter System Tests ===');
  
  try {
    // Test parameter generator
    console.log('\n--- Parameter Generator Tests ---');
    await import('./parameter-generator.test');
    console.log('Parameter generator tests completed');
    
    // Test parameter mapping
    console.log('\n--- Parameter Mapping Tests ---');
    runParameterMappingTests();
    console.log('Parameter mapping tests completed');
    
    // Test parameter storage
    console.log('\n--- Parameter Storage Tests ---');
    runParameterStorageTests();
    console.log('Parameter storage tests completed');
    
    console.log('\n=== All Parameter System Tests Completed Successfully ===');
  } catch (error) {
    console.error('Error running parameter tests:', error);
    throw error;
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  runAllParameterTests().catch(err => {
    console.error('Test runner failed:', err);
    process.exit(1);
  });
} 