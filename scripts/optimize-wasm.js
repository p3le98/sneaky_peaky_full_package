/**
 * WASM Optimization Script
 * 
 * This script optimizes WebAssembly modules using wasm-opt from the Binaryen toolkit.
 * It applies aggressive size optimizations to all WASM files in the dist directory.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const glob = require('glob');

// Check if wasm-opt is installed
try {
  execSync('wasm-opt --version', { stdio: 'ignore' });
  console.log('✅ wasm-opt detected');
} catch (e) {
  console.error('❌ wasm-opt not found. Please install binaryen:');
  console.error('   npm install -g binaryen');
  console.error('   or');
  console.error('   apt-get install binaryen');
  process.exit(1);
}

// Find all WASM files in the dist directory
const wasmFiles = glob.sync('dist/**/*.wasm');

if (wasmFiles.length === 0) {
  console.log('No WASM files found in dist directory.');
  process.exit(0);
}

console.log(`Found ${wasmFiles.length} WASM files to optimize`);

// Create a directory for optimized files
const optimizedDir = path.join(__dirname, '../dist/wasm-optimized');
if (!fs.existsSync(optimizedDir)) {
  fs.mkdirSync(optimizedDir, { recursive: true });
}

// Track size changes
let totalOriginalSize = 0;
let totalOptimizedSize = 0;

// Process each WASM file
wasmFiles.forEach(wasmFile => {
  const filename = path.basename(wasmFile);
  const outputPath = path.join(optimizedDir, filename);
  
  // Get original file size
  const originalSize = fs.statSync(wasmFile).size;
  totalOriginalSize += originalSize;
  
  console.log(`Optimizing ${filename}...`);
  
  try {
    // Run wasm-opt with maximum optimization for size
    execSync(`wasm-opt -Oz --enable-simd --enable-sign-ext --enable-mutable-globals --enable-bulk-memory -o ${outputPath} ${wasmFile}`);
    
    // Get optimized file size
    const optimizedSize = fs.statSync(outputPath).size;
    totalOptimizedSize += optimizedSize;
    
    // Calculate size reduction
    const reduction = ((originalSize - optimizedSize) / originalSize * 100).toFixed(2);
    console.log(`  ${filename}: ${formatBytes(originalSize)} → ${formatBytes(optimizedSize)} (${reduction}% reduction)`);
    
    // Replace the original file with the optimized version
    fs.copyFileSync(outputPath, wasmFile);
  } catch (error) {
    console.error(`Error optimizing ${filename}:`, error.message);
  }
});

// Report total savings
const totalReduction = ((totalOriginalSize - totalOptimizedSize) / totalOriginalSize * 100).toFixed(2);
console.log(`\nTotal WASM size reduction: ${formatBytes(totalOriginalSize)} → ${formatBytes(totalOptimizedSize)} (${totalReduction}% reduction)`);

// Helper function to format bytes
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
} 