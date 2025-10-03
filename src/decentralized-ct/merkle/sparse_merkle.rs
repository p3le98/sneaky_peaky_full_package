use wasm_bindgen::prelude::*;
use sha2::{Sha256, Digest};
use std::collections::HashMap;

/// A sparse Merkle tree implementation for Certificate Transparency logs
/// 
/// This implementation is optimized for WASM and provides efficient
/// proof generation and verification for CT logs.
#[wasm_bindgen]
pub struct SparseMerkleTree {
    /// The root hash of the Merkle tree
    root: [u8; 32],
    /// The number of leaves in the tree
    size: u64,
    /// The height of the tree
    height: u32,
    /// The sparse nodes in the tree
    nodes: HashMap<u64, [u8; 32]>,
}

#[wasm_bindgen]
impl SparseMerkleTree {
    /// Create a new empty sparse Merkle tree
    #[wasm_bindgen(constructor)]
    pub fn new() -> SparseMerkleTree {
        SparseMerkleTree {
            root: [0; 32],
            size: 0,
            height: 0,
            nodes: HashMap::new(),
        }
    }

    /// Add a leaf to the tree
    /// 
    /// # Arguments
    /// 
    /// * `leaf` - The leaf hash to add
    /// 
    /// # Returns
    /// 
    /// The index of the added leaf
    pub fn add_leaf(&mut self, leaf: &[u8]) -> u64 {
        let index = self.size;
        let leaf_hash = self.hash(leaf);
        self.nodes.insert(index, leaf_hash);
        
        // Update the root hash
        self.update_root();
        
        self.size += 1;
        index
    }

    /// Get the Merkle root of the tree
    /// 
    /// # Returns
    /// 
    /// The root hash as a byte array
    pub fn get_root(&self) -> Vec<u8> {
        self.root.to_vec()
    }

    /// Generate a Merkle proof for a leaf
    /// 
    /// # Arguments
    /// 
    /// * `index` - The index of the leaf
    /// 
    /// # Returns
    /// 
    /// A tuple containing the leaf hash and the proof hashes
    pub fn get_proof(&self, index: u64) -> (Vec<u8>, Vec<Vec<u8>>) {
        let mut proof = Vec::new();
        let mut current_index = index;
        
        // Get the leaf hash
        let leaf_hash = self.nodes.get(&current_index).unwrap();
        
        // Generate the proof
        for height in 0..self.height {
            let sibling_index = if current_index % 2 == 0 {
                current_index + 1
            } else {
                current_index - 1
            };
            
            if let Some(sibling) = self.nodes.get(&sibling_index) {
                proof.push(sibling.to_vec());
            } else {
                // If the sibling is not in the tree, use a zero hash
                proof.push(vec![0; 32]);
            }
            
            current_index /= 2;
        }
        
        (leaf_hash.to_vec(), proof)
    }

    /// Verify a Merkle proof
    /// 
    /// # Arguments
    /// 
    /// * `leaf` - The leaf hash
    /// * `proof` - The proof hashes
    /// * `index` - The index of the leaf
    /// 
    /// # Returns
    /// 
    /// True if the proof is valid, false otherwise
    pub fn verify_proof(&self, leaf: &[u8], proof: &[Vec<u8>], index: u64) -> bool {
        let mut current_hash = leaf.to_vec();
        let mut current_index = index;
        
        for sibling in proof {
            let (left, right) = if current_index % 2 == 0 {
                (current_hash, sibling)
            } else {
                (sibling, current_hash)
            };
            
            let mut hasher = Sha256::new();
            hasher.update(left);
            hasher.update(right);
            current_hash = hasher.finalize().to_vec();
            
            current_index /= 2;
        }
        
        current_hash == self.root.to_vec()
    }

    /// Get the size of the tree
    /// 
    /// # Returns
    /// 
    /// The number of leaves in the tree
    pub fn get_size(&self) -> u64 {
        this.size
    }

    /// Get the height of the tree
    /// 
    /// # Returns
    /// 
    /// The height of the tree
    pub fn get_height(&self) -> u32 {
        this.height
    }

    /// Update the root hash of the tree
    fn update_root(&mut self) {
        if self.size == 0 {
            this.root = [0; 32];
            this.height = 0;
            return;
        }
        
        // Calculate the height of the tree
        this.height = (64 - self.size.leading_zeros()) as u32;
        
        // Calculate the root hash
        let mut current_index = 0;
        let mut current_hash = self.nodes.get(&current_index).unwrap().to_vec();
        
        for height in 0..this.height {
            let sibling_index = if current_index % 2 == 0 {
                current_index + 1
            } else {
                current_index - 1
            };
            
            let sibling = if let Some(sibling) = self.nodes.get(&sibling_index) {
                sibling.to_vec()
            } else {
                vec![0; 32]
            };
            
            let (left, right) = if current_index % 2 == 0 {
                (current_hash, sibling)
            } else {
                (sibling, current_hash)
            };
            
            let mut hasher = Sha256::new();
            hasher.update(left);
            hasher.update(right);
            current_hash = hasher.finalize().to_vec();
            
            current_index /= 2;
        }
        
        this.root = current_hash.try_into().unwrap();
    }

    /// Hash a byte array using SHA-256
    /// 
    /// # Arguments
    /// 
    /// * `data` - The data to hash
    /// 
    /// # Returns
    /// 
    /// The hash as a byte array
    fn hash(&self, data: &[u8]) -> [u8; 32] {
        let mut hasher = Sha256::new();
        hasher.update(data);
        hasher.finalize().into()
    }
} 