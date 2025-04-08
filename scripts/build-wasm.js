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

// Build Rust WASM module
console.log('Building Rust WASM module...');
runCommand('cd src/csam/photodna-wasm && cargo build --target wasm32-unknown-unknown --release');

// Generate JavaScript bindings
console.log('Generating JavaScript bindings...');
runCommand('cd src/csam/photodna-wasm && wasm-bindgen --target web --out-dir pkg target/wasm32-unknown-unknown/release/photodna_wasm.wasm');

// Create TypeScript declarations
console.log('Generating TypeScript declarations...');
const wasmPath = path.join(__dirname, '..', 'src', 'csam', 'photodna-wasm', 'pkg', 'photodna_wasm.d.ts');
const tsContent = `
export class PhotoDNA {
    constructor();
    hash_image(image_data: Uint8Array): Promise<Uint8Array>;
}

export function init_photodna(): PhotoDNA;
`;

fs.writeFileSync(wasmPath, tsContent);

console.log('WASM build completed successfully!'); 