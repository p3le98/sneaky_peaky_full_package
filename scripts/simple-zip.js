/**
 * Simple script to manually package the extension files into a zip
 */

const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

// Create the output stream for the zip file
const output = fs.createWriteStream('sneaky-peaky-extension.zip');
const archive = archiver('zip', {
  zlib: { level: 9 } // Maximum compression
});

// Listen for events
output.on('close', function() {
  console.log(`Extension packaged: ${archive.pointer()} total bytes`);
});

archive.on('warning', function(err) {
  if (err.code === 'ENOENT') {
    console.warn('Warning:', err);
  } else {
    throw err;
  }
});

archive.on('error', function(err) {
  throw err;
});

// Pipe archive data to the file
archive.pipe(output);

// Add essential extension files
console.log('Adding essential files to zip...');

// Manifest
archive.file('manifest.json', { name: 'manifest.json' });
console.log('Added manifest.json');

// Core scripts
archive.file('background-core.js', { name: 'background-core.js' });
archive.file('popup.js', { name: 'popup.js' });
archive.file('popup.html', { name: 'popup.html' });
archive.file('styles.css', { name: 'styles.css' });
console.log('Added core scripts');

// Icons
if (fs.existsSync('./icons')) {
  archive.directory('./icons/', 'icons');
  console.log('Added icons directory');
}

// Content scripts
if (fs.existsSync('./content-scripts')) {
  archive.directory('./content-scripts/', 'content-scripts');
  console.log('Added content-scripts directory');
}

// JS directory
if (fs.existsSync('./js')) {
  archive.directory('./js/', 'js');
  console.log('Added js directory');
}

// Workers directory if it exists
if (fs.existsSync('./workers')) {
  archive.directory('./workers/', 'workers');
  console.log('Added workers directory');
}

// Finalize the archive and close the stream
console.log('Finalizing zip file...');
archive.finalize(); 