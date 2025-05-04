/**
 * Extension Build Script
 * 
 * This script builds and packages the extension with optimizations for size.
 * It now supports building separate packages for different security tiers:
 * 1. Essential Tier (target: ~20MB)
 * 2. Enhanced Tier (target: ~35MB)
 * 3. Maximum Tier (split into components, total ~178MB)
 * 
 * Usage: 
 * - npm run build:optimized  (builds all tiers)
 * - npm run build:optimized -- --tier=essential  (builds only essential tier)
 * - npm run build:optimized -- --tier=enhanced  (builds only enhanced tier)
 * - npm run build:optimized -- --tier=maximum  (builds only maximum tier)
 * - npm run build:optimized -- --analyze  (analyze bundle size)
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const glob = require('glob');
const AdmZip = require('adm-zip');
const zlib = require('zlib');

// Parse command line arguments
const args = process.argv.slice(2);
const tierArg = args.find(arg => arg.startsWith('--tier='));
const requestedTier = tierArg ? tierArg.split('=')[1] : 'all';
const analyzeArg = args.includes('--analyze');

// Tier configurations with more granular control
const tierConfigs = {
  essential: {
    name: 'Essential',
    targetSize: '~20MB',
    outputFile: 'sneaky-peaky-essential.zip',
    features: [
      // Core crypto functionality
      '/crypto/chat-crypto.js',
      '/crypto/core/aes.js',
      '/crypto/core/sha256.js',
      '/crypto/core/pbkdf2.js',
      '/crypto/random.js',
      // Basic key management
      '/crypto/key-management/basic.js',
      // Core functionality
      'background-core.js',
      'background.js',
      'popup.js',
      'popup.html',
      'styles.css',
      'manifest.json',
      // Essential WASM modules
      '/wasm/crypto.wasm',
      '/wasm/memory-encryption.wasm',
      // Workers
      '/workers/crypto-worker.js',
      '/workers/key-worker.js'
    ],
    excludes: [
      // Enhanced tier features
      'time-variance.js',
      'chacha20',
      'x25519',
      // Maximum tier features
      'tor-service.js',
      'tensorflow-analysis.js',
      'post-quantum',
      '/pqc/',
      // Large dependencies
      '@tensorflow',
      'ethers.js',
      'libp2p'
    ],
    compressFiles: [
      '**/*.js',
      '**/*.html',
      '**/*.css',
      '**/*.json'
    ],
    copyFromNodeModules: [
      '@noble/hashes',
      '@noble/curves'
    ]
  },
  enhanced: {
    name: 'Enhanced',
    targetSize: '~35MB',
    outputFile: 'sneaky-peaky-enhanced.zip',
    features: [
      // Include all essential features
      ...tierConfigs.essential.features,
      // Enhanced crypto
      '/crypto/enhanced/chacha20.js',
      '/crypto/enhanced/x25519.js',
      '/crypto/enhanced/hmac-drbg.js',
      // Enhanced workers
      '/workers/timing-worker.js'
    ],
    excludes: [
      // Maximum tier features
      'tor-service.js',
      'tensorflow-analysis.js',
      'post-quantum',
      '/pqc/',
      // Large dependencies
      '@tensorflow',
      'ethers.js',
      'libp2p'
    ],
    compressFiles: [
      '**/*.js',
      '**/*.html',
      '**/*.css',
      '**/*.json'
    ],
    copyFromNodeModules: [
      '@noble/hashes',
      '@noble/curves',
      'markov'
    ]
  },
  maximum: {
    name: 'Maximum',
    outputFiles: {
      core: {
        name: 'sneaky-peaky-maximum-core.zip',
        targetSize: '~57MB'
      },
      wasm: {
        name: 'sneaky-peaky-maximum-wasm.zip',
        targetSize: '~90MB'
      },
      workers: {
        name: 'sneaky-peaky-maximum-workers.zip',
        targetSize: '~8MB'
      },
      types: {
        name: 'sneaky-peaky-maximum-types.zip',
        targetSize: '~5MB'
      },
      js: {
        name: 'sneaky-peaky-maximum-js.zip',
        targetSize: '~18MB'
      }
    },
    features: {
      core: [
        // Include all enhanced features
        ...tierConfigs.enhanced.features,
        // Post-quantum crypto
        '/crypto/pqc/kyber.js',
        '/crypto/pqc/dilithium.js',
        '/crypto/pqc/sha3.js',
        // Tor integration
        '/network/tor-service.js',
        '/network/circuit-manager.js',
        // TensorFlow analysis
        '/analysis/tensorflow-analysis.js'
      ],
      wasm: [
        '/wasm/pq-crypto.wasm',
        '/wasm/optimized-circuits.wasm',
        '/wasm/tensorflow-core.wasm'
      ],
      workers: [
        '/workers/tor-worker.js',
        '/workers/circuit-worker.js',
        '/workers/tensorflow-worker.js'
      ],
      types: [
        '/types/crypto/**/*',
        '/types/network/**/*',
        '/types/analysis/**/*'
      ],
      js: [
        '/js/tensorflow/**/*',
        '/js/tor/**/*',
        '/js/circuit/**/*'
      ]
    },
    excludes: {
      core: [
        'node_modules/@tensorflow/tfjs-node',
        'node_modules/libp2p/dist/node'
      ],
      wasm: [
        '**/*.js',
        '**/*.map'
      ],
      workers: [
        '**/*.wasm',
        '**/*.map'
      ],
      types: [
        '**/*.js',
        '**/*.wasm'
      ],
      js: [
        '**/*.wasm',
        '**/*.map'
      ]
    },
    compressFiles: [
      '**/*.js',
      '**/*.html',
      '**/*.css',
      '**/*.json',
      '**/*.wasm'
    ],
    copyFromNodeModules: {
      core: [
        '@noble/hashes',
        '@noble/curves',
        'markov',
        '@tensorflow/tfjs-core'
      ],
      js: [
        '@tensorflow/tfjs',
        '@libp2p/core'
      ]
    }
  }
};

// Improved command runner with better error handling
function runCommand(command, options = {}) {
  console.log(`Running: ${command}`);
  try {
    execSync(command, { stdio: options.silent ? 'ignore' : 'inherit' });
    return true;
  } catch (error) {
    if (options.ignoreErrors) {
      console.warn(`Command failed but continuing: ${command}`);
      console.warn(error.message);
      return false;
    }
    console.error(`Error running command: ${command}`);
    console.error(error.message);
    process.exit(1);
  }
}

// Install required dependencies
function ensureDependencies() {
  try {
    require.resolve('adm-zip');
  } catch (e) {
    console.log('Installing adm-zip...');
    runCommand('npm install -D adm-zip');
  }
  
  try {
    require.resolve('compression-webpack-plugin');
  } catch (e) {
    console.log('Installing compression-webpack-plugin...');
    runCommand('npm install -D compression-webpack-plugin');
  }
}

// Build the extension with webpack
function buildExtension() {
  console.log('Cleaning build directories...');
  runCommand('npm run clean');
  
  console.log('Building extension with webpack...');
  const analyzeFlag = analyzeArg ? '-- --env analyze' : '';
  runCommand(`npm run build ${analyzeFlag}`);
  
  console.log('Optimizing WASM files...');
  runCommand('npm run optimize:wasm', { ignoreErrors: true });
}

// Read the .zipignore file
function loadIgnorePatterns() {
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
  return ignorePatterns;
}

// Improved function to check if a file should be ignored
function shouldIgnore(filePath, tier, ignorePatterns) {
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
        return normalizedPath.includes(exclude.slice(1, -1));
      } else if (exclude.startsWith('@')) {
        // Package name
        return normalizedPath.includes(`/node_modules/${exclude}`);
      } else {
        // File pattern
        return normalizedPath.endsWith(exclude);
      }
    });
  }
  
  return false;
}

// Function to check if a file should be included in a tier
function shouldIncludeInTier(filePath, tier, ignorePatterns) {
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
      if (normalizedPath.includes(pattern.slice(1, -1))) {
        return true;
      }
    } else if (normalizedPath.endsWith(pattern)) {
      return true;
    }
  }
  
  // For maximum tier, include everything not in .zipignore
  if (tier === 'maximum') {
    return !shouldIgnore(normalizedPath, null, ignorePatterns);
  }
  
  // For other tiers, check against the tier's feature list
  return tierConfigs[tier].features.some(feature => {
    if (feature.startsWith('/') && feature.endsWith('/')) {
      // Directory pattern
      return normalizedPath.includes(feature.slice(1, -1));
    } else {
      // File pattern
      return normalizedPath.endsWith(feature);
    }
  }) && !shouldIgnore(normalizedPath, tier, ignorePatterns);
}

// Function to compress files for smaller output
function compressFile(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const input = fs.readFileSync(inputPath);
    zlib.gzip(input, { level: zlib.constants.Z_BEST_COMPRESSION }, (err, output) => {
      if (err) {
        reject(err);
        return;
      }
      fs.writeFileSync(outputPath, output);
      resolve();
    });
  });
}

// Copy node_modules for a specific tier
function copyNodeModulesForTier(tier, tempDir) {
  const nodeModulesDir = path.join(tempDir, 'node_modules');
  
  // Create node_modules directory if it doesn't exist
  if (!fs.existsSync(nodeModulesDir)) {
    fs.mkdirSync(nodeModulesDir, { recursive: true });
  }
  
  for (const module of tierConfigs[tier].copyFromNodeModules) {
    const sourcePath = path.resolve('node_modules', module);
    
    if (fs.existsSync(sourcePath)) {
      const isFile = !fs.lstatSync(sourcePath).isDirectory();
      
      if (isFile) {
        // Copy single file
        const destPath = path.join(nodeModulesDir, module);
        // Ensure directory exists
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        fs.copyFileSync(sourcePath, destPath);
      } else {
        // Copy directory recursively
        const destPath = path.join(nodeModulesDir, module);
        copyDirRecursively(sourcePath, destPath);
      }
    } else {
      console.warn(`Warning: Module ${module} not found in node_modules`);
    }
  }
}

// Helper to recursively copy directories
function copyDirRecursively(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  
  const entries = fs.readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    
    if (entry.isDirectory()) {
      // Skip test, docs, examples directories
      if (entry.name === 'test' || entry.name === 'tests' || entry.name === 'docs' || 
          entry.name === 'examples' || entry.name === '.git') {
        continue;
      }
      copyDirRecursively(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// Create a package for a specific tier with enhanced compression
async function createTierPackage(tier, ignorePatterns) {
  console.log(`\nCreating ${tierConfigs[tier].name} Tier Package (${tierConfigs[tier].targetSize})...`);
  
  // Create a temporary directory for the package
  const tempDir = path.resolve(`dist-${tier}`);
  if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
  fs.mkdirSync(tempDir, { recursive: true });
  
  // Get all files in the dist directory
  const distFiles = glob.sync('dist/**/*', { nodir: true });
  console.log(`Found ${distFiles.length} files in dist directory`);
  
  // Track metrics
  let includedFiles = 0;
  let excludedFiles = 0;
  let totalSizeIncluded = 0;
  let compressedFiles = 0;
  
  // Copy and potentially compress files
  for (const file of distFiles) {
    const relativePath = file.replace(/^dist\//, '');
    const destPath = path.join(tempDir, relativePath);
    
    if (shouldIncludeInTier(relativePath, tier, ignorePatterns)) {
      // Create destination directory if it doesn't exist
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      
      // Check if this file should be compressed
      const shouldCompress = tierConfigs[tier].compressFiles.some(pattern => {
        return new RegExp(pattern.replace(/\*/g, '.*')).test(relativePath);
      });
      
      if (shouldCompress && path.extname(file) !== '.gz') {
        // Skip if already compressed or is a binary file
        await compressFile(file, destPath + '.gz');
        compressedFiles++;
      } else {
        // Just copy the file
        fs.copyFileSync(file, destPath);
      }
      
      includedFiles++;
      totalSizeIncluded += fs.statSync(file).size;
    } else {
      excludedFiles++;
    }
  }
  
  // Copy node modules needed for this tier
  copyNodeModulesForTier(tier, tempDir);
  
  // Create the final zip file
  const zip = new AdmZip();
  const outputFile = tierConfigs[tier].outputFile;
  
  // Add all files from the temp directory to the zip
  const tempFiles = glob.sync(`${tempDir}/**/*`, { nodir: true });
  tempFiles.forEach(file => {
    const relativePath = file.replace(new RegExp(`^${tempDir}[\\/\\\\]`), '');
    zip.addLocalFile(file, path.dirname(relativePath));
  });
  
  // Save the zip file
  zip.writeZip(outputFile);
  
  // Get the final package size
  const finalSize = fs.statSync(outputFile).size;
  console.log(`\n✅ ${tierConfigs[tier].name} Tier Package created: ${outputFile}`);
  console.log(`Included ${includedFiles} files (${formatBytes(totalSizeIncluded)})`);
  console.log(`Compressed ${compressedFiles} files for smaller size`);
  console.log(`Excluded ${excludedFiles} files`);
  console.log(`Final package size: ${formatBytes(finalSize)}`);
  
  // Cleanup temp directory
  fs.rmSync(tempDir, { recursive: true, force: true });
  
  return {
    tier,
    size: finalSize,
    includedFiles,
    excludedFiles,
    compressedFiles
  };
}

// Main function to build packages
async function buildPackages() {
  ensureDependencies();
  buildExtension();
  
  const ignorePatterns = loadIgnorePatterns();
  const results = [];
  
  const tiersToBuild = requestedTier === 'all' 
    ? ['essential', 'enhanced', 'maximum'] 
    : [requestedTier];
  
  for (const tier of tiersToBuild) {
    if (!tierConfigs[tier]) {
      console.error(`Unknown tier: ${tier}`);
      continue;
    }
    
    const result = await createTierPackage(tier, ignorePatterns);
    results.push(result);
  }
  
  // Print summary
  console.log('\n📦 Package Build Summary:');
  results.forEach(result => {
    console.log(`${tierConfigs[result.tier].name} Tier: ${formatBytes(result.size)} (${result.includedFiles} files, ${result.compressedFiles} compressed)`);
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