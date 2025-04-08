const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function runCommand(command) {
    console.log(`Running: ${command}`);
    try {
        execSync(command, { stdio: 'inherit' });
    } catch (error) {
        console.error(`Error running command: ${command}`);
        process.exit(1);
    }
}

// Clean build directories
console.log('Cleaning build directories...');
runCommand('npm run clean');

// Create necessary directories
const dirs = ['dist', 'build'];
dirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// Build TypeScript
console.log('Building TypeScript...');
runCommand('tsc');

// Build native addon
console.log('Building native addon...');
runCommand('node-gyp rebuild');

console.log('Build completed successfully!'); 