use wasm_bindgen::prelude::*;
use rand_core::{OsRng, RngCore};
use x25519_dalek::{PublicKey, StaticSecret};
use sha2::{Sha256, Digest};

#[wasm_bindgen]
extern "C" {
    fn randombytes(ptr: *mut u8, len: usize);
}

#[wasm_bindgen]
pub struct Memory {
    buffer: Vec<u8>,
}

#[wasm_bindgen]
impl Memory {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Memory {
        Memory {
            buffer: Vec::new(),
        }
    }

    pub fn allocate(&mut self, size: usize) -> *mut u8 {
        self.buffer.resize(size, 0);
        self.buffer.as_mut_ptr()
    }

    pub fn free(&mut self) {
        self.buffer.clear();
    }
}

#[wasm_bindgen]
pub fn key_exchange(public_key_ptr: *mut u8, public_key_len: usize) -> *mut u8 {
    let mut memory = Memory::new();
    
    // Generate ephemeral key pair
    let mut rng = OsRng;
    let mut secret_bytes = [0u8; 32];
    rng.fill_bytes(&mut secret_bytes);
    let secret = StaticSecret::from(secret_bytes);
    let public = PublicKey::from(&secret);

    // Allocate memory for result (public key + proof)
    let result_ptr = memory.allocate(64);
    let result_slice = unsafe { std::slice::from_raw_parts_mut(result_ptr, 64) };

    // Copy public key to result
    result_slice[..32].copy_from_slice(public.as_bytes());

    // Generate proof using SHA-256
    let mut hasher = Sha256::new();
    hasher.update(public.as_bytes());
    let proof = hasher.finalize();
    result_slice[32..].copy_from_slice(&proof);

    // Return pointer to result
    result_ptr
}

#[wasm_bindgen]
pub fn free(ptr: *mut u8) {
    unsafe {
        Box::from_raw(ptr);
    }
} 