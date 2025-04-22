#![no_main]

use libfuzzer_sys::fuzz_target;
use moderation::{ZkModeration, BlocklistSource};
use web3::types::Address;

// Fuzz test for ZkModeration proof generation and verification
fuzz_target!(|data: &[u8]| {
    // Skip empty inputs
    if data.len() < 2 {
        return;
    }
    
    // Create a new ZkModeration instance
    let moderation = ZkModeration::new(Address::zero());
    
    // Convert input data to a string to fuzz
    let text_to_fuzz = match std::str::from_utf8(data) {
        Ok(s) => s,
        Err(_) => return, // Skip invalid UTF-8
    };
    
    // Try to generate and verify a proof
    match moderation.generate_proof(text_to_fuzz) {
        Ok(proof) => {
            // Verify the proof
            let is_valid = moderation.verify_proof(&proof);
            
            // The proof should always be valid
            assert!(is_valid, "Generated proof was invalid");
        },
        Err(_) => {
            // It's okay if we can't generate a proof for some inputs
        }
    }
});
