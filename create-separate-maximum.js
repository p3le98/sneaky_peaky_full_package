// Script to create Maximum tier as separate packages
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

console.log('Creating Maximum tier as separate packages...');

// Function to add files from a directory
function addFilesFromDirectory(zip, dir, currentDir = '') {
  try {
    const fullDir = path.join(dir, currentDir);
    if (!fs.existsSync(fullDir)) {
      console.log(`  Directory not found: ${fullDir} (skipping)`);
      return;
    }
    
    const items = fs.readdirSync(fullDir);
    
    for (const item of items) {
      const fullPath = path.join(fullDir, item);
      const relativePath = currentDir ? path.join(currentDir, item) : item;
      
      try {
        if (fs.statSync(fullPath).isDirectory()) {
          // Create directory entry
          zip.addFile(relativePath + '/', Buffer.alloc(0));
          // Process files in subdirectory
          addFilesFromDirectory(zip, dir, path.join(relativePath));
        } else {
          // Add file
          zip.addLocalFile(fullPath, path.dirname(relativePath));
          console.log(`  Added file: ${fullPath}`);
        }
      } catch (error) {
        console.log(`  Skipping ${fullPath}: ${error.message}`);
      }
    }
  } catch (error) {
    console.error(`  Error reading directory ${dir}/${currentDir}: ${error.message}`);
  }
}

// Common files for all packages
const commonFiles = [
  'manifest.json',
  'popup.html',
  'popup.js',
  'background-core.js',
  'styles.css',
  'secure-portal.html'
];

// Create core package with essential files
const core = new AdmZip();
for (const file of commonFiles) {
  if (fs.existsSync(file)) {
    try {
      core.addLocalFile(file);
      console.log(`Added core file: ${file}`);
    } catch (error) {
      console.error(`Error adding file ${file}: ${error.message}`);
    }
  } else {
    console.log(`Warning: File not found: ${file} (skipping)`);
  }
}

// Add content-scripts and icons to core package
if (fs.existsSync('content-scripts')) {
  addFilesFromDirectory(core, '.', 'content-scripts');
}
if (fs.existsSync('icons')) {
  addFilesFromDirectory(core, '.', 'icons');
}

// Create separate packages for each major component
const components = [
  { name: 'js', path: 'js' },
  { name: 'workers', path: 'workers' },
  { name: 'wasm', path: 'wasm' },
  { name: 'types', path: 'types' }
];

// Create and write each package
try {
  // Write core package
  core.writeZip('sneaky-peaky-maximum-core.zip');
  const coreSize = fs.statSync('sneaky-peaky-maximum-core.zip').size / (1024 * 1024);
  console.log(`✅ Created sneaky-peaky-maximum-core.zip (${coreSize.toFixed(2)} MB)`);
  
  // Create and write component packages
  for (const component of components) {
    if (fs.existsSync(component.path)) {
      const zip = new AdmZip();
      addFilesFromDirectory(zip, '.', component.path);
      
      const zipFileName = `sneaky-peaky-maximum-${component.name}.zip`;
      zip.writeZip(zipFileName);
      
      const fileSize = fs.statSync(zipFileName).size / (1024 * 1024);
      console.log(`✅ Created ${zipFileName} (${fileSize.toFixed(2)} MB)`);
    } else {
      console.log(`Directory not found: ${component.path} (skipping)`);
    }
  }
  
  console.log('\n✅ Maximum tier created as separate zip files');
  console.log('\nTo use the Maximum tier:');
  console.log('1. Create a new folder for the extension');
  console.log('2. Extract ALL zip files into this folder:');
  console.log('   - sneaky-peaky-maximum-core.zip');
  console.log('   - sneaky-peaky-maximum-js.zip');
  console.log('   - sneaky-peaky-maximum-workers.zip');
  console.log('   - sneaky-peaky-maximum-wasm.zip');
  console.log('   - sneaky-peaky-maximum-types.zip');
  console.log('3. Load the extension from this folder in your browser');
} catch (error) {
  console.error(`Error creating maximum tier packages: ${error.message}`);
} 