#!/usr/bin/env node

/**
 * Build Tiers Script
 * 
 * This script handles the building of different security tiers for the extension.
 * It coordinates the webpack builds and post-processing for each tier.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const chalk = require('chalk');

// Configuration for each tier
const TIERS = ['essential', 'enhanced', 'maximum'];

// Utility functions
const log = {
  info: (msg) => console.log(chalk.blue('ℹ'), msg),
  success: (msg) => console.log(chalk.green('✓'), msg),
  error: (msg) => console.log(chalk.red('✖'), msg),
  warning: (msg) => console.log(chalk.yellow('⚠'), msg)
};

const runCommand = (command, options = {}) => {
  try {
    log.info(`Running: ${command}`);
    execSync(command, { 
      stdio: options.silent ? 'ignore' : 'inherit',
      env: { ...process.env, ...options.env }
    });
    return true;
  } catch (error) {
    if (options.ignoreErrors) {
      log.warning(`Command failed but continuing: ${command}`);
      log.warning(error.message);
      return false;
    }
    log.error(`Error running command: ${command}`);
    log.error(error.message);
    process.exit(1);
  }
};

// Build functions
const cleanDist = () => {
  log.info('Cleaning dist directory...');
  runCommand('npm run clean');
};

const buildEssentialTier = async () => {
  log.info('Building Essential tier...');
  runCommand('npm run build', {
    env: { 
      BUILD_TIER: 'essential',
      NODE_ENV: 'production'
    }
  });
  runCommand('node scripts/build-extension.js --tier=essential');
  log.success('Essential tier built successfully');
};

const buildEnhancedTier = async () => {
  log.info('Building Enhanced tier...');
  runCommand('npm run build', {
    env: { 
      BUILD_TIER: 'enhanced',
      NODE_ENV: 'production'
    }
  });
  runCommand('node scripts/build-extension.js --tier=enhanced');
  log.success('Enhanced tier built successfully');
};

const buildMaximumTier = async () => {
  log.info('Building Maximum tier...');
  
  // Build core package
  log.info('Building Maximum core package...');
  runCommand('npm run build', {
    env: { 
      BUILD_TIER: 'maximum',
      NODE_ENV: 'production'
    }
  });
  runCommand('node scripts/build-extension.js --tier=maximum');
  
  // Build WASM package
  log.info('Building Maximum WASM package...');
  runCommand('npm run optimize:wasm');
  runCommand('node scripts/create-maximum-tier-parts.js --part=wasm');
  
  // Build workers package
  log.info('Building Maximum workers package...');
  runCommand('node scripts/create-maximum-tier-parts.js --part=workers');
  
  // Build types package
  log.info('Building Maximum types package...');
  runCommand('node scripts/create-maximum-tier-parts.js --part=types');
  
  // Build JS package
  log.info('Building Maximum JS package...');
  runCommand('node scripts/create-maximum-tier-parts.js --part=js');
  
  log.success('Maximum tier built successfully');
};

const verifyBuild = (tier) => {
  const expectedFiles = {
    essential: ['sneaky-peaky-essential.zip'],
    enhanced: ['sneaky-peaky-enhanced.zip'],
    maximum: [
      'sneaky-peaky-maximum-core.zip',
      'sneaky-peaky-maximum-wasm.zip',
      'sneaky-peaky-maximum-workers.zip',
      'sneaky-peaky-maximum-types.zip',
      'sneaky-peaky-maximum-js.zip'
    ]
  };

  const files = expectedFiles[tier];
  const missing = files.filter(file => !fs.existsSync(file));

  if (missing.length > 0) {
    log.error(`Missing expected files for ${tier} tier:`);
    missing.forEach(file => log.error(`  - ${file}`));
    return false;
  }

  return true;
};

// Main build process
const buildTier = async (tier) => {
  log.info(`Starting build for ${tier} tier`);
  
  try {
    switch (tier) {
      case 'essential':
        await buildEssentialTier();
        break;
      case 'enhanced':
        await buildEnhancedTier();
        break;
      case 'maximum':
        await buildMaximumTier();
        break;
      default:
        throw new Error(`Unknown tier: ${tier}`);
    }

    if (!verifyBuild(tier)) {
      throw new Error(`Build verification failed for ${tier} tier`);
    }

    log.success(`${tier} tier built successfully`);
  } catch (error) {
    log.error(`Failed to build ${tier} tier`);
    log.error(error.message);
    process.exit(1);
  }
};

// Parse command line arguments
const args = process.argv.slice(2);
const requestedTier = args.find(arg => arg.startsWith('--tier='))?.split('=')[1];

// Main execution
(async () => {
  try {
    cleanDist();

    if (requestedTier && TIERS.includes(requestedTier)) {
      await buildTier(requestedTier);
    } else {
      log.info('Building all tiers...');
      for (const tier of TIERS) {
        await buildTier(tier);
      }
    }

    log.success('Build process completed successfully');
  } catch (error) {
    log.error('Build process failed');
    log.error(error.message);
    process.exit(1);
  }
})(); 