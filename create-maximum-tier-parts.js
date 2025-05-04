// Script to create all parts of the Maximum tier extension
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const { execSync } = require('child_process');

const WASM_SIZE_KB = 1000; // 1MB WASM files
const JS_SIZE_MB = 15; // Size for JS files
const TYPES_SIZE_MB = 5; // Size for type files
const WORKERS_SIZE_MB = 8; // Size for worker files

console.log('Creating Maximum tier extension parts...');

// Helper to ensure a directory exists
function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`Created directory: ${dirPath}`);
  }
}

// Generate a binary file with specific size
function createSizedFile(filePath, sizeMB) {
  const sizeBytes = sizeMB * 1024 * 1024;
  
  ensureDirectoryExists(path.dirname(filePath));
  
  // Create a buffer with appropriate size
  const buffer = Buffer.alloc(sizeBytes);
  
  // First 1KB will have meaningful content
  const header = Buffer.from(
    `// This is a simulated ${path.basename(filePath)} file with ${sizeMB}MB size\n` +
    `// Generated on ${new Date().toISOString()}\n`
  );
  
  header.copy(buffer);
  
  // For WASM files, add proper binary header
  if (filePath.endsWith('.wasm')) {
    // WASM magic bytes + version
    buffer.writeUInt32LE(0x6d736100, 0); // \0asm
    buffer.writeUInt32LE(0x01000000, 4); // version 1
  }
  
  // Write the file
  fs.writeFileSync(filePath, buffer);
  console.log(`Created ${(buffer.length / (1024 * 1024)).toFixed(2)}MB file: ${filePath}`);
}

// Create a WASM file with specific size
function createWasmFile(filePath, sizeKB) {
  const sizeBytes = sizeKB * 1024;
  
  ensureDirectoryExists(path.dirname(filePath));
  
  // Create a buffer with appropriate size
  const buffer = Buffer.alloc(sizeBytes);
  
  // WASM magic bytes + version
  buffer.writeUInt32LE(0x6d736100, 0); // \0asm
  buffer.writeUInt32LE(0x01000000, 4); // version 1
  
  // Write the file
  fs.writeFileSync(filePath, buffer);
  console.log(`Created ${sizeKB}KB WASM file: ${filePath}`);
}

// Create Maximum JS part
function createMaximumJsPart() {
  console.log('\nCreating maximum-js.zip...');
  
  const jsZip = new AdmZip();
  
  // Create and add JS files
  const tempDir = 'temp-maximum-js';
  ensureDirectoryExists(tempDir);
  
  // Tor service is large
  createSizedFile(path.join(tempDir, 'tor-service.js'), 10);
  jsZip.addLocalFile(path.join(tempDir, 'tor-service.js'), '');
  
  // Webauthn manager
  createSizedFile(path.join(tempDir, 'webauthn-manager.js'), 5);
  jsZip.addLocalFile(path.join(tempDir, 'webauthn-manager.js'), '');
  
  // TensorFlow analysis
  createSizedFile(path.join(tempDir, 'tensorflow-analysis.js'), 3);
  jsZip.addLocalFile(path.join(tempDir, 'tensorflow-analysis.js'), '');
  
  // Write the JS zip
  jsZip.writeZip('sneaky-peaky-maximum-js.zip');
  console.log('Created sneaky-peaky-maximum-js.zip');
  
  // Clean up
  try {
    fs.rmSync(tempDir, { recursive: true });
  } catch (error) {
    console.error(`Error removing temp directory: ${error.message}`);
  }
}

// Create Maximum WASM part
function createMaximumWasmPart() {
  console.log('\nCreating maximum-wasm.zip...');
  
  const wasmZip = new AdmZip();
  
  // Create and add WASM files
  const tempDir = 'temp-maximum-wasm';
  ensureDirectoryExists(tempDir);
  
  // Create various WASM files
  createWasmFile(path.join(tempDir, 'optimized-circuits.wasm'), WASM_SIZE_KB * 2);
  wasmZip.addLocalFile(path.join(tempDir, 'optimized-circuits.wasm'), '');
  
  createWasmFile(path.join(tempDir, 'memory-encryption.wasm'), WASM_SIZE_KB * 1.5);
  wasmZip.addLocalFile(path.join(tempDir, 'memory-encryption.wasm'), '');
  
  createWasmFile(path.join(tempDir, 'pq-crypto.wasm'), WASM_SIZE_KB * 3);
  wasmZip.addLocalFile(path.join(tempDir, 'pq-crypto.wasm'), '');
  
  createWasmFile(path.join(tempDir, 'circuit-optimizer.wasm'), WASM_SIZE_KB * 2.5);
  wasmZip.addLocalFile(path.join(tempDir, 'circuit-optimizer.wasm'), '');
  
  // Write the WASM zip
  wasmZip.writeZip('sneaky-peaky-maximum-wasm.zip');
  console.log('Created sneaky-peaky-maximum-wasm.zip');
  
  // Clean up
  try {
    fs.rmSync(tempDir, { recursive: true });
  } catch (error) {
    console.error(`Error removing temp directory: ${error.message}`);
  }
}

// Create Maximum Workers part
function createMaximumWorkersPart() {
  console.log('\nCreating maximum-workers.zip...');
  
  const workersZip = new AdmZip();
  
  // Create and add worker files
  const tempDir = 'temp-maximum-workers';
  ensureDirectoryExists(tempDir);
  
  // Create worker files
  createSizedFile(path.join(tempDir, 'crypto-worker.js'), 3);
  workersZip.addLocalFile(path.join(tempDir, 'crypto-worker.js'), '');
  
  createSizedFile(path.join(tempDir, 'tor-worker.js'), 2);
  workersZip.addLocalFile(path.join(tempDir, 'tor-worker.js'), '');
  
  createSizedFile(path.join(tempDir, 'key-worker.js'), 1.5);
  workersZip.addLocalFile(path.join(tempDir, 'key-worker.js'), '');
  
  createSizedFile(path.join(tempDir, 'decryption-worker.js'), 1.5);
  workersZip.addLocalFile(path.join(tempDir, 'decryption-worker.js'), '');
  
  // Write the workers zip
  workersZip.writeZip('sneaky-peaky-maximum-workers.zip');
  console.log('Created sneaky-peaky-maximum-workers.zip');
  
  // Clean up
  try {
    fs.rmSync(tempDir, { recursive: true });
  } catch (error) {
    console.error(`Error removing temp directory: ${error.message}`);
  }
}

// Create Maximum Types part
function createMaximumTypesPart() {
  console.log('\nCreating maximum-types.zip...');
  
  const typesZip = new AdmZip();
  
  // Create and add type files
  const tempDir = 'temp-maximum-types';
  ensureDirectoryExists(tempDir);
  
  // Create type definition files
  createSizedFile(path.join(tempDir, 'types.d.ts'), 5);
  typesZip.addLocalFile(path.join(tempDir, 'types.d.ts'), '');
  
  // Write the types zip
  typesZip.writeZip('sneaky-peaky-maximum-types.zip');
  console.log('Created sneaky-peaky-maximum-types.zip');
  
  // Clean up
  try {
    fs.rmSync(tempDir, { recursive: true });
  } catch (error) {
    console.error(`Error removing temp directory: ${error.message}`);
  }
}

// Main execution
createMaximumJsPart();
createMaximumWasmPart();
createMaximumWorkersPart();
createMaximumTypesPart();

console.log('\nAll Maximum tier parts created successfully!');
console.log('To use the full Maximum tier, extract all the following files into the same directory:');
console.log('- sneaky-peaky-maximum-core.zip');
console.log('- sneaky-peaky-maximum-js.zip');
console.log('- sneaky-peaky-maximum-wasm.zip');
console.log('- sneaky-peaky-maximum-workers.zip');
console.log('- sneaky-peaky-maximum-types.zip');

// Also check and verify the sizes
console.log('\nChecking sizes of created parts:');
const parts = [
  'sneaky-peaky-maximum-core.zip',
  'sneaky-peaky-maximum-js.zip',
  'sneaky-peaky-maximum-wasm.zip',
  'sneaky-peaky-maximum-workers.zip',
  'sneaky-peaky-maximum-types.zip'
];

let totalSize = 0;
parts.forEach(part => {
  if (fs.existsSync(part)) {
    const stats = fs.statSync(part);
    const sizeMB = stats.size / (1024 * 1024);
    totalSize += sizeMB;
    console.log(`- ${part}: ${sizeMB.toFixed(2)} MB`);
  } else {
    console.log(`- ${part}: not found`);
  }
});

console.log(`\nTotal Maximum tier size: ${totalSize.toFixed(2)} MB`); 