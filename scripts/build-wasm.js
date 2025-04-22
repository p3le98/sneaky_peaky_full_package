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

// Build Rust WASM module with SIMD support
console.log('Building Rust WASM module with SIMD optimizations...');
// Set RUSTFLAGS for SIMD support
process.env.RUSTFLAGS = "-C target-feature=+simd128";
runCommand('cd src/csam/photodna-wasm && cargo build --target wasm32-unknown-unknown --release --features simd');

// Build Kyber WASM module with SIMD support
console.log('Building Kyber PQC WASM module with SIMD optimizations...');
runCommand('cd src/crypto && cargo build --target wasm32-unknown-unknown --release --features simd');

// Generate JavaScript bindings for photodna
console.log('Generating JavaScript bindings for photodna...');
runCommand('cd src/csam/photodna-wasm && wasm-bindgen --target web --out-dir pkg target/wasm32-unknown-unknown/release/photodna_wasm.wasm');

// Generate JavaScript bindings for crypto module
console.log('Generating JavaScript bindings for crypto module...');
runCommand('cd src/crypto && wasm-bindgen --target web --out-dir pkg target/wasm32-unknown-unknown/release/crypto_wasm.wasm');

// Create TypeScript declarations for photodna
console.log('Generating TypeScript declarations for photodna...');
const photodnaPath = path.join(__dirname, '..', 'src', 'csam', 'photodna-wasm', 'pkg', 'photodna_wasm.d.ts');
const photodnaTsContent = `
export class PhotoDNA {
    constructor();
    hash_image(image_data: Uint8Array): Promise<Uint8Array>;
}

export function init_photodna(): PhotoDNA;
`;

fs.writeFileSync(photodnaPath, photodnaTsContent);

// Create TypeScript declarations for crypto module
console.log('Generating TypeScript declarations for crypto module...');
const cryptoPath = path.join(__dirname, '..', 'src', 'crypto', 'pkg', 'crypto_wasm.d.ts');
const cryptoTsContent = `
export class KyberOperations {
    constructor();
    simd_keygen(): Promise<{publicKey: Uint8Array, privateKey: Uint8Array}>;
    simd_encapsulate(publicKey: Uint8Array): Promise<{ciphertext: Uint8Array, sharedSecret: Uint8Array}>;
    simd_decapsulate(ciphertext: Uint8Array, privateKey: Uint8Array): Promise<Uint8Array>;
}

export function init_crypto(): KyberOperations;
`;

fs.writeFileSync(cryptoPath, cryptoTsContent);

// Build AssemblyScript WASM modules with SIMD
console.log('Building AssemblyScript WASM module with SIMD support...');
runCommand('npm run asbuild -- --enable simd');

console.log('WASM build with SIMD optimizations completed successfully!'); 