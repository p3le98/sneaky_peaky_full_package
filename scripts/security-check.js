#!/usr/bin/env node

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// Configuration
const config = {
  semgrep: {
    enabled: true,
    config: '.semgrep.yml',
    output: 'semgrep-results.sarif'
  },
  wasmLint: {
    enabled: true,
    config: '.wasm-lint.yml',
    output: 'wasm-lint-results.sarif'
  },
  onionLinter: {
    enabled: true,
    config: '.onionlinter.yml',
    output: 'onionlinter-results.sarif'
  },
  sparse: {
    enabled: true,
    config: '.sparse.yml',
    output: 'sparse-results.sarif'
  }
};

// Utility functions
function runCommand(command, options = {}) {
  try {
    console.log(`Running: ${command}`);
    const output = execSync(command, { 
      stdio: 'inherit',
      ...options 
    });
    return { success: true, output };
  } catch (error) {
    console.error(`Error running ${command}:`, error.message);
    return { success: false, error };
  }
}

function checkDependencies() {
  const dependencies = [
    { name: 'semgrep', command: 'semgrep --version' },
    { name: 'wasm-lint', command: 'wasm-lint --version' },
    { name: 'onionlinter', command: 'onionlinter --version' },
    { name: 'sparse', command: 'sparse --version' }
  ];

  const missing = [];
  for (const dep of dependencies) {
    try {
      execSync(dep.command, { stdio: 'ignore' });
    } catch (error) {
      missing.push(dep.name);
    }
  }

  if (missing.length > 0) {
    console.error('Missing dependencies:', missing.join(', '));
    console.error('Please install missing dependencies before running security checks.');
    process.exit(1);
  }
}

// Main function
async function main() {
  console.log('Starting security checks...\n');

  // Check dependencies
  checkDependencies();

  // Run Semgrep
  if (config.semgrep.enabled) {
    console.log('\nRunning Semgrep...');
    const semgrepResult = runCommand(
      `semgrep --config ${config.semgrep.config} --output ${config.semgrep.output}`
    );
    if (!semgrepResult.success) {
      console.error('Semgrep check failed');
      process.exit(1);
    }
  }

  // Run wasm-lint
  if (config.wasmLint.enabled) {
    console.log('\nRunning wasm-lint...');
    const wasmLintResult = runCommand(
      `wasm-lint --config ${config.wasmLint.config} --output ${config.wasmLint.output}`
    );
    if (!wasmLintResult.success) {
      console.error('wasm-lint check failed');
      process.exit(1);
    }
  }

  // Run OnionLinter
  if (config.onionLinter.enabled) {
    console.log('\nRunning OnionLinter...');
    const onionLinterResult = runCommand(
      `onionlinter --config ${config.onionLinter.config} --output ${config.onionLinter.output}`
    );
    if (!onionLinterResult.success) {
      console.error('OnionLinter check failed');
      process.exit(1);
    }
  }

  // Run Sparse checkout
  if (config.sparse.enabled) {
    console.log('\nRunning Sparse checkout...');
    const sparseResult = runCommand(
      `sparse --config ${config.sparse.config} --output ${config.sparse.output}`
    );
    if (!sparseResult.success) {
      console.error('Sparse checkout failed');
      process.exit(1);
    }
  }

  console.log('\nAll security checks completed successfully!');
}

// Run the script
main().catch(error => {
  console.error('Error running security checks:', error);
  process.exit(1);
}); 