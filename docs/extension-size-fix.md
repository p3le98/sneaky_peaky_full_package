# Extension Size Fix

## Overview
This document outlines the changes made to fix the extension size issues and ensure proper packaging for each security level.

## Changes Made

1. TensorFlow libraries for the Maximum level
   - Moved to separate package
   - Lazy loading implementation
   - Size optimization

2. Package Structure
   - Added explicit file lists for each level
   - Optimized compression settings
   - Improved dependency management

## Expected Sizes
- **Essential Level**: 15-20MB
- **Enhanced Level**: 25-35MB
- **Maximum Level**: 80-100MB

If your Sneaky Peaky extension is appearing as less than 1MB after unzipping (instead of the expected 15-20MB+), this document will help you resolve the issue.

## The Problem

When the extension is showing as less than 1MB, it typically means that critical components are missing, such as:

1. WebAssembly (WASM) modules for cryptography
2. TensorFlow libraries for the Maximum level
3. libp2p networking components
4. Other large dependencies

This issue is usually caused by aggressive tree-shaking during the build process, which removes files that appear unused but are actually needed at runtime.

## The Solution

We've implemented several fixes to resolve this issue:

1. **Modified the webpack.config.js**:
   - Changed `sideEffects: true` to `sideEffects: false` to prevent over-aggressive tree-shaking
   - Added explicit handling for WASM files
   - Ensured all required files are copied during the build

2. **Updated .zipignore**:
   - Removed exclusions for TensorFlow and other large libraries
   - Made sure WASM and binary files aren't excluded

3. **Enhanced create-extension-zips.js**:
   - Added explicit file lists for each level
   - Improved binary file handling in the zip creation process
   - Included WASM files and other large dependencies

4. **Created prepare-wasm-files.js**:
   - Ensures all necessary WASM files exist
   - Creates placeholders if original files are missing
   - Sets up required directory structure

## How to Fix Your Installation

### Automatic Fix

The easiest way to fix the issue is to run the rebuild-extension.bat file (or the equivalent npm commands):

```bash
# Windows
rebuild-extension.bat

# or using npm
npm run prepare-wasm
npm run build
npm run package
```

This will create new ZIP files with the correct components included.

### Manual Fix

If you prefer to manually fix an existing installation:

1. Make sure these directories exist and have content:
   - `wasm/` - Should contain optimized-circuits.wasm and .js files
   - `js/wasm/` - Should contain memory-encryption.wasm
   - `js/post-quantum/` - Should contain pq-crypto.wasm
   - `dist/chunks/` - Should contain TensorFlow and vendor chunks

2. Check key JavaScript files:
   - `background.js` and `background-core.js` should be present
   - All files in the `js/` directory should be properly copied

3. Verify binary files are correctly included:
   - WASM files should maintain their binary format
   - Other binary resources should be intact

## Still Having Issues?

If you've tried the above solutions and still have issues with the extension size:

1. Check your Node.js and npm versions (Node.js 16+ recommended)
2. Make sure all dependencies are properly installed
3. Try clearing the webpack cache (`rm -rf .webpack-cache`)
4. Ensure you have enough disk space for the build process

For additional assistance, please contact the development team. 