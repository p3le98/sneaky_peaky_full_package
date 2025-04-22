/**
 * Extension Build Script
 * 
 * This script builds and packages the extension with optimizations for size.
 * It now supports building separate packages for different security tiers:
 * 1. Essential Tier (~50MB)
 * 2. Enhanced Tier (~200MB)
 * 3. Maximum Tier (~500MB)
 * 
 * Usage: 
 * - npm run build:optimized  (builds all tiers)
 * - npm run build:optimized -- --tier=essential  (builds only essential tier)
 * - npm run build:optimized -- --tier=enhanced  (builds only enhanced tier)
 * - npm run build:optimized -- --tier=maximum  (builds only maximum tier)
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const glob = require('glob');
const AdmZip = require('adm-zip');

// Parse command line arguments
const args = process.argv.slice(2);
const tierArg = args.find(arg => arg.startsWith('--tier='));
const requestedTier = tierArg ? tierArg.split('=')[1] : 'all';

// Tier configurations
const tierConfigs = {
  essential: {
    name: 'Essential',
    size: '~50MB',
    outputFile: 'sneaky-peaky-essential.zip',
    features: [
      'self-destruct.js',
      'secure-key-storage.js',
      'feature-loader.js',
      '/crypto/',
      '/storage/',
      '/utils/core'
    ],
    excludes: [
      'metadata-protection.js',
      'time-variance.js',
      'tor-service.js',
      'tor-worker.js',
      'tensorflow-analysis.js',
      '/metadata-obfuscation/',
      '/decentralized-ct/',
      '/post-quantum/',
      '/network/',
      '/key-exchange/',
      '/anti-abuse/'
    ]
  },
  enhanced: {
    name: 'Enhanced',
    size: '~200MB',
    outputFile: 'sneaky-peaky-enhanced.zip',
    features: [
      'self-destruct.js',
      'secure-key-storage.js',
      'feature-loader.js',
      'metadata-protection.js',
      'time-variance.js',
      '/crypto/',
      '/storage/',
      '/utils/',
      '/metadata-obfuscation/',
      '/anti-abuse/'
    ],
    excludes: [
      'tor-service.js',
      'tor-worker.js',
      'tensorflow-analysis.js',
      '/decentralized-ct/',
      '/network/',
      '/key-exchange/'
    ]
  },
  maximum: {
    name: 'Maximum',
    size: '~500MB',
    outputFile: 'sneaky-peaky-maximum.zip',
    features: [
      // Include everything
    ],
    excludes: [
      // Exclude nothing
    ]
  }
};

function runCommand(command) {
  console.log(`Running: ${command}`);
  try {
    execSync(command, { stdio: 'inherit' });
  } catch (error) {
    console.error(`Error running command: ${command}`);
    process.exit(1);
  }
}

// Check if adm-zip is installed
try {
  require.resolve('adm-zip');
} catch (e) {
  console.error('❌ adm-zip not found. Installing...');
  runCommand('npm install -D adm-zip');
}

// Clean build directories
console.log('Cleaning build directories...');
runCommand('npm run clean');

// Build the extension with webpack
console.log('Building extension with webpack...');
runCommand('npm run build');

// Optimize WASM files if available
console.log('Optimizing WASM files...');
try {
  runCommand('npm run optimize:wasm');
} catch (e) {
  console.warn('Skipping WASM optimization - wasm-opt not available');
}

// Read the .zipignore file
let ignorePatterns = [];
try {
  const zipIgnoreContent = fs.readFileSync('.zipignore', 'utf8');
  ignorePatterns = zipIgnoreContent
    .split('\n')
    .filter(line => line.trim() && !line.startsWith('#'))
    .map(line => line.trim());
  
  console.log(`Loaded ${ignorePatterns.length} ignore patterns from .zipignore`);
} catch (e) {
  console.warn('No .zipignore file found. Creating package without exclusions.');
}

// Create a function to check if a file should be ignored
function shouldIgnore(filePath, tier) {
  // Convert Windows paths to forward slashes for consistency
  const normalizedPath = filePath.replace(/\\/g, '/');
  
  // Check against .zipignore patterns
  const isIgnoredByZipIgnore = ignorePatterns.some(pattern => {
    // Simple glob pattern matching
    if (pattern.includes('*')) {
      const regexPattern = pattern
        .replace(/\./g, '\\.')
        .replace(/\*/g, '.*');
      return new RegExp(`^${regexPattern}$`).test(normalizedPath);
    }
    
    // Direct match or directory contains
    return normalizedPath === pattern || normalizedPath.includes(`/${pattern}/`);
  });
  
  if (isIgnoredByZipIgnore) {
    return true;
  }
  
  // Check tier-specific exclusions
  if (tier && tier !== 'maximum') {
    return tierConfigs[tier].excludes.some(exclude => {
      if (exclude.startsWith('/') && exclude.endsWith('/')) {
        // Directory pattern
        return normalizedPath.includes(exclude);
      } else {
        // File pattern
        return normalizedPath.endsWith(exclude);
      }
    });
  }
  
  return false;
}

// Function to check if a file should be included in a tier
function shouldIncludeInTier(filePath, tier) {
  // Always include manifest, core files, icons, etc.
  const essentialFiles = [
    'manifest.json',
    'background-core.js',
    'popup.js',
    'popup.html',
    'styles.css',
    '/icons/',
    '/content-scripts/'
  ];
  
  // Convert Windows paths to forward slashes for consistency
  const normalizedPath = filePath.replace(/\\/g, '/');
  
  // Always include essential files
  for (const pattern of essentialFiles) {
    if (pattern.startsWith('/') && pattern.endsWith('/')) {
      if (normalizedPath.includes(pattern)) {
        return true;
      }
    } else if (normalizedPath.endsWith(pattern)) {
      return true;
    }
  }
  
  // For maximum tier, include everything not in .zipignore
  if (tier === 'maximum') {
    return !shouldIgnore(normalizedPath, null);
  }
  
  // For other tiers, check against the tier's feature list
  return tierConfigs[tier].features.some(feature => {
    if (feature.startsWith('/') && feature.endsWith('/')) {
      // Directory pattern
      return normalizedPath.includes(feature);
    } else {
      // File pattern
      return normalizedPath.endsWith(feature);
    }
  }) && !shouldIgnore(normalizedPath, tier);
}

// Function to create a package for a specific tier
async function createTierPackage(tier) {
  console.log(`\nCreating ${tierConfigs[tier].name} Tier Package (${tierConfigs[tier].size})...`);
  const zip = new AdmZip();
  const outputFile = tierConfigs[tier].outputFile;

  // Get all files in the dist directory
  const distFiles = glob.sync('dist/**/*', { nodir: true });
  console.log(`Found ${distFiles.length} files in dist directory`);

  // Add files to the zip, excluding those matching ignore patterns and respecting tier
  let includedFiles = 0;
  let excludedFiles = 0;
  let totalSizeIncluded = 0;

  distFiles.forEach(file => {
    const relativePath = file.replace(/^dist\//, '');
    
    if (shouldIncludeInTier(relativePath, tier)) {
      zip.addLocalFile(file, path.dirname(relativePath));
      includedFiles++;
      totalSizeIncluded += fs.statSync(file).size;
    } else {
      excludedFiles++;
    }
  });

  // Save the zip file
  zip.writeZip(outputFile);

  // Get the final package size
  const finalSize = fs.statSync(outputFile).size;
  console.log(`\n✅ ${tierConfigs[tier].name} Tier Package created: ${outputFile}`);
  console.log(`Included ${includedFiles} files (${formatBytes(totalSizeIncluded)})`);
  console.log(`Excluded ${excludedFiles} files`);
  console.log(`Final package size: ${formatBytes(finalSize)}`);
  
  return {
    tier,
    size: finalSize,
    includedFiles,
    excludedFiles
  };
}

// Main function to build packages
async function buildPackages() {
  const results = [];
  const tiersToBuild = requestedTier === 'all' 
    ? ['essential', 'enhanced', 'maximum'] 
    : [requestedTier];
  
  for (const tier of tiersToBuild) {
    if (!tierConfigs[tier]) {
      console.error(`Unknown tier: ${tier}`);
      continue;
    }
    
    const result = await createTierPackage(tier);
    results.push(result);
  }
  
  // Print summary
  console.log('\n📦 Package Build Summary:');
  results.forEach(result => {
    console.log(`${tierConfigs[result.tier].name} Tier: ${formatBytes(result.size)}`);
  });
}

// Helper function to format bytes
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Run the build process
buildPackages().catch(error => {
  console.error('Error building packages:', error);
  process.exit(1);
}); 