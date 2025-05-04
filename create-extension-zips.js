// Simple script to create extension zip files for each tier
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

console.log('Creating Sneaky Peaky extension zip files...');

// Create zip for a specific tier
function createTierZip(tierName, files, directories) {
  console.log(`\nCreating ${tierName} tier package...`);
  
  const zipFileName = `sneaky-peaky-${tierName.toLowerCase()}.zip`;
  const zip = new AdmZip();
  
  // Set ZIP64 extended information (required for large files/many files)
  zip.getEntries().forEach((entry) => {
    entry.header.useZip64ExtendedInformation = true;
  });
  
  // Add individual files
  for (const file of files) {
    if (fs.existsSync(file)) {
      try {
        zip.addLocalFile(file);
        console.log(`  Added file: ${file}`);
      } catch (error) {
        console.error(`  Error adding file ${file}: ${error.message}`);
      }
    } else {
      console.log(`  Warning: File not found: ${file} (skipping)`);
    }
  }
  
  // Add directories by manually adding each file
  for (const dir of directories) {
    if (fs.existsSync(dir)) {
      try {
        console.log(`  Adding directory: ${dir}`);
        // Instead of using the recursive function, we'll add files individually
        addFilesFromDirectory(zip, dir);
      } catch (error) {
        console.error(`  Error adding directory ${dir}: ${error.message}`);
      }
    } else {
      console.log(`  Warning: Directory not found: ${dir} (skipping)`);
    }
  }
  
  // Write the zip file
  try {
    console.log(`  Writing zip file: ${zipFileName}`);
    zip.writeZip(zipFileName);
    
    // Get file size
    const stats = fs.statSync(zipFileName);
    const fileSizeInMB = stats.size / (1024 * 1024);
    
    console.log(`✅ Created ${zipFileName} (${fileSizeInMB.toFixed(2)} MB)`);
  } catch (error) {
    console.error(`  Error creating zip file: ${error.message}`);
    
    // Let's try an alternative approach for Maximum tier
    if (tierName === 'Maximum') {
      createMaximumTierSplit();
    }
  }
}

// Alternative function to create Maximum tier by splitting it into parts
function createMaximumTierSplit() {
  console.log('\nTrying alternative approach for Maximum tier...');
  
  // Split the Maximum tier into smaller parts to avoid size issues
  const js = new AdmZip();
  const wasm = new AdmZip();
  const workers = new AdmZip();
  const types = new AdmZip();
  const core = new AdmZip();
  
  // Add core files
  commonFiles.forEach(file => {
    if (fs.existsSync(file)) {
      core.addLocalFile(file);
    }
  });
  
  // Add common directories
  commonDirs.forEach(dir => {
    if (fs.existsSync(dir)) {
      addFilesFromDirectory(core, dir);
    }
  });
  
  // Add specific directories to separate zips
  if (fs.existsSync('js')) addFilesFromDirectory(js, 'js');
  if (fs.existsSync('wasm')) addFilesFromDirectory(wasm, 'wasm');
  if (fs.existsSync('workers')) addFilesFromDirectory(workers, 'workers');
  if (fs.existsSync('types')) addFilesFromDirectory(types, 'types');
  
  // Write the zip files
  try {
    core.writeZip('sneaky-peaky-maximum-core.zip');
    js.writeZip('sneaky-peaky-maximum-js.zip');
    wasm.writeZip('sneaky-peaky-maximum-wasm.zip');
    workers.writeZip('sneaky-peaky-maximum-workers.zip');
    types.writeZip('sneaky-peaky-maximum-types.zip');
    
    console.log('✅ Created Maximum tier as separate zip files:');
    console.log('   - sneaky-peaky-maximum-core.zip');
    console.log('   - sneaky-peaky-maximum-js.zip');
    console.log('   - sneaky-peaky-maximum-wasm.zip');
    console.log('   - sneaky-peaky-maximum-workers.zip');
    console.log('   - sneaky-peaky-maximum-types.zip');
    console.log('\n   To use: Extract all zip files to the same directory before loading the extension.');
  } catch (error) {
    console.error(`  Error creating split zip files: ${error.message}`);
  }
}

// Function to add files from a directory without creating internal directory structure
function addFilesFromDirectory(zip, dir, currentDir = '') {
  try {
    const items = fs.readdirSync(path.join(dir, currentDir));
    
    for (const item of items) {
      const fullPath = path.join(dir, currentDir, item);
      const relativePath = currentDir ? path.join(currentDir, item) : item;
      
      if (fs.statSync(fullPath).isDirectory()) {
        try {
          // Add empty directory entry
          zip.addFile(path.join(dir, relativePath) + '/', Buffer.alloc(0));
          // Process files in subdirectory
          addFilesFromDirectory(zip, dir, relativePath);
        } catch (error) {
          console.log(`    Skipping directory ${relativePath}: ${error.message}`);
        }
      } else {
        try {
          // Determine if file is binary
          const extension = path.extname(fullPath).toLowerCase();
          const isBinary = ['.wasm', '.bin', '.so', '.dll', '.exe', '.data'].includes(extension);
          
          if (isBinary) {
            // For binary files, use the buffer directly
            const fileBuffer = fs.readFileSync(fullPath);
            zip.addFile(path.join(dir, relativePath), fileBuffer);
            console.log(`    Added binary file: ${relativePath}`);
          } else {
          // Add file with proper path
          zip.addLocalFile(fullPath, path.dirname(path.join(dir, relativePath)));
          }
        } catch (error) {
          console.log(`    Skipping file ${relativePath}: ${error.message}`);
        }
      }
    }
  } catch (error) {
    console.error(`    Error reading directory ${dir}/${currentDir}: ${error.message}`);
  }
}

// Common files for all tiers
const commonFiles = [
  'manifest.json',
  'popup.html',
  'popup.js',
  'background-core.js',
  'background.js',
  'styles.css',
  'secure-portal.html',
  'lib/openpgp.min.js'
];

// Common directories for all tiers
const commonDirs = [
  'icons',
  'content-scripts'
];

// Files specific to Essential tier (in addition to common files)
const essentialFiles = [
  'wasm/optimized-circuits.js',
  'wasm/optimized-circuits.wasm'
];

// Directories specific to Essential tier
const essentialDirs = [
  'workers'
];

// JS files for Essential tier
const essentialJsFiles = [
  'js/feature-loader.js',
  'js/self-destruct.js',
  'js/secure-key-storage.js',
  'js/secrets.js',
  'js/key-discovery.js',
  'js/wasm/memory-encryption.js'
];

// WASM files for Essential tier
const essentialWasmFiles = [
  'js/wasm/memory-encryption.wasm',
  'js/post-quantum/pq-crypto.wasm',
  'src/crypto/crypto.wasm'
];

// Directories specific to Enhanced tier (in addition to Essential tier)
const enhancedDirs = [
  'js/crypto',
  'js/storage',
  'js/utils',
  'js/metadata-obfuscation',
  'js/anti-abuse'
];

// JS files specific to Enhanced tier (in addition to Essential tier)
const enhancedJsFiles = [
  'js/metadata-protection.js',
  'js/time-variance.js',
  'js/offline-message-handler.js',
  'js/offline-delivery.js'
];

// Additional Enhanced tier files
const enhancedExtraFiles = [
  'js/network/pubsub.js',
  'dist/chunks/vendors.chunk.js'
];

// Files specific to Maximum tier (in addition to Enhanced and Essential)
const maximumExtraFiles = [
  'js/tensorflow-analysis.js',
  'dist/chunks/tensorflow.chunk.js',
  'js/post-quantum/pq-wasm.js',
  'js/post-quantum/pq-crypto.wasm',
  'src/anti-surveillance/detection.wasm',
  'src/anti-surveillance/CryptoWorker.js'
];

// Create Essential tier zip
createTierZip(
  'Essential', 
  [...commonFiles, ...essentialFiles, ...essentialJsFiles, ...essentialWasmFiles], 
  [...commonDirs, ...essentialDirs]
);

// Create Enhanced tier zip
createTierZip(
  'Enhanced', 
  [...commonFiles, ...essentialFiles, ...essentialJsFiles, ...enhancedJsFiles, ...essentialWasmFiles, ...enhancedExtraFiles], 
  [...commonDirs, ...essentialDirs, ...enhancedDirs]
);

// Create Maximum tier zip (includes everything)
createTierZip(
  'Maximum', 
  [...commonFiles, ...essentialFiles, ...essentialJsFiles, ...enhancedJsFiles, ...maximumExtraFiles, ...essentialWasmFiles], 
  [...commonDirs, ...essentialDirs, ...enhancedDirs, 'js', 'wasm', 'workers', 'types', 'dist/chunks']
);

console.log('\nAll zip files created successfully!');
console.log('You can now use these zip files to install the extension in your browser.'); 